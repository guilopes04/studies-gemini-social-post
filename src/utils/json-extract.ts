import { z } from 'zod';

export type JsonExtractErrorDetails = {
  kind: 'json-extract';
  stage?: string;
  message: string;
  rawLength: number;
  rawPreview: string;
  extractedJsonPreview?: string;
  parseError?: string;
  zodIssues?: z.ZodIssue[];
};

export class JsonExtractError extends Error {
  readonly details: JsonExtractErrorDetails;

  constructor(details: JsonExtractErrorDetails) {
    super(details.message);
    this.name = 'JsonExtractError';
    this.details = details;
  }
}

function findJsonSubstring(raw: string): string | null {
  const startIndexes: number[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch === '{' || ch === '[') {
      startIndexes.push(i);
    }
  }

  for (const start of startIndexes) {
    const end = findJsonEnd(raw, start);
    if (end === null) {
      continue;
    }
    const snippet = raw.slice(start, end + 1);
    try {
      JSON.parse(snippet);
      return snippet;
    } catch {
      continue;
    }
  }
  return null;
}

function findJsonEnd(text: string, start: number): number | null {
  const stack: string[] = [];
  let inString = false;
  let escape = false;

  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];

    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === '\\') {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }

    if (ch === '{' || ch === '[') {
      stack.push(ch);
      continue;
    }

    if (ch === '}' || ch === ']') {
      const last = stack.pop();
      if (!last) {
        return null;
      }
      if ((ch === '}' && last !== '{') || (ch === ']' && last !== '[')) {
        return null;
      }
      if (stack.length === 0) {
        return i;
      }
    }
  }

  return null;
}

export function parseJsonWithSchema<T>(
  raw: string,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  options?: { stage?: string },
): { data: T; jsonText: string } {
  const stage = options?.stage;
  const rawPreview = raw.slice(0, 1000);

  const baseDetails = {
    kind: 'json-extract' as const,
    stage,
    rawLength: raw.length,
    rawPreview,
  };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    const extracted = findJsonSubstring(raw);
    if (!extracted) {
      throw new JsonExtractError({
        ...baseDetails,
        message: 'Unable to parse JSON and no JSON substring found.',
        parseError: error instanceof Error ? error.message : String(error),
      });
    }

    try {
      parsed = JSON.parse(extracted);
    } catch (inner) {
      throw new JsonExtractError({
        ...baseDetails,
        message: 'Failed to parse extracted JSON substring.',
        parseError: inner instanceof Error ? inner.message : String(inner),
        extractedJsonPreview: extracted.slice(0, 1000),
      });
    }

    const validated = schema.safeParse(parsed);
    if (!validated.success) {
      throw new JsonExtractError({
        ...baseDetails,
        message: 'JSON parsed but failed schema validation.',
        zodIssues: validated.error.issues,
        extractedJsonPreview: extracted.slice(0, 1000),
      });
    }

    return { data: validated.data, jsonText: extracted };
  }

  const validated = schema.safeParse(parsed);
  if (!validated.success) {
    throw new JsonExtractError({
      ...baseDetails,
      message: 'JSON parsed but failed schema validation.',
      zodIssues: validated.error.issues,
    });
  }

  return { data: validated.data, jsonText: raw };
}
