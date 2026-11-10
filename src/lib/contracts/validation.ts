import { z } from 'zod';

const optionalDate = z
  .union([z.iso.date(), z.literal(''), z.null(), z.undefined()])
  .transform((value) => value || null)
  .default(null);

export const createContractSchema = z
  .object({
    customerId: z.uuid('Selecciona un cliente.'),
    title: z.string().trim().min(1, 'Indica el título.').max(200),
    terms: z.string().trim().min(1, 'Indica las condiciones.').max(50000),
    validFrom: optionalDate,
    validUntil: optionalDate,
    items: z
      .array(
        z.object({
          description: z.string().trim().min(1, 'Indica la descripción.').max(1000),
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
  })
  .refine((data) => !data.validFrom || !data.validUntil || data.validFrom <= data.validUntil, {
    message: 'La fecha final debe ser igual o posterior a la inicial.',
    path: ['validUntil'],
  });

export const signContractSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(3, 'Indica tu nombre completo.').max(200),
  consent: z.literal('on', { error: 'Debes aceptar los términos y condiciones.' }),
});

export type CreateContractInput = z.input<typeof createContractSchema>;
export type ContractActionState =
  | { status: 'idle' }
  | { status: 'success'; message: string }
  | { status: 'error'; message: string; fieldErrors?: Record<string, string> };

export function contractFieldErrors(error: z.ZodError): Record<string, string> {
  return Object.fromEntries(error.issues.map((issue) => [issue.path.join('.'), issue.message]));
}

export const updateContractSchema = z
  .object({ ...createContractSchema.shape })
  .omit({ customerId: true })
  .refine((data) => !data.validFrom || !data.validUntil || data.validFrom <= data.validUntil, {
    message: 'La fecha final debe ser igual o posterior a la inicial.',
    path: ['validUntil'],
  });
export type UpdateContractInput = z.input<typeof updateContractSchema>;
