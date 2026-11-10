import { z } from 'zod';

export const credentialTypes = ['vps', 'ssh', 'database', 'api', 'ftp', 'otro'] as const;
export const credentialSchema = z.object({
  customerId: z.uuid(),
  name: z.string().trim().min(1).max(200),
  type: z.enum(credentialTypes).default('vps'),
  host: z.string().trim().max(500).default(''),
  port: z.string().trim().max(20).default(''),
  username: z.string().trim().max(500).default(''),
  visibleToClient: z.boolean().default(false),
  notes: z.string().max(10000).default(''),
  secret: z.string().min(1).max(65536),
});
export const credentialUpdateSchema = credentialSchema
  .extend({
    type: z.enum(credentialTypes),
    host: z.string().trim().max(500),
    port: z.string().trim().max(20),
    username: z.string().trim().max(500),
    visibleToClient: z.boolean(),
    notes: z.string().max(10000),
  })
  .partial();
