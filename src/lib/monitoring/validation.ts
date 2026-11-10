import { z } from 'zod';
export const siteSchema = z.object({
  name: z.string().trim().min(1, 'Indica un nombre.').max(200),
  customerId: z.uuid('Selecciona un cliente.'),
  url: z
    .url('Introduce una URL válida.')
    .max(2048)
    .refine((value) => {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
    }, 'Usa una URL HTTP o HTTPS sin credenciales.'),
  domain: z
    .string()
    .trim()
    .toLowerCase()
    .max(253)
    .refine(
      (value) =>
        !value ||
        /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(value),
      'Introduce un dominio sin protocolo ni ruta.',
    ),
  checkIntervalMinutes: z.coerce.number().int().min(1).max(1440),
  enabled: z.preprocess((value) => value === 'on' || value === true, z.boolean()),
  notes: z.string().trim().max(5000),
  domainExpiresAt: z.union([z.literal(''), z.iso.date('Introduce una fecha válida.')]),
});
