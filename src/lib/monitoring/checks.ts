import 'server-only';
import { and, eq, isNull, or, gte, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { monitoredSites, monitoringChecks, monitoringAlerts } from '@/lib/db/schema';
import { checkUptime, checkSslExpiry } from './network';
import { isDue, transitionAlert, expiryAlert, type Alert } from './rules';
export { checkUptime, checkSslExpiry } from './network';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
const active = and(eq(monitoredSites.enabled, true), isNull(monitoredSites.deletedAt));

async function saveAlert(tx: Tx, siteId: string, alert: Alert, now: Date) {
  const day = new Date(`${now.toISOString().slice(0, 10)}T00:00:00Z`);
  const [existing] = await tx
    .select()
    .from(monitoringAlerts)
    .where(
      and(
        eq(monitoringAlerts.siteId, siteId),
        eq(monitoringAlerts.type, alert.type),
        or(isNull(monitoringAlerts.acknowledgedAt), gte(monitoringAlerts.createdAt, day)),
      ),
    )
    .limit(1);
  if (existing) {
    // Una alerta pendiente puede subir de warning a critical sin duplicarse.
    if (!existing.acknowledgedAt && existing.severity !== alert.severity) {
      await tx
        .update(monitoringAlerts)
        .set({ severity: alert.severity, message: alert.message })
        .where(eq(monitoringAlerts.id, existing.id));
    }
    return 0;
  }
  await tx.insert(monitoringAlerts).values({ siteId, ...alert, createdAt: now });
  return 1;
}

export async function checkSite(siteId: string, force = false) {
  // El bloqueo por sitio serializa cron y acciones manuales, incluida la deduplicación.
  return db.transaction(async (tx) => {
    const [site] = await tx
      .select()
      .from(monitoredSites)
      .where(and(eq(monitoredSites.id, siteId), active))
      .for('update');
    const now = new Date();
    if (!site || (!force && !isDue(site, now))) return { sitesChecked: 0, down: 0, alerts: 0 };
    const result = await checkUptime(site);
    await tx.insert(monitoringChecks).values({ siteId, checkedAt: now, ...result });
    await tx
      .update(monitoredSites)
      .set({ lastCheckedAt: now, lastStatus: result.up ? 'up' : 'down', updatedAt: now })
      .where(eq(monitoredSites.id, siteId));
    const alert = transitionAlert(site.lastStatus, result.up);
    if (alert) {
      const opposite = result.up ? 'down' : 'recovered';
      await tx
        .update(monitoringAlerts)
        .set({ acknowledgedAt: now })
        .where(
          and(
            eq(monitoringAlerts.siteId, siteId),
            eq(monitoringAlerts.type, opposite),
            isNull(monitoringAlerts.acknowledgedAt),
          ),
        );
    }
    return {
      sitesChecked: 1,
      down: result.up ? 0 : 1,
      alerts: alert ? await saveAlert(tx, siteId, alert, now) : 0,
    };
  });
}

export async function checkAllSites() {
  const sites = await db.select({ id: monitoredSites.id }).from(monitoredSites).where(active);
  const total = { sitesChecked: 0, down: 0, alerts: 0 };
  for (const site of sites) {
    const result = await checkSite(site.id);
    total.sitesChecked += result.sitesChecked;
    total.down += result.down;
    total.alerts += result.alerts;
  }
  return total;
}

export async function checkSslAndDomains(siteId?: string) {
  const sites = await db
    .select({ id: monitoredSites.id })
    .from(monitoredSites)
    .where(and(active, siteId ? eq(monitoredSites.id, siteId) : sql`true`));
  let alerts = 0;
  let sitesChecked = 0;
  for (const entry of sites) {
    const count = await db.transaction(async (tx) => {
      const [site] = await tx
        .select()
        .from(monitoredSites)
        .where(and(eq(monitoredSites.id, entry.id), active))
        .for('update');
      if (!site) return null;
      const now = new Date();
      let ssl = site.sslExpiresAt;
      const url = new URL(site.url);
      if (url.protocol === 'https:') {
        const date = await checkSslExpiry(url.hostname);
        if (date) {
          ssl = date.toISOString().slice(0, 10);
          await tx
            .update(monitoredSites)
            .set({ sslExpiresAt: ssl, updatedAt: now })
            .where(eq(monitoredSites.id, site.id));
        }
      }
      let inserted = 0;
      for (const [type, expiry] of [
        ['ssl_expiring', url.protocol === 'https:' ? ssl : null],
        ['domain_expiring', site.domainExpiresAt],
      ] as const) {
        const alert = expiryAlert(type, expiry, now);
        if (alert) inserted += await saveAlert(tx, site.id, alert, now);
        else if (expiry)
          await tx
            .update(monitoringAlerts)
            .set({ acknowledgedAt: now })
            .where(
              and(
                eq(monitoringAlerts.siteId, site.id),
                eq(monitoringAlerts.type, type),
                isNull(monitoringAlerts.acknowledgedAt),
              ),
            );
      }
      return inserted;
    });
    if (count !== null) {
      sitesChecked++;
      alerts += count;
    }
  }
  return { sitesChecked, down: 0, alerts };
}
