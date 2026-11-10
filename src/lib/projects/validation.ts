import { z } from 'zod';
import { projectStatuses, milestoneStatuses } from './logic';
const optionalDate = z
  .union([z.literal(''), z.iso.date()])
  .nullish()
  .transform((v) => v || null);
const description = z
  .string()
  .trim()
  .max(10000)
  .nullish()
  .transform((v) => v || null);
export const projectSchema = z
  .object({
    customerId: z.uuid(),
    name: z.string().trim().min(1, 'Indica el nombre.').max(200),
    description,
    status: z.enum(projectStatuses).default('planned'),
    startDate: optionalDate,
    dueDate: optionalDate,
  })
  .refine((v) => !v.startDate || !v.dueDate || v.startDate <= v.dueDate, {
    message: 'La entrega debe ser posterior al inicio.',
    path: ['dueDate'],
  });
export const milestoneSchema = z.object({
  name: z.string().trim().min(1, 'Indica el nombre.').max(200),
  description,
  status: z.enum(milestoneStatuses).default('pending'),
  dueDate: optionalDate,
  sortOrder: z.coerce.number().int().min(0).max(2147483647).default(0),
});
