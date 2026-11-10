import 'server-only';
import { and, eq, isNotNull, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { auditLog, services } from '@/lib/db/schema';
import { getSettings } from '@/lib/db/queries/settings';
import { BillingNotConfiguredError, createBillingProvider } from './provider';
import { recurringDecision } from './recurring-schedule';

export async function generateRecurringInvoices(actorUserId: string | null = null) {
  const settings = await getSettings();
  if (!settings.recurringBillingEnabled) return { ran: false, reason: 'disabled' } as const;
  const provider = await createBillingProvider();
  if (!provider.supportsIssuance) throw new BillingNotConfiguredError();
  const today = new Date().toISOString().slice(0, 10);
  const candidates = await db.select({ id: services.id }).from(services)
    .where(and(eq(services.status, 'active'), isNotNull(services.monthlyFeeCents)));
  let generated = 0;
  let issued = 0;
  let skipped = 0;
  for (const candidate of candidates) {
    const invoice = await db.transaction(async (tx) => {
      const [service] = await tx.select().from(services)
        .where(eq(services.id, candidate.id)).for('update');
      if (!service) return null;
      const decision = recurringDecision(service, today);
      if (decision.kind === 'skip') return null;
      if (decision.kind === 'initialize') {
        await tx.update(services).set({ nextBillingAt: decision.nextBillingAt, updatedAt: new Date() })
          .where(eq(services.id, service.id));
        return null;
      }
      // Un servicio atrasado recupera como máximo una cuota al día. El bloqueo
      // y este registro evitan duplicarla incluso si la próxima fecha sigue vencida.
      const [alreadyGenerated] = await tx.select({ id: auditLog.id }).from(auditLog)
        .where(and(eq(auditLog.action, 'invoice.recurring_generated'),
          sql`${auditLog.diff}->>'serviceId' = ${service.id}`,
          sql`${auditLog.diff}->>'billingDay' = ${today}`)).limit(1);
      if (recurringDecision(service, today, alreadyGenerated ? today : undefined).kind !== 'generate') return null;
      const transactionalProvider = await createBillingProvider(tx);
      const draft = await transactionalProvider.createDraft({
        customerId: service.customerId,
        lines: [{ description: `Cuota mensual — ${service.name}`, serviceId: service.id,
          quantity: 1, unitPriceCents: service.monthlyFeeCents!,
          vatRate: Number(settings.invoiceDefaultVatRate) }],
      }, actorUserId);
      await tx.update(services).set({ nextBillingAt: decision.nextBillingAt, updatedAt: new Date() })
        .where(eq(services.id, service.id));
      await tx.insert(auditLog).values({ actorUserId, action: 'invoice.recurring_generated',
        entityType: 'invoice', entityId: draft.id,
        diff: { serviceId: service.id, billingDay: today, period: service.nextBillingAt,
          nextBillingAt: decision.nextBillingAt } });
      return draft;
    });
    if (!invoice) { skipped += 1; continue; }
    generated += 1;
    if (settings.recurringBillingAutoIssue) {
      // El borrador ya está confirmado: un fallo de emisión nunca crea otra cuota.
      try {
        await provider.issue(invoice.id, actorUserId);
        issued += 1;
      } catch (error: unknown) {
        console.error('[recurring-invoices] No se pudo emitir el borrador:', invoice.id, error);
      }
    }
  }
  return { ran: true, generated, issued, skipped } as const;
}
