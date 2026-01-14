import { z } from 'zod';

import { CopyV1Schema } from './copy.v1.js';
import { IdeaV1Schema } from './idea.v1.js';
import { ImageOutputV1Schema } from './image.v1.js';

export const PostV1Schema = z.object({
  platform: z.literal('instagram'),
  format: z.literal('single_image'),
  schemaVersion: z.literal('post.v1'),
  idea: IdeaV1Schema.extend({
    schemaVersion: z.literal('idea.v1'),
  }),
  copy: CopyV1Schema.extend({
    schemaVersion: z.literal('copy.v1'),
  }),
  image: ImageOutputV1Schema,
  metadata: z.object({
    companyId: z.string().min(1),
    brandVoice: z.string().min(1),
    createdAt: z.string().min(1),
    approvedBy: z.literal('terminal'),
    generationModels: z.object({
      idea: z.string().min(1),
      copy: z.string().min(1),
      image: z.string().min(1),
    }),
  }),
});

export type PostV1 = z.infer<typeof PostV1Schema>;
