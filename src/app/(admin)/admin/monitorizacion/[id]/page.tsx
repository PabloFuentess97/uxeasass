import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { and, eq, isNull, desc } from 'drizzle-orm';
import { db } from '@/lib/db';
import { customers, monitoredSites, monitoringChecks, monitoringAlerts } from '@/lib/db/schema';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Info } from 'lucide-react';
import { SiteForm, SiteOperation } from '../site-form';
import { StatusBadge, Expiry } from '../sites-table';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [site] = await db
    .select()
    .from(monitoredSites)
    .where(and(eq(monitoredSites.id, id), isNull(monitoredSites.deletedAt)));
  if (!site) notFound();
  const [clients, checks, alerts] = await Promise.all([
    db
      .select({ id: customers.id, legalName: customers.legalName })
      .from(customers)
      .where(isNull(customers.deletedAt))
      .orderBy(customers.legalName),
    db
      .select()
      .from(monitoringChecks)
      .where(eq(monitoringChecks.siteId, id))
      .orderBy(desc(monitoringChecks.checkedAt))
      .limit(50),
    db
      .select()
      .from(monitoringAlerts)
      .where(eq(monitoringAlerts.siteId, id))
      .orderBy(desc(monitoringAlerts.createdAt))
      .limit(50),
  ]);
  const today = new Date().toISOString();
  return (
    <div className="space-y-8 px-4 py-8 md:px-6 lg:px-8">
      <header className="space-y-4">
        <Link href="/admin/monitorizacion" className="text-sm underline">
          Volver a monitorización
        </Link>
        <h1 className="text-3xl font-semibold">{site.name}</h1>
        <StatusBadge status={site.lastStatus} enabled={site.enabled} />
        <p className="break-all">{site.url}</p>
        <div className="flex flex-wrap gap-4">
          <span>
            Dominio: <Expiry value={site.domainExpiresAt} today={today} />
          </span>
          <span>
            SSL: <Expiry value={site.sslExpiresAt} today={today} />
          </span>
        </div>
        <div className="flex flex-wrap gap-4">
          <SiteOperation id={id} operation="check" />
          <SiteOperation id={id} operation="delete" />
        </div>
      </header>
      <section aria-labelledby="alerts-heading">
        <h2 id="alerts-heading" className="mb-4 text-xl font-semibold">
          Alertas recientes
        </h2>
        {!alerts.length ? (
          <p>Sin alertas.</p>
        ) : (
          <ul className="divide-y divide-[var(--color-border)]">
            {alerts.map((alert) => (
              <li key={alert.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="space-y-2">
                  <Badge
                    variant={
                      alert.severity === 'critical'
                        ? 'danger'
                        : alert.severity === 'warning'
                          ? 'warning'
                          : 'info'
                    }
                  >
                    {alert.severity === 'info' ? (
                      <Info aria-hidden className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle aria-hidden className="h-3.5 w-3.5" />
                    )}
                    {alert.severity === 'critical'
                      ? 'Crítica'
                      : alert.severity === 'warning'
                        ? 'Aviso'
                        : 'Información'}
                  </Badge>
                  <p>{alert.message}</p>
                  <p className="text-sm text-[var(--color-fg-muted)]">
                    {alert.createdAt.toLocaleString('es-ES', { timeZone: 'UTC' })} UTC ·{' '}
                    {alert.acknowledgedAt ? 'Reconocida o resuelta' : 'Pendiente'}
                  </p>
                </div>
                {!alert.acknowledgedAt && <SiteOperation id={alert.id} operation="acknowledge" />}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="history-heading">
        <h2 id="history-heading" className="mb-4 text-xl font-semibold">
          Últimas 50 comprobaciones
        </h2>
        {!checks.length ? (
          <p>Todavía no se ha comprobado el sitio.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  {['Fecha (UTC)', 'Estado', 'HTTP', 'Respuesta', 'Resultado'].map((label) => (
                    <th key={label} scope="col" className="p-3">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {checks.map((check) => (
                  <tr key={check.id} className="border-t border-[var(--color-border)]">
                    <td className="p-3 whitespace-nowrap">
                      {check.checkedAt.toLocaleString('es-ES', { timeZone: 'UTC' })}
                    </td>
                    <td className="p-3">
                      <StatusBadge status={check.up ? 'up' : 'down'} />
                    </td>
                    <td className="p-3">{check.httpStatus ?? '—'}</td>
                    <td className="p-3">{check.responseTimeMs ?? '—'} ms</td>
                    <td className="p-3">{check.error ?? 'Respuesta recibida'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section aria-labelledby="edit-heading">
        <h2 id="edit-heading" className="mb-4 text-xl font-semibold">
          Editar sitio
        </h2>
        <SiteForm site={site} customers={clients} />
      </section>
    </div>
  );
}
