import Link from 'next/link';
import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Compras · Backoffice',
  robots: { index: false, follow: false },
};
export default function PurchasesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-4 py-8 md:px-6 lg:px-8">
      <header className="mb-6">
        <p className="font-mono text-xs tracking-widest text-[var(--color-accent)] uppercase">
          Backoffice · Operaciones
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-[var(--color-fg-strong)]">
          Compras y proveedores
        </h1>
        <p className="mt-2 text-sm text-[var(--color-fg-muted)]">
          Gastos de la empresa, IVA soportado y renovaciones.
        </p>
      </header>
      <nav
        aria-label="Compras"
        className="mb-8 flex flex-wrap gap-3 border-b border-[var(--color-border)] pb-4"
      >
        {[
          ['', 'Resumen'],
          ['/proveedores', 'Proveedores'],
          ['/facturas', 'Facturas recibidas'],
          ['/suscripciones', 'Suscripciones'],
        ].map(([path, label]) => (
          <Link
            key={path}
            href={`/admin/compras${path}`}
            className="rounded-[var(--radius-2)] px-3 py-2 text-sm text-[var(--color-fg-strong)] hover:bg-[var(--color-bg-subtle)] focus-visible:[box-shadow:var(--ring)] focus-visible:outline-none"
          >
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
