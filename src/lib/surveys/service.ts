import 'server-only';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { auditLog, customers, customerUsers, tickets, ticketSurveys } from '@/lib/db/schema';
import { createSurveyService, SurveyError, type SurveyRepository } from './core';
export { SurveyError } from './core';

const repository: SurveyRepository = {
  async submit(data) {
    return db.transaction(async (tx) => {
      // Bloquea el ticket para serializar el envío con los cambios de estado.
      const [ticket] = await tx
        .select({ status: tickets.status })
        .from(tickets)
        .innerJoin(
          customerUsers,
          and(
            eq(customerUsers.customerId, tickets.customerId),
            eq(customerUsers.userId, data.userId),
          ),
        )
        .innerJoin(customers, eq(customers.id, tickets.customerId))
        .where(and(eq(tickets.id, data.ticketId), isNull(customers.deletedAt)))
        .for('update', { of: tickets })
        .limit(1);
      if (!ticket) throw new SurveyError('Ticket no encontrado o sin acceso.');
      if (ticket.status !== 'closed' && ticket.status !== 'resolved')
        throw new SurveyError('Solo puedes valorar tickets resueltos o cerrados.');
      const [survey] = await tx
        .insert(ticketSurveys)
        .values({
          ticketId: data.ticketId,
          respondentUserId: data.userId,
          score: data.score,
          comment: data.comment || null,
        })
        .onConflictDoNothing({ target: ticketSurveys.ticketId })
        .returning({ id: ticketSurveys.id });
      if (survey)
        await tx
          .insert(auditLog)
          .values({
            actorUserId: data.userId,
            action: 'ticket.survey_submitted',
            entityType: 'ticket',
            entityId: data.ticketId,
            diff: { score: data.score, surveyId: survey.id },
          });
      return { submitted: !!survey };
    });
  },
  async list(limit) {
    const query = db
      .select({
        id: ticketSurveys.id,
        ticketId: tickets.id,
        ticketNumber: tickets.number,
        customerId: customers.id,
        customerName: customers.legalName,
        score: ticketSurveys.score,
        comment: ticketSurveys.comment,
        createdAt: ticketSurveys.createdAt,
      })
      .from(ticketSurveys)
      .innerJoin(tickets, eq(tickets.id, ticketSurveys.ticketId))
      .innerJoin(customers, eq(customers.id, tickets.customerId))
      .orderBy(desc(ticketSurveys.createdAt), desc(ticketSurveys.id));
    return limit === undefined ? query : query.limit(limit);
  },
  async counts() {
    const [row] = await db
      .select({
        total: sql<number>`count(*)::integer`,
        average: sql<number>`coalesce(avg(${ticketSurveys.score}), 0)::float8`,
        detractors: sql<number>`count(*) filter (where ${ticketSurveys.score} <= 6)::integer`,
        passives: sql<number>`count(*) filter (where ${ticketSurveys.score} between 7 and 8)::integer`,
        promoters: sql<number>`count(*) filter (where ${ticketSurveys.score} >= 9)::integer`,
      })
      .from(ticketSurveys);
    return row ?? { total: 0, average: 0, detractors: 0, passives: 0, promoters: 0 };
  },
};

export const { submitSurvey, listSurveys, getSurveyStats } = createSurveyService(
  repository,
  async (userId) => {
    const session = await auth();
    if (
      !session?.user ||
      (userId
        ? session.user.id !== userId || !session.user.role.startsWith('client_')
        : !session.user.role.startsWith('staff_'))
    ) {
      throw new SurveyError('No tienes permiso para realizar esta acción.');
    }
  },
);
