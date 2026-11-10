import { z } from 'zod';
export const assetKinds = ['logo', 'image', 'document', 'video', 'other'] as const;
export const assetLabels = {
  logo: 'Logo',
  image: 'Imagen',
  document: 'Documento',
  video: 'Vídeo',
  other: 'Otro',
};
export const assetMetadataSchema = z.object({
  name: z.string().trim().min(1).max(255),
  kind: z.enum(assetKinds).default('image'),
  tags: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
  notes: z.string().trim().max(5000).nullable().optional(),
});
export const uploadAssetSchema = assetMetadataSchema.extend({
  customerId: z.uuid(),
  file: z
    .instanceof(File)
    .refine(
      (f) => f.size > 0 && f.size <= 10 * 1024 * 1024,
      'Selecciona un archivo de hasta 10 MB.',
    ),
});
