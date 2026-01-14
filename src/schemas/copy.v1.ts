import { z } from 'zod';

export const CopyV1Schema = z.object({
  captionShort: z.string().min(1),
  captionLong: z.string().min(1),
  cta: z.string().min(1),
  hashtags: z.array(z.string()).min(10).max(20),
  altText: z.string().min(1),
  disclaimer: z.string().min(1).nullable().default(null),
  suggestedPostTime: z.string().min(1),
  complianceNotes: z.array(z.string()).default([]),
  variations: z.object({
    A: z.string().min(1),
    B: z.string().min(1),
    C: z.string().min(1),
  }),
});

export type CopyV1 = z.infer<typeof CopyV1Schema>;
