import type { IdeaV1 } from '../schemas/idea.v1.js';
import type { Env } from '../env.js';
import { env } from '../env.js';
import { SCHEMA_REFS } from '../versioning/index.js';

import { buildCopyPrompt } from './copy.prompt.js';
import { buildIdeaPrompt } from './idea.prompt.js';
import { buildImagePrompt } from './image.prompt.js';

export type PromptPayload = {
  kind: 'idea' | 'copy' | 'image';
  prompt: string;
  model: string;
  temperature?: number;
  schemaRef: {
    file: string;
    name: string;
    version: string;
  };
};

export class PromptRegistry {
  private readonly currentEnv: Env;

  constructor(currentEnv: Env = env) {
    this.currentEnv = currentEnv;
  }

  buildIdeaPrompt(companyContext: unknown): PromptPayload {
    return {
      kind: 'idea',
      prompt: buildIdeaPrompt({
        locale: this.currentEnv.LOCALE,
        companyContext,
        schemaRef: SCHEMA_REFS.idea,
      }),
      model: this.currentEnv.GEMINI_TEXT_MODEL,
      temperature: this.currentEnv.TEMPERATURE_IDEA,
      schemaRef: SCHEMA_REFS.idea,
    };
  }

  buildCopyPrompt(companyContext: unknown, idea: IdeaV1): PromptPayload {
    return {
      kind: 'copy',
      prompt: buildCopyPrompt({
        locale: this.currentEnv.LOCALE,
        companyContext,
        idea,
        schemaRef: SCHEMA_REFS.copy,
      }),
      model: this.currentEnv.GEMINI_TEXT_MODEL,
      temperature: this.currentEnv.TEMPERATURE_COPY,
      schemaRef: SCHEMA_REFS.copy,
    };
  }

  buildImagePrompt(companyContext: unknown, idea: IdeaV1): PromptPayload {
    return {
      kind: 'image',
      prompt: buildImagePrompt({
        locale: this.currentEnv.LOCALE,
        companyContext,
        idea,
        imageSize: this.currentEnv.IMAGE_SIZE,
        schemaRef: SCHEMA_REFS.imagePrompt,
      }),
      model: this.currentEnv.GEMINI_TEXT_MODEL,
      temperature: this.currentEnv.TEMPERATURE_IDEA,
      schemaRef: SCHEMA_REFS.imagePrompt,
    };
  }
}
