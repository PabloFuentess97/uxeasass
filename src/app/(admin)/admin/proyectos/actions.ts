'use server';
import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { isIP } from 'node:net';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { projectSchema, milestoneSchema } from '@/lib/projects/validation';
import {
  createProject,
  updateProject,
  deleteProject,
  createMilestone,
  updateMilestone,
  deleteMilestone,
  ProjectError,
} from '@/lib/projects/service';
export type ActionState = {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: Record<string, string>;
};
export async function saveProjectAction(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  return perform(form, 'project');
}
export async function saveMilestoneAction(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  return perform(form, 'milestone');
}
async function perform(form: FormData, kind: 'project' | 'milestone'): Promise<ActionState> {
  const session = await auth();
  if (!session?.user || !['staff_admin', 'staff_agent'].includes(session.user.role))
    return { status: 'error', message: 'No tienes permiso para gestionar proyectos.' };
  const requestHeaders = await headers();
  const rawIp =
    requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() ?? requestHeaders.get('x-real-ip');
  const actor = { userId: session.user.id, ip: rawIp && isIP(rawIp) ? rawIp : null };
  const id = form.get('id');
  const projectId = form.get('projectId');
  const deleting = form.get('intent') === 'delete';
  let destination: string | undefined;
  let affectedId: string | undefined;
  try {
    if (id) z.uuid().parse(id);
    if (kind === 'project') {
      if (deleting) {
        const validId = z.uuid().parse(id);
        await deleteProject(validId, actor);
        affectedId = validId;
        destination = '/admin/proyectos';
      } else {
        const data = projectSchema.parse(Object.fromEntries(form));
        if (typeof id === 'string' && id) {
          await updateProject(id, data, actor);
          affectedId = id;
        } else {
          const created = await createProject(data, actor);
          affectedId = created.id;
          destination = `/admin/proyectos/${created.id}`;
        }
      }
    } else {
      const validProjectId = z.uuid().parse(projectId);
      affectedId = validProjectId;
      if (deleting) await deleteMilestone(validProjectId, z.uuid().parse(id));
      else {
        const data = milestoneSchema.parse(Object.fromEntries(form));
        if (typeof id === 'string' && id) await updateMilestone(validProjectId, id, data, actor);
        else await createMilestone(validProjectId, data, actor);
      }
    }
  } catch (error) {
    if (error instanceof z.ZodError)
      return {
        status: 'error',
        message: 'Revisa los datos del formulario.',
        fieldErrors: Object.fromEntries(
          error.issues.map((issue) => [issue.path.join('.'), issue.message]),
        ),
      };
    if (error instanceof ProjectError) return { status: 'error', message: error.message };
    console.error('[projects]', error);
    return { status: 'error', message: 'No se pudo guardar. Inténtalo de nuevo.' };
  }
  for (const path of [
    '/admin/proyectos',
    '/area-cliente/proyectos',
    ...(affectedId
      ? [`/admin/proyectos/${affectedId}`, `/area-cliente/proyectos/${affectedId}`]
      : []),
  ])
    revalidatePath(path);
  if (destination) redirect(destination);
  return {
    status: 'success',
    message: deleting ? 'Eliminado correctamente.' : 'Cambios guardados.',
  };
}
