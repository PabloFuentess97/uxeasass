'use client';

import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';

/**
 * Piezas canónicas de formulario de wyweb.
 * USAR SIEMPRE estas piezas en formularios nuevos para mantener el diseño
 * profesional: secciones con cabecera mono, etiquetas uppercase, feedback
 * de éxito/error y botón de envío con loading.
 */

export function FormSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
      <header className="px-5 py-3 border-b border-[var(--color-border)] bg-[var(--color-bg-subtle)]">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] font-semibold text-[var(--color-fg-strong)]">
          {title}
        </h2>
      </header>
      <div className="px-5 py-5">{children}</div>
    </section>
  );
}

export function FormField({
  id,
  label,
  required,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ''}`}>
      <label
        htmlFor={id}
        className="font-mono text-[11px] uppercase tracking-[0.08em] font-medium text-[var(--color-fg-muted)] leading-none"
      >
        {label}
        {required && <span className="text-[var(--color-danger)] ml-1">*</span>}
      </label>
      {children}
      {error && (
        <p className="text-xs text-[var(--color-danger)] font-medium" role="alert">
          {error}
        </p>
      )}
      {hint && !error && (
        <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--color-fg-subtle)] leading-snug">
          {hint}
        </p>
      )}
    </div>
  );
}

export function FormFeedback({
  status,
  message,
}: {
  status: 'success' | 'error' | 'idle';
  message?: string;
}) {
  if (status === 'success') {
    return (
      <div
        className="flex items-start gap-3 rounded-[var(--radius-3)] border border-[color-mix(in_oklab,var(--color-success)_30%,var(--color-border))] bg-[color-mix(in_oklab,var(--color-success)_6%,var(--color-surface))] p-3 text-sm text-[var(--color-fg)]"
        role="status"
      >
        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[var(--color-success)]" strokeWidth={1.5} />
        <p>{message ?? 'Guardado.'}</p>
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div
        className="flex items-start gap-3 rounded-[var(--radius-3)] border border-[color-mix(in_oklab,var(--color-danger)_30%,var(--color-border))] bg-[color-mix(in_oklab,var(--color-danger)_6%,var(--color-surface))] p-3 text-sm text-[var(--color-danger)]"
        role="alert"
      >
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} aria-hidden />
        <p>{message}</p>
      </div>
    );
  }
  return null;
}

export function SubmitButton({
  children,
  loadingLabel,
  icon,
  className,
}: {
  children: React.ReactNode;
  loadingLabel?: string;
  icon?: React.ReactNode;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <div className={`flex items-center justify-end ${className ?? ''}`}>
      <Button type="submit" variant="accent" size="md" loading={pending} disabled={pending}>
        {pending ? (
          loadingLabel ?? 'Guardando…'
        ) : (
          <>
            {icon}
            {children}
          </>
        )}
      </Button>
    </div>
  );
}
