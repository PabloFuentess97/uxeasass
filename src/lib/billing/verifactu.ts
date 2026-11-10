import { createHash } from 'node:crypto';

export type VerifactuInvoice = {
  companyCif: string;
  series: string;
  number: string;
  issuedAt: string; // Fecha persistida YYYY-MM-DD, sin conversión de zona horaria.
  totalCents: number;
};

/** Formato local versionado; NO es la serialización oficial de registros AEAT. */
export function computeInvoiceHash(invoice: VerifactuInvoice, prevHash: string | null): string {
  const canonical = JSON.stringify([
    'wyweb-verifactu-v1', invoice.companyCif, invoice.series, invoice.number,
    invoice.issuedAt, invoice.totalCents, prevHash ?? '',
  ]);
  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

// number ya contiene la serie (ej. WY-A-00001); JSON evita colisiones de concatenación.
export function verifactuInvoiceNumber(invoice: Pick<VerifactuInvoice, 'series' | 'number'>): string {
  return JSON.stringify([invoice.series, invoice.number]);
}

export function buildVerifactuQr(invoice: VerifactuInvoice, hash: string): string {
  const url = new URL('/api/verifactu/verificar', 'https://wyweb.floxio.org');
  url.search = new URLSearchParams({
    n: verifactuInvoiceNumber(invoice), h: hash,
    t: String(invoice.totalCents), f: invoice.issuedAt,
  }).toString();
  return url.toString();
}
