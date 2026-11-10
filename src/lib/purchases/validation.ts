import { z } from 'zod';
import { isValidCifOrNif } from '../validation/customer';
export const categories = [
  'hosting',
  'software',
  'licencias',
  'servicios',
  'marketing',
  'material',
  'otro',
] as const;
const optionalText = z
  .string()
  .trim()
  .max(10000)
  .nullish()
  .transform((v) => v || null);
export const dateSchema = z.iso.date();
export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const cents = z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const rate = z.coerce
  .number()
  .min(0)
  .max(100)
  .refine((v) => Number.isInteger(Math.round(v * 10000) / 100), 'Máximo dos decimales')
  .transform((v) => v.toFixed(2));
export const supplierSchema = z.object({
  name: z.string().trim().min(1).max(300),
  cif: optionalText
    .transform((v) => v?.toUpperCase().replace(/[\s-]/g, '') ?? null)
    .refine((v) => !v || isValidCifOrNif(v), 'CIF/NIF no válido'),
  email: optionalText.refine((v) => !v || z.email().safeParse(v).success, 'Email no válido'),
  phone: optionalText,
  notes: optionalText,
});
export const purchaseSchema = z
  .object({
    supplierId: z.uuid(),
    number: z.string().trim().min(1).max(200),
    issueDate: dateSchema,
    dueDate: optionalText.pipe(dateSchema.nullable()),
    baseCents: cents,
    vatRate: rate.default('21.00'),
    vatCents: cents,
    irpfRate: rate.default('0.00'),
    irpfCents: cents.default(0),
    totalCents: cents.optional(),
    category: z.enum(categories).default('servicios'),
    status: z.enum(['pending', 'paid']).default('pending'),
    notes: optionalText,
  })
  .refine(
    (v) => !v.dueDate || v.dueDate >= v.issueDate,
    'El vencimiento no puede ser anterior a la emisión',
  )
  .refine(
    (v) =>
      Number.isSafeInteger(v.baseCents + v.vatCents) &&
      Number.isSafeInteger(v.baseCents + v.vatCents - v.irpfCents) &&
      v.baseCents + v.vatCents >= v.irpfCents,
    'Total fuera de rango',
  )
  .refine(
    (v) => v.totalCents === undefined || v.totalCents === v.baseCents + v.vatCents - v.irpfCents,
    'El total no coincide con base + IVA − IRPF',
  );
export const subscriptionSchema = z.object({
  supplierId: z.uuid(),
  name: z.string().trim().min(1).max(300),
  description: optionalText,
  costCents: cents,
  billingCycle: z.enum(['monthly', 'annual']).default('monthly'),
  nextBillingAt: dateSchema,
  status: z.enum(['active', 'paused', 'cancelled']).default('active'),
  category: z.enum(categories).default('software'),
  notes: optionalText,
});
export type Kind = 'proveedores' | 'facturas' | 'suscripciones';
export function validationMessage(error: z.ZodError): string {
  const labels: Record<string, string> = {
    name: 'Nombre',
    supplierId: 'Proveedor',
    cif: 'CIF / NIF',
    email: 'Correo electrónico',
    issueDate: 'Fecha de emisión',
    dueDate: 'Vencimiento',
    nextBillingAt: 'Próxima renovación',
    number: 'Número de factura',
    baseCents: 'Base imponible',
    vatCents: 'IVA soportado',
    irpfCents: 'Retención IRPF',
    totalCents: 'Total',
    costCents: 'Coste',
    vatRate: 'Porcentaje de IVA',
    irpfRate: 'Porcentaje de IRPF',
    status: 'Estado',
    category: 'Categoría',
    billingCycle: 'Ciclo',
  };
  return error.issues
    .map((issue) => {
      const label = labels[String(issue.path[0])] ?? 'Datos del registro';
      return `${label}: ${issue.code === 'custom' ? issue.message : 'revisa el valor introducido'}`;
    })
    .join(' · ');
}
