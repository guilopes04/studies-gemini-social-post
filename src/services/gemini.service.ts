import { GoogleGenerativeAI } from '@google/generative-ai';
import { performance } from 'perf_hooks';
import type { z } from 'zod';

import { env } from '../env.js';
import { PromptRegistry } from '../prompts/registry.js';
import { CopyV1Schema, type CopyV1 } from '../schemas/copy.v1.js';
import { IdeaV1Schema, type IdeaV1 } from '../schemas/idea.v1.js';
import { ImagePromptV1Schema, type ImagePromptV1 } from '../schemas/image.v1.js';
import { JsonExtractError, parseJsonWithSchema } from '../utils/json-extract.js';

const SYSTEM_INSTRUCTION =
  'You are a social media strategist, copywriter, and art director. ' +
  'Be clear, compliant, and concise. Follow brand voice and content rules.';

export type JsonGenerationResult<T> = {
  data: T;
  rawText: string;
  jsonText: string;
  promptText: string;
  model: string;
  temperature?: number;
  durationMs: number;
};

export type ImageGenerationResult = {
  promptText: string;
  rawPromptText: string;
  promptSpec: ImagePromptV1;
  imagePromptUsed: string;
  imageModel: string;
  promptModel: string;
  promptDurationMs: number;
  imageDurationMs?: number;
  totalDurationMs: number;
  imageResult?: {
    mimeType: string;
    base64: string;
  };
  rawImageInfo: string;
  error?: string;
};

export class GeminiServiceError extends Error {
  readonly stage: string;
  readonly promptText?: string;
  readonly rawText?: string;
  readonly details?: unknown;

  constructor(options: {
    stage: string;
    message: string;
    promptText?: string;
    rawText?: string;
    details?: unknown;
    cause?: unknown;
  }) {
    super(options.message, options.cause ? { cause: options.cause } : undefined);
    this.name = 'GeminiServiceError';
    this.stage = options.stage;
    this.promptText = options.promptText;
    this.rawText = options.rawText;
    this.details = options.details;
  }
}

export class GeminiService {
  private readonly client: GoogleGenerativeAI;
  private readonly registry: PromptRegistry;

  constructor(registry: PromptRegistry = new PromptRegistry(), apiKey: string = env.GEMINI_API_KEY) {
    this.client = new GoogleGenerativeAI(apiKey);
    this.registry = registry;
  }

  async generateIdea(companyContext: unknown): Promise<JsonGenerationResult<IdeaV1>> {
    const payload = this.registry.buildIdeaPrompt(companyContext);
    return this.generateJson(payload, IdeaV1Schema, 'idea');
  }

  async generateCopy(
    companyContext: unknown,
    idea: IdeaV1,
  ): Promise<JsonGenerationResult<CopyV1>> {
    const payload = this.registry.buildCopyPrompt(companyContext, idea);
    return this.generateJson(payload, CopyV1Schema, 'copy');
  }

  async generateImage(companyContext: unknown, idea: IdeaV1): Promise<ImageGenerationResult> {
    const promptPayload = this.registry.buildImagePrompt(companyContext, idea);
    const promptTiming = await this.generateTextWithTiming(
      promptPayload.prompt,
      promptPayload.model,
      promptPayload.temperature,
    );
    const rawPromptText = promptTiming.text;

    let promptSpec: ImagePromptV1;
    try {
      const parsed = parseJsonWithSchema(rawPromptText, ImagePromptV1Schema, {
        stage: 'image-prompt',
      });
      promptSpec = parsed.data;
    } catch (error) {
      if (error instanceof JsonExtractError) {
        throw new GeminiServiceError({
          stage: 'image-prompt',
          message: 'Failed to parse image prompt JSON.',
          promptText: promptPayload.prompt,
          rawText: rawPromptText,
          details: error.details,
          cause: error,
        });
      }
      throw new GeminiServiceError({
        stage: 'image-prompt',
        message: 'Unexpected error while parsing image prompt JSON.',
        promptText: promptPayload.prompt,
        rawText: rawPromptText,
        details: error,
        cause: error,
      });
    }

    const imagePromptUsed = buildImagePromptFromSpec(promptSpec);

    const imageStart = performance.now();
    try {
      const imageResponse = await this.generateImageBinary(imagePromptUsed, env.GEMINI_IMAGE_MODEL);
      const imageDurationMs = performance.now() - imageStart;
      return {
        promptText: promptPayload.prompt,
        rawPromptText,
        promptSpec,
        imagePromptUsed,
        imageModel: env.GEMINI_IMAGE_MODEL,
        promptModel: promptPayload.model,
        promptDurationMs: promptTiming.durationMs,
        imageDurationMs,
        totalDurationMs: promptTiming.durationMs + imageDurationMs,
        imageResult: imageResponse.image ?? undefined,
        rawImageInfo: imageResponse.rawInfo,
        error: imageResponse.error,
      };
    } catch (error) {
      const imageDurationMs = performance.now() - imageStart;
      return {
        promptText: promptPayload.prompt,
        rawPromptText,
        promptSpec,
        imagePromptUsed,
        imageModel: env.GEMINI_IMAGE_MODEL,
        promptModel: promptPayload.model,
        promptDurationMs: promptTiming.durationMs,
        imageDurationMs,
        totalDurationMs: promptTiming.durationMs + imageDurationMs,
        rawImageInfo: JSON.stringify({ error: serializeError(error) }, null, 2),
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  private async generateJson<T>(
    payload: { prompt: string; model: string; temperature?: number },
    schema: z.ZodType<T, z.ZodTypeDef, unknown>,
    stage: string,
  ): Promise<JsonGenerationResult<T>> {
    const timing = await this.generateTextWithTiming(
      payload.prompt,
      payload.model,
      payload.temperature,
    );
    const rawText = timing.text;

    try {
      const parsed = parseJsonWithSchema(rawText, schema, { stage });
      return {
        data: parsed.data,
        rawText,
        jsonText: parsed.jsonText,
        promptText: payload.prompt,
        model: payload.model,
        temperature: payload.temperature,
        durationMs: timing.durationMs,
      };
    } catch (error) {
      if (error instanceof JsonExtractError) {
        throw new GeminiServiceError({
          stage,
          message: 'Failed to parse JSON output.',
          promptText: payload.prompt,
          rawText,
          details: error.details,
          cause: error,
        });
      }
      throw new GeminiServiceError({
        stage,
        message: 'Unexpected error while parsing JSON output.',
        promptText: payload.prompt,
        rawText,
        details: error,
        cause: error,
      });
    }
  }

  private async generateTextWithTiming(
    prompt: string,
    modelName: string,
    temperature?: number,
  ): Promise<{ text: string; durationMs: number }> {
    const model = this.client.getGenerativeModel({
      model: modelName,
      systemInstruction: SYSTEM_INSTRUCTION,
    });

    const request: {
      contents: { role: 'user'; parts: { text: string }[] }[];
      generationConfig?: { temperature: number };
    } = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
    };

    if (typeof temperature === 'number') {
      request.generationConfig = { temperature };
    }

    const start = performance.now();
    const result = await model.generateContent(request);
    const durationMs = performance.now() - start;
    return { text: result.response.text(), durationMs };
  }

  private async generateImageBinary(
    prompt: string,
    modelName: string,
  ): Promise<{ image?: { mimeType: string; base64: string }; rawInfo: string; error?: string }> {
    const model = this.client.getGenerativeModel({
      model: modelName,
      systemInstruction: SYSTEM_INSTRUCTION,
    });

    const result = await model.generateContent(prompt);
    const response = result.response;
    const image = extractImageFromResponse(response as unknown as Record<string, unknown>);
    const rawInfo = serializeImageResponse(response as unknown as Record<string, unknown>);

    if (!image) {
      return { rawInfo, error: 'No image parts found in response.' };
    }

    return { image, rawInfo };
  }
}

function buildImagePromptFromSpec(spec: ImagePromptV1): string {
  const style = spec.styleNotes.length > 0 ? `Style: ${spec.styleNotes.join(', ')}` : '';
  const palette =
    spec.colorPalette.length > 0 ? `Color palette: ${spec.colorPalette.join(', ')}` : '';
  const props = spec.props.length > 0 ? `Props: ${spec.props.join(', ')}` : '';
  const textOnImage = `Text on image: ${spec.textOnImage}`;
  const textPlacement = `Text placement guidance: ${spec.textPlacementGuidance}`;
  const placementBox = `Text placement box (percent): x=${spec.textPlacement.box.x}, y=${spec.textPlacement.box.y}, width=${spec.textPlacement.box.width}, height=${spec.textPlacement.box.height}, align=${spec.textPlacement.alignment}, padding=${spec.textPlacement.paddingPercent}`;
  const contrast = `Text contrast: ${spec.textContrast.textColor} on ${spec.textContrast.backgroundTone} background (${spec.textContrast.contrastReason})`;
  const noTextTerms = 'text, letters, numbers, typography, logo, watermark, signature';
  const negativePrompt = spec.negativePrompt
    ? `${spec.negativePrompt}, ${noTextTerms}`
    : noTextTerms;
  const negative = `Avoid: ${negativePrompt}`;

  return [
    spec.prompt,
    `Subject: ${spec.subject}`,
    `Environment: ${spec.environment}`,
    `Lighting: ${spec.lighting}`,
    `Mood: ${spec.mood}`,
    `Camera: ${spec.camera}`,
    props,
    spec.composition,
    style,
    palette,
    textOnImage,
    placementBox,
    textPlacement,
    contrast,
    `Size: ${spec.imageSize}`,
    negative,
  ]
    .filter(Boolean)
    .join('\n');
}

function extractImageFromResponse(
  response: Record<string, unknown>,
): { mimeType: string; base64: string } | null {
  const candidates = Array.isArray((response as any).candidates) ? (response as any).candidates : [];
  for (const candidate of candidates) {
    const parts = candidate?.content?.parts ?? [];
    for (const part of parts) {
      const inlineData = part?.inlineData;
      if (inlineData?.mimeType && inlineData?.data) {
        if (String(inlineData.mimeType).startsWith('image/')) {
          return {
            mimeType: String(inlineData.mimeType),
            base64: String(inlineData.data),
          };
        }
      }
    }
  }
  return null;
}

function serializeImageResponse(response: Record<string, unknown>): string {
  const candidates = Array.isArray((response as any).candidates) ? (response as any).candidates : [];
  const simplified = candidates.map((candidate: any, index: number) => ({
    index,
    finishReason: candidate?.finishReason,
    parts: (candidate?.content?.parts ?? []).map((part: any) => {
      if (part?.text) {
        return { text: part.text };
      }
      if (part?.inlineData) {
        return {
          inlineData: {
            mimeType: part.inlineData.mimeType,
            dataLength: part.inlineData.data ? String(part.inlineData.data).length : 0,
          },
        };
      }
      return { unknownPart: Object.keys(part ?? {}) };
    }),
  }));

  return JSON.stringify({ candidates: simplified }, null, 2);
}

function serializeError(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
    };
  }
  return { message: String(error) };
}
