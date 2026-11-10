export type SiteStatus = 'up' | 'down' | 'unknown';
export type AlertType = 'down' | 'recovered' | 'ssl_expiring' | 'domain_expiring';
export type Alert = { type: AlertType; severity: 'info' | 'warning' | 'critical'; message: string };

export function isDue(
  site: {
    enabled: boolean;
    deletedAt: Date | null;
    lastCheckedAt: Date | null;
    checkIntervalMinutes: number;
  },
  now = new Date(),
) {
  return (
    site.enabled &&
    !site.deletedAt &&
    (!site.lastCheckedAt ||
      now.getTime() - site.lastCheckedAt.getTime() >= site.checkIntervalMinutes * 60_000)
  );
}

export function transitionAlert(previous: SiteStatus, up: boolean): Alert | null {
  if (!up && previous !== 'down')
    return { type: 'down', severity: 'critical', message: 'El sitio no está disponible.' };
  if (up && previous === 'down')
    return { type: 'recovered', severity: 'info', message: 'El sitio vuelve a estar disponible.' };
  return null;
}

export function expiryAlert(
  type: 'ssl_expiring' | 'domain_expiring',
  expiry: string | null,
  now = new Date(),
): Alert | null {
  if (!expiry) return null;
  const today = Date.parse(now.toISOString().slice(0, 10));
  const days = Math.round((Date.parse(expiry) - today) / 86_400_000);
  if (!Number.isFinite(days) || days > 30) return null;
  const label = type === 'ssl_expiring' ? 'El certificado SSL' : 'El dominio';
  return {
    type,
    severity: days <= 7 ? 'critical' : 'warning',
    message: `${label} ${days < 0 ? 'ha caducado' : days === 0 ? 'caduca hoy' : `caduca en ${days} días`} (${expiry}).`,
  };
}
