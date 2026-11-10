import 'server-only';
import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/lib/db';
import { projects, milestones, customers, customerUsers, auditLog } from '@/lib/db/schema';
import { belongsToCustomer, calculateProgress, milestoneCompletedAt } from './logic';
import { projectSchema, milestoneSchema } from './validation';
export class ProjectError extends Error {}
export type AuditActor = { userId: string; ip?: string | null };
export async function listProjects(userId?: string) {
  const memberships =
    userId === undefined
      ? undefined
      : await db.select().from(customerUsers).where(eq(customerUsers.userId, userId));
  if (memberships && !memberships.length) return [];
  const rows = await db
    .select({ project: projects, customerName: customers.legalName })
    .from(projects)
    .innerJoin(customers, eq(projects.customerId, customers.id))
    .where(
      and(
        isNull(projects.deletedAt),
        memberships
          ? inArray(
              projects.customerId,
              memberships.map((m) => m.customerId),
            )
          : undefined,
      ),
    )
    .orderBy(desc(projects.createdAt));
  const items = rows.length
    ? await db
        .select()
        .from(milestones)
        .where(
          inArray(
            milestones.projectId,
            rows.map((r) => r.project.id),
          ),
        )
    : [];
  return rows.map(({ project, customerName }) => ({
    ...project,
    customerName,
    progress: calculateProgress(items.filter((m) => m.projectId === project.id)),
  }));
}
export async function getProject(id: string, userId?: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const project = await db.query.projects.findFirst({
    where: and(eq(projects.id, id), isNull(projects.deletedAt)),
    with: {
      customer: true,
      milestones: {
        orderBy: [asc(milestones.sortOrder), asc(milestones.createdAt), asc(milestones.id)],
      },
    },
  });
  if (!project) return null;
  if (userId !== undefined) {
    const memberships = await db
      .select()
      .from(customerUsers)
      .where(eq(customerUsers.userId, userId));
    if (!belongsToCustomer(project.customerId, memberships)) return null;
  }
  return { ...project, progress: calculateProgress(project.milestones) };
}
async function requireCustomer(customerId: string) {
  const customer = await db.query.customers.findFirst({
    where: and(eq(customers.id, customerId), isNull(customers.deletedAt)),
  });
  if (!customer) throw new ProjectError('Cliente no encontrado.');
}
export async function createProject(input: z.input<typeof projectSchema>, actor: AuditActor) {
  const data = projectSchema.parse(input);
  await requireCustomer(data.customerId);
  return db.transaction(async (tx) => {
    const [project] = await tx.insert(projects).values(data).returning();
    if (!project) throw new ProjectError('No se pudo crear el proyecto.');
    await tx.insert(auditLog).values({
      actorUserId: actor.userId,
      ip: actor.ip,
      action: 'project.created',
      entityType: 'project',
      entityId: project.id,
      diff: data,
    });
    return project;
  });
}
export async function updateProject(
  id: string,
  input: z.input<typeof projectSchema>,
  actor: AuditActor,
) {
  const data = projectSchema.parse(input);
  await requireCustomer(data.customerId);
  return db.transaction(async (tx) => {
    const [previous] = await tx
      .select()
      .from(projects)
      .where(and(eq(projects.id, id), isNull(projects.deletedAt)))
      .for('update');
    if (!previous) throw new ProjectError('Proyecto no encontrado.');
    await tx
      .update(projects)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(projects.id, id));
    await tx.insert(auditLog).values({
      actorUserId: actor.userId,
      ip: actor.ip,
      action: 'project.updated',
      entityType: 'project',
      entityId: id,
      diff: { from: previous, to: data },
    });
  });
}
export async function deleteProject(id: string, actor: AuditActor) {
  return db.transaction(async (tx) => {
    const [project] = await tx
      .update(projects)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(projects.id, id), isNull(projects.deletedAt)))
      .returning();
    if (!project) throw new ProjectError('Proyecto no encontrado.');
    await tx.insert(auditLog).values({
      actorUserId: actor.userId,
      ip: actor.ip,
      action: 'project.deleted',
      entityType: 'project',
      entityId: id,
    });
  });
}
export async function createMilestone(
  projectId: string,
  input: z.input<typeof milestoneSchema>,
  actor: AuditActor,
) {
  const data = milestoneSchema.parse(input);
  return db.transaction(async (tx) => {
    const [project] = await tx
      .select()
      .from(projects)
      .where(and(eq(projects.id, projectId), isNull(projects.deletedAt)))
      .for('update');
    if (!project) throw new ProjectError('Proyecto no encontrado.');
    const [item] = await tx
      .insert(milestones)
      .values({ ...data, projectId, completedAt: data.status === 'completed' ? new Date() : null })
      .returning();
    if (!item) throw new ProjectError('No se pudo crear el hito.');
    if (data.status !== 'pending')
      await tx.insert(auditLog).values({
        actorUserId: actor.userId,
        ip: actor.ip,
        action: 'milestone.status_changed',
        entityType: 'milestone',
        entityId: item.id,
        diff: { status: { from: null, to: data.status }, projectId },
      });
    return item;
  });
}
export async function updateMilestone(
  projectId: string,
  id: string,
  input: z.input<typeof milestoneSchema>,
  actor: AuditActor,
) {
  const data = milestoneSchema.parse(input);
  return db.transaction(async (tx) => {
    const [project] = await tx
      .select()
      .from(projects)
      .where(and(eq(projects.id, projectId), isNull(projects.deletedAt)))
      .for('update');
    if (!project) throw new ProjectError('Proyecto no encontrado.');
    const [previous] = await tx
      .select()
      .from(milestones)
      .where(and(eq(milestones.id, id), eq(milestones.projectId, projectId)))
      .for('update');
    if (!previous) throw new ProjectError('Hito no encontrado.');
    await tx
      .update(milestones)
      .set({
        ...data,
        completedAt: milestoneCompletedAt(previous, data.status),
        updatedAt: new Date(),
      })
      .where(eq(milestones.id, id));
    if (previous.status !== data.status)
      await tx.insert(auditLog).values({
        actorUserId: actor.userId,
        ip: actor.ip,
        action: 'milestone.status_changed',
        entityType: 'milestone',
        entityId: id,
        diff: { status: { from: previous.status, to: data.status }, projectId },
      });
  });
}
export async function deleteMilestone(projectId: string, id: string) {
  return db.transaction(async (tx) => {
    const [project] = await tx
      .select()
      .from(projects)
      .where(and(eq(projects.id, projectId), isNull(projects.deletedAt)))
      .for('update');
    if (!project) throw new ProjectError('Proyecto no encontrado.');
    const deleted = await tx
      .delete(milestones)
      .where(and(eq(milestones.id, id), eq(milestones.projectId, projectId)))
      .returning();
    if (!deleted.length) throw new ProjectError('Hito no encontrado.');
  });
}
export type ProjectListItem = Awaited<ReturnType<typeof listProjects>>[number];
