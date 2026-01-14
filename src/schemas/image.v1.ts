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
  textPlacement: z.object({
    box: z.object({
      x: z.number().min(0).max(100),
      y: z.number().min(0).max(100),
      width: z.number().min(5).max(100),
      height: z.number().min(5).max(100),
      unit: z.literal('percent'),
    }),
    alignment: z.enum(['left', 'center', 'right']).default('left'),
    paddingPercent: z.number().min(0).max(20).default(6),
    textColor: z.string().min(1).default('#0F172A'),
    fontFamily: z.string().min(1).default('Arial'),
  }),
  textContrast: z.object({
    textColor: z.string().min(1),
    backgroundTone: z.enum(['light', 'dark', 'mixed']),
    contrastReason: z.string().min(1),
  }),
  textPlacementGuidance: z.string().min(1),
  imageSize: z.string().min(1),
  complianceNotes: z.array(z.string()).default([]),
});

export type ImagePromptV1 = z.infer<typeof ImagePromptV1Schema>;

export const ImageOutputV1Schema = z.object({
  schemaVersion: z.literal('image.v1'),
  path: z.string().nullable(),
  composedPath: z.string().nullable().optional(),
  overlayPath: z.string().nullable().optional(),
  prompt: z.string().min(1),
  size: z.string().min(1),
  mimeType: z.string().min(1).nullable(),
  generationMode: z.enum(['binary', 'prompt-only']),
});

export type ImageOutputV1 = z.infer<typeof ImageOutputV1Schema>;
