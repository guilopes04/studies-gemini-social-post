import { z } from 'zod';

export const IdeaV1Schema = z.object({
  theme: z.string().min(1),
  objective: z.string().min(1),
  targetAudience: z.string().min(1),
  hook: z.string().min(1),
  keyMessage: z.string().min(1),
  contentPillar: z.string().min(1),
  desiredAction: z.string().min(1),
  postStructure: z.string().min(1),
  textOverlay: z.object({
    title: z.string().min(1),
    subtitle: z.string().min(1).nullable().default(null),
    bullets: z.array(z.string()).max(4).default([]),
  }),
  imageSuggestion: z.string().min(1),
  paletteStyle: z.string().min(1),
  complianceNotes: z.array(z.string()).default([]),
  risksObservations: z.array(z.string()).default([]),
});

export type IdeaV1 = z.infer<typeof IdeaV1Schema>;
