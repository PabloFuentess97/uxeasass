import { z } from 'zod';

const optionalDate = z
  .union([z.iso.date(), z.literal(''), z.null(), z.undefined()])
  .transform((value) => value || null)
  .default(null);

export const createQuoteSchema = z.object({
  customerId: z.uuid('Selecciona un cliente.'),
  title: z.string().trim().min(1, 'Indica el título.').max(200),
  notes: z.string().trim().max(2000).nullable().optional(),
  validUntil: optionalDate,
  items: z
    .array(
      z.object({
        description: z.string().trim().min(1, 'Indica la descripción.').max(1000),
        vatRate: z.coerce.number().min(0).max(100).multipleOf(0.01).default(21),
        irpfRate: z.coerce.number().min(0).max(100).multipleOf(0.01).default(0),
        serviceId: z.uuid().optional(),
        quantity: z.coerce
          .number()
          .positive()
          .max(99999)
          .refine(
            (n) => Math.abs(n * 100 - Math.round(n * 100)) < 0.00001,
            'Usa como máximo dos decimales.',
          ),
        unitPriceCents: z
          .union([z.number(), z.string().trim().min(1, 'Indica el precio.')])
          .transform((value) => Number(value))
          .pipe(z.number().int().min(0).max(99999999)),
      }),
    )
    .min(1, 'Añade al menos un servicio.')
    .max(100),
});

export type CreateQuoteInput = z.input<typeof createQuoteSchema>;
export type QuoteActionState =
  | { status: 'idle' }
  | { status: 'success'; message: string }
  | { status: 'error'; message: string; fieldErrors?: Record<string, string> };

export function quoteFieldErrors(error: z.ZodError): Record<string, string> {
  return Object.fromEntries(error.issues.map((issue) => [issue.path.join('.'), issue.message]));
}

export const updateQuoteSchema = createQuoteSchema.omit({ customerId: true });
export type UpdateQuoteInput = z.input<typeof updateQuoteSchema>;
