import { config } from 'dotenv';
import { z } from 'zod';

config();

const numberFromString = z.preprocess((value) => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value);
    return Number.isNaN(parsed) ? value : parsed;
  }
  return value;
}, z.number().finite());

const EnvSchema = z.object({
  GEMINI_API_KEY: z.string().min(1),
  GEMINI_TEXT_MODEL: z.string().min(1).default('gemini-1.5-flash'),
  GEMINI_IMAGE_MODEL: z.string().min(1).default('gemini-2.0-flash-exp'),
  OUTPUT_DIR: z.string().min(1).default('out'),
  IMAGE_SIZE: z.string().min(1).default('1024x1024'),
  LOCALE: z.string().min(1).default('pt-BR'),
  TEMPERATURE_IDEA: numberFromString.default(0.5),
  TEMPERATURE_COPY: numberFromString.default(0.5),
});

function normalizeImageSize(input: string): { width: number; height: number; size: string } {
  const trimmed = input.trim().toLowerCase();
  if (trimmed.includes('x')) {
    const [wRaw, hRaw] = trimmed.split('x');
    const width = Number.parseInt(wRaw ?? '', 10);
    const height = Number.parseInt(hRaw ?? '', 10);
    if (!Number.isFinite(width) || !Number.isFinite(height)) {
      throw new Error(`Invalid IMAGE_SIZE: ${input}`);
    }
    return { width, height, size: `${width}x${height}` };
  }

  const size = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(size)) {
    throw new Error(`Invalid IMAGE_SIZE: ${input}`);
  }
  return { width: size, height: size, size: `${size}x${size}` };
}

const parsed = EnvSchema.parse(process.env);
const imageSize = normalizeImageSize(parsed.IMAGE_SIZE);

export const env = {
  ...parsed,
  IMAGE_SIZE: imageSize.size,
  imageSize,
};

export type Env = typeof env;
