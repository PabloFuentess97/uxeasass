'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FieldError } from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { EmptyState } from '@/components/ui/empty-state';
import { formatEuros } from '@/lib/utils';
import { createQuoteAction, updateQuoteAction } from '../actions';
import type { QuoteActionState } from '@/lib/quotes/validation';

type Line = {
  key: number;
  serviceId?: string;
  description: string;
  quantity: string;
  euros: string;
  vatRate: string;
  irpfRate: string;
};
const labelClass =
  'font-mono text-[11px] uppercase tracking-[0.08em] font-medium text-[var(--color-fg-muted)]';
const sectionClass =
  'rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5';

export function NewQuoteForm({
  customers,
  initial,
}: {
  initial?: {
    id: string;
    customerId: string;
    title: string;
    notes: string | null;
    validFrom?: string | null;
    validUntil: string | null;
    items: {
      description: string;
      quantity: string;
      unitPriceCents: number;
      serviceId: string | null;
      vatRate?: string;
      irpfRate?: string;
    }[];
  };
  customers: ReadonlyArray<{ id: string; legalName: string; cif: string }>;
}) {
  const [state, action, pending] = useActionState(
    initial ? updateQuoteAction.bind(null, initial.id) : createQuoteAction,
    {
      status: 'idle',
    } as QuoteActionState,
  );
  const [lines, setLines] = useState<Line[]>(
    initial
      ? initial.items.map((item, key) => ({
          key,
          description: item.description,
          quantity: item.quantity,
          euros: String(item.unitPriceCents / 100),
          vatRate: item.vatRate ?? '21',
          irpfRate: item.irpfRate ?? '0',
          serviceId: item.serviceId ?? undefined,
        }))
      : [{ key: 0, description: '', quantity: '1', euros: '', vatRate: '21', irpfRate: '0' }],
  );
  const [nextKey, setNextKey] = useState(initial?.items.length ?? 1);
  const errors = state.status === 'error' ? state.fieldErrors : undefined;
  function update(key: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  }
  function fieldError(name: string) {
    return errors?.[name] ? <FieldError id={`${name}-error`}>{errors[name]}</FieldError> : null;
  }
  if (!customers.length)
    return (
      <EmptyState
        title="No hay clientes activos"
        description="Crea un cliente antes de preparar su presupuesto."
        action={
          <Button asChild variant="accent">
            <Link href="/admin/clientes/nuevo">Crear cliente</Link>
          </Button>
        }
      />
    );
  return (
    <form action={action} className="flex flex-col gap-6">
      {initial && <input type="hidden" name="customerId" value={initial.customerId} />}
      <fieldset disabled={pending} className="flex flex-col gap-6">
        <section className={`${sectionClass} grid grid-cols-1 gap-4 md:grid-cols-2`}>
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label htmlFor="customerId" className={labelClass}>
              Cliente
            </label>
            <Select
              name="customerId"
              required
              defaultValue={initial?.customerId}
              disabled={!!initial}
            >
              <SelectTrigger
                id="customerId"
                aria-invalid={!!errors?.customerId}
                aria-describedby={errors?.customerId ? 'customerId-error' : undefined}
              >
                <SelectValue placeholder="Selecciona un cliente activo" />
              </SelectTrigger>
              <SelectContent>
                {customers.map((customer) => (
                  <SelectItem key={customer.id} value={customer.id}>
                    {customer.legalName} · {customer.cif}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fieldError('customerId')}
          </div>
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label htmlFor="title" className={labelClass}>
              Título del presupuesto
            </label>
            <Input
              id="title"
              name="title"
              defaultValue={initial?.title ?? ''}
              required
              maxLength={200}
              invalid={!!errors?.title}
              aria-describedby={errors?.title ? 'title-error' : undefined}
            />
            {fieldError('title')}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="validUntil" className={labelClass}>
              Válido hasta (opcional)
            </label>
            <Input
              id="validUntil"
              name="validUntil"
              defaultValue={initial?.validUntil ?? ''}
              type="date"
              invalid={!!errors?.validUntil}
              aria-describedby={errors?.validUntil ? 'validUntil-error' : undefined}
            />
            {fieldError('validUntil')}
          </div>
        </section>
        <section className={`${sectionClass} flex flex-col gap-4`}>
          <h2 className="text-base font-semibold text-[var(--color-fg-strong)]">
            Servicios y compromisos
          </h2>
          {lines.map((line, index) => (
            <div
              key={line.key}
              className="grid grid-cols-1 gap-3 border-b border-[var(--color-border)] pb-4 md:grid-cols-12"
            >
              {line.serviceId && (
                <input type="hidden" name={`items[${index}][serviceId]`} value={line.serviceId} />
              )}
              <div className="flex flex-col gap-1.5 md:col-span-6">
                <label htmlFor={`description-${line.key}`} className={labelClass}>
                  Descripción · {index + 1}
                </label>
                <Input
                  id={`description-${line.key}`}
                  name={`items[${index}][description]`}
                  value={line.description}
                  onChange={(event) => update(line.key, { description: event.target.value })}
                  required
                  maxLength={1000}
                  invalid={!!errors?.[`items.${index}.description`]}
                  aria-describedby={
                    errors?.[`items.${index}.description`]
                      ? `items.${index}.description-error`
                      : undefined
                  }
                />
                {fieldError(`items.${index}.description`)}
              </div>
              <div className="flex flex-col gap-1.5 md:col-span-2">
                <label htmlFor={`quantity-${line.key}`} className={labelClass}>
                  Cantidad
                </label>
                <Input
                  id={`quantity-${line.key}`}
                  name={`items[${index}][quantity]`}
                  type="number"
                  min="0.01"
                  max="99999"
                  step="0.01"
                  value={line.quantity}
                  onChange={(event) => update(line.key, { quantity: event.target.value })}
                  required
                  invalid={!!errors?.[`items.${index}.quantity`]}
                />
                {fieldError(`items.${index}.quantity`)}
              </div>
              <div className="flex flex-col gap-1.5 md:col-span-3">
                <label htmlFor={`price-${line.key}`} className={labelClass}>
                  Precio (€)
                </label>
                <Input
                  id={`price-${line.key}`}
                  type="number"
                  min="0"
                  max="999999.99"
                  step="0.01"
                  value={line.euros}
                  onChange={(event) => update(line.key, { euros: event.target.value })}
                  required
                  invalid={!!errors?.[`items.${index}.unitPriceCents`]}
                />
                <input
                  type="hidden"
                  name={`items[${index}][unitPriceCents]`}
                  value={line.euros === '' ? '' : Math.round(Number(line.euros) * 100)}
                />
                {fieldError(`items.${index}.unitPriceCents`)}
              </div>
              {(['vatRate', 'irpfRate'] as const).map((rate) => (
                <div key={rate} className="flex flex-col gap-1.5 md:col-span-3">
                  <label htmlFor={`${rate}-${line.key}`} className={labelClass}>
                    {rate === 'vatRate' ? 'IVA (%)' : 'IRPF (%)'}
                  </label>
                  <Input
                    id={`${rate}-${line.key}`}
                    name={`items[${index}][${rate}]`}
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    required
                    value={line[rate]}
                    onChange={(event) => update(line.key, { [rate]: event.target.value })}
                    invalid={!!errors?.[`items.${index}.${rate}`]}
                  />
                  {fieldError(`items.${index}.${rate}`)}
                </div>
              ))}
              <div className="flex md:col-span-1 md:items-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={lines.length === 1}
                  aria-label={`Quitar servicio ${index + 1}`}
                  onClick={() => setLines((prev) => prev.filter((item) => item.key !== line.key))}
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </Button>
              </div>
              <p className="font-mono text-xs text-[var(--color-fg-muted)] md:col-span-12">
                Subtotal:{' '}
                {formatEuros(
                  Math.round(
                    Number(line.quantity || 0) * Math.round(Number(line.euros || 0) * 100),
                  ),
                )}
              </p>
            </div>
          ))}
          {fieldError('items')}
          <Button
            type="button"
            variant="secondary"
            className="self-start"
            disabled={lines.length >= 100}
            onClick={() => {
              setLines((prev) => [
                ...prev,
                {
                  key: nextKey,
                  description: '',
                  quantity: '1',
                  euros: '',
                  vatRate: '21',
                  irpfRate: '0',
                },
              ]);
              setNextKey((prev) => prev + 1);
            }}
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            Añadir servicio
          </Button>
        </section>
        <section className={`${sectionClass} flex flex-col gap-2`}>
          <label htmlFor="notes" className={labelClass}>
            Notas (opcional)
          </label>
          <Textarea
            id="notes"
            name="notes"
            defaultValue={initial?.notes ?? ''}
            rows={5}
            maxLength={2000}
            invalid={!!errors?.notes}
            aria-describedby={errors?.notes ? 'notes-error' : undefined}
          />
          {fieldError('notes')}
        </section>
        {state.status === 'error' && (
          <p role="alert" className="text-sm text-[var(--color-danger)]">
            {state.message}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="accent" disabled={pending}>
            {pending ? 'Guardando…' : 'Guardar borrador'}
          </Button>
          <Button asChild variant="ghost">
            <Link href={initial ? `/admin/presupuestos/${initial.id}` : '/admin/presupuestos'}>
              Cancelar
            </Link>
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
