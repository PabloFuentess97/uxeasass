import Link from 'next/link';
import { and, eq, isNull, desc, sql } from 'drizzle-orm';
import { Plus } from 'lucide-react';
import { db } from '@/lib/db';
import { monitoredSites, customers, monitoringChecks } from '@/lib/db/schema';
import { Button } from '@/components/ui/button';
import { SitesTable } from './sites-table';
export const metadata = { title: 'Monitorización · Backoffice' };
export default async function Page() {
  const latest = db
    .select({ responseTimeMs: monitoringChecks.responseTimeMs })
    .from(monitoringChecks)
    .where(eq(monitoringChecks.siteId, monitoredSites.id))
    .orderBy(desc(monitoringChecks.checkedAt))
    .limit(1);
  const rows = await db
    .select({
      id: monitoredSites.id,
      name: monitoredSites.name,
      url: monitoredSites.url,
      customerName: customers.legalName,
      enabled: monitoredSites.enabled,
      lastStatus: monitoredSites.lastStatus,
      lastCheckedAt: monitoredSites.lastCheckedAt,
      domainExpiresAt: monitoredSites.domainExpiresAt,
      sslExpiresAt: monitoredSites.sslExpiresAt,
      responseTimeMs: sql<number | null>`(${latest})`,
    })
    .from(monitoredSites)
    .innerJoin(customers, eq(customers.id, monitoredSites.customerId))
    .where(and(isNull(monitoredSites.deletedAt)))
    .orderBy(monitoredSites.name);
  return (
    <div className="px-4 py-8 md:px-6 lg:px-8">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-[var(--color-fg-strong)]">Monitorización</h1>
          <p className="mt-2 text-sm text-[var(--color-fg-muted)]">
            Disponibilidad de sitios y avisos de caducidad de dominio y SSL.
          </p>
        </div>
        <Button asChild variant="accent">
          <Link href="/admin/monitorizacion/nuevo">
            <Plus aria-hidden className="h-4 w-4" />
            Nuevo sitio
          </Link>
        </Button>
      </header>
      <SitesTable
        data={rows.map((row) => ({
          ...row,
          lastCheckedAt: row.lastCheckedAt?.toISOString() ?? null,
        }))}
        today={new Date().toISOString()}
      />
    </div>
  );
}
