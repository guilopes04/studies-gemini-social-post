import { z } from 'zod';

const TextOnImageSchema = z.preprocess((value) => {
  if (typeof value !== 'string') {
    return value;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized.startsWith('yes')) {
    return 'yes';
  }
  if (normalized.startsWith('minimal')) {
    return 'minimal';
  }
  if (normalized.startsWith('none') || normalized.startsWith('no')) {
    return 'none';
  }
  return value;
}, z.enum(['none', 'minimal', 'yes']));

const TextOverlayObjectSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().min(1).nullable().default(null),
  bullets: z.array(z.string()).max(4).default([]),
});

const TextOverlaySchema = z.union([TextOverlayObjectSchema, z.string().min(1)]).nullable().default(null);

export const ImagePromptV1Schema = z.object({
  prompt: z.string().min(1),
  subject: z.string().min(1),
  environment: z.string().min(1),
  lighting: z.string().min(1),
  mood: z.string().min(1),
  camera: z.string().min(1),
  props: z.array(z.string()).default([]),
  negativePrompt: z.string().min(1).default('none'),
  composition: z.string().min(1),
  styleNotes: z.array(z.string()).default([]),
  colorPalette: z.array(z.string()).default([]),
  textOnImage: TextOnImageSchema,
  textOverlay: TextOverlaySchema,
  imageSize: z.string().min(1),
  complianceNotes: z.array(z.string()).default([]),
});

export type ImagePromptV1 = z.infer<typeof ImagePromptV1Schema>;

export const ImageOutputV1Schema = z.object({
  schemaVersion: z.literal('image.v1'),
  path: z.string().nullable(),
  prompt: z.string().min(1),
  size: z.string().min(1),
  mimeType: z.string().min(1).nullable(),
  generationMode: z.enum(['binary', 'prompt-only']),
});

export type ImageOutputV1 = z.infer<typeof ImageOutputV1Schema>;
