import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import process from 'process';
import { createInterface } from 'readline/promises';

import { env } from './env.js';
import { GeminiService, GeminiServiceError } from './services/gemini.service.js';
import { ImageOutputV1Schema } from './schemas/image.v1.js';
import { PostV1Schema } from './schemas/post.v1.js';
import type { CopyV1 } from './schemas/copy.v1.js';
import type { IdeaV1 } from './schemas/idea.v1.js';
import { composeImageWithText } from './utils/image-compose.js';
import { sha256 } from './utils/hash.js';
import { SCHEMA_VERSIONS } from './versioning/index.js';

type RunRecord = {
  startedAt: string;
  finishedAt?: string;
  durationMs?: number;
  status?: 'approved' | 'rejected' | 'failed' | 'interrupted';
  outputDir: string;
  models: {
    idea: string;
    copy: string;
    image: string;
  };
  parameters: {
    temperatures: {
      idea: number;
      copy: number;
    };
    imageSize: string;
    locale: string;
  };
  env: {
    GEMINI_TEXT_MODEL: string;
    GEMINI_IMAGE_MODEL: string;
    OUTPUT_DIR: string;
    IMAGE_SIZE: string;
    LOCALE: string;
    TEMPERATURE_IDEA: number;
    TEMPERATURE_COPY: number;
  };
  hashes: {
    companyContext?: string;
    promptIdea?: string;
    promptCopy?: string;
    promptImage?: string;
    idea?: string;
    copy?: string;
    post?: string;
  };
  timings?: {
    ideaMs?: number;
    copyMs?: number;
    imagePromptMs?: number;
    imageGenMs?: number;
    totalGeminiMs?: number;
  };
  error?: {
    stage?: string;
    message: string;
    details?: unknown;
  };
};

const PROJECT_NAME = 'studies-gemini-social-post';

async function main(): Promise<void> {
  const startedAt = new Date();
  const timestamp = formatTimestamp(startedAt);
  const outputDir = path.resolve(env.OUTPUT_DIR, timestamp);
  const outputDirRelative = toPosixPath(path.relative(process.cwd(), outputDir));
  await mkdir(outputDir, { recursive: true });
  const rawDir = path.join(outputDir, 'raw');
  const promptDir = path.join(outputDir, 'prompt');
  await mkdir(rawDir, { recursive: true });
  await mkdir(promptDir, { recursive: true });

  const runRecord: RunRecord = {
    startedAt: startedAt.toISOString(),
    outputDir: outputDirRelative,
    models: {
      idea: env.GEMINI_TEXT_MODEL,
      copy: env.GEMINI_TEXT_MODEL,
      image: env.GEMINI_IMAGE_MODEL,
    },
    parameters: {
      temperatures: {
        idea: env.TEMPERATURE_IDEA,
        copy: env.TEMPERATURE_COPY,
      },
      imageSize: env.IMAGE_SIZE,
      locale: env.LOCALE,
    },
    env: {
      GEMINI_TEXT_MODEL: env.GEMINI_TEXT_MODEL,
      GEMINI_IMAGE_MODEL: env.GEMINI_IMAGE_MODEL,
      OUTPUT_DIR: env.OUTPUT_DIR,
      IMAGE_SIZE: env.IMAGE_SIZE,
      LOCALE: env.LOCALE,
      TEMPERATURE_IDEA: env.TEMPERATURE_IDEA,
      TEMPERATURE_COPY: env.TEMPERATURE_COPY,
    },
    hashes: {},
  };

  const runPath = path.join(outputDir, 'run.json');

  let interrupted = false;
  process.on('SIGINT', () => {
    if (interrupted) {
      return;
    }
    interrupted = true;
    void finalizeRun(runRecord, runPath, startedAt, 'interrupted').finally(() => {
      process.exit(0);
    });
  });

  printHeader();

  const companyContext = await loadCompanyContext();
  await writeJson(path.join(outputDir, 'company-context.used.json'), companyContext);
  runRecord.hashes.companyContext = sha256(JSON.stringify(companyContext));

  const service = new GeminiService();

  let ideaResult: { data: IdeaV1; rawText: string; promptText: string };
  try {
    const generated = await service.generateIdea(companyContext);
    ideaResult = {
      data: generated.data,
      rawText: generated.rawText,
      promptText: generated.promptText,
    };
    recordTiming(runRecord, 'ideaMs', generated.durationMs);
    logGeminiTiming('idea', generated.durationMs);
    await writeText(path.join(promptDir, 'idea.txt'), generated.promptText);
    await writeText(path.join(rawDir, 'idea.txt'), generated.rawText);
    runRecord.hashes.promptIdea = sha256(generated.promptText);
  } catch (error) {
    await handleGeminiError(error, outputDir, runRecord, runPath, startedAt);
    return;
  }

  renderIdea(ideaResult.data);

  const approved = await askApproval();

  const ideaWithVersion = {
    ...ideaResult.data,
    schemaVersion: SCHEMA_VERSIONS.idea,
  };

  if (!approved) {
    await writeJson(path.join(outputDir, 'idea.rejected.json'), ideaWithVersion);
    runRecord.hashes.idea = sha256(JSON.stringify(ideaWithVersion));
    logGeminiTotal(runRecord);
    await finalizeRun(runRecord, runPath, startedAt, 'rejected');
    console.log(`Output: ${outputDirRelative}`);
    console.log('Status: idea rejected.');
    return;
  }

  await writeJson(path.join(outputDir, 'idea.approved.json'), ideaWithVersion);
  runRecord.hashes.idea = sha256(JSON.stringify(ideaWithVersion));

  let copyResult: { data: CopyV1; rawText: string; promptText: string };
  let imageResult: Awaited<ReturnType<GeminiService['generateImage']>>;
  try {
    const [copyGenerated, imageGenerated] = await Promise.all([
      service.generateCopy(companyContext, ideaResult.data),
      service.generateImage(companyContext, ideaResult.data),
    ]);

    copyResult = {
      data: copyGenerated.data,
      rawText: copyGenerated.rawText,
      promptText: copyGenerated.promptText,
    };
    imageResult = imageGenerated;

    recordTiming(runRecord, 'copyMs', copyGenerated.durationMs);
    logGeminiTiming('copy', copyGenerated.durationMs);
    await writeText(path.join(promptDir, 'copy.txt'), copyGenerated.promptText);
    await writeText(path.join(rawDir, 'copy.txt'), copyGenerated.rawText);
    runRecord.hashes.promptCopy = sha256(copyGenerated.promptText);

    recordTiming(runRecord, 'imagePromptMs', imageResult.promptDurationMs);
    logGeminiTiming('image prompt', imageResult.promptDurationMs);
    if (typeof imageResult.imageDurationMs === 'number') {
      recordTiming(runRecord, 'imageGenMs', imageResult.imageDurationMs);
      logGeminiTiming('image generation', imageResult.imageDurationMs);
    }

    const rawImageCombined = [
      'IMAGE_PROMPT_RESPONSE',
      imageResult.rawPromptText,
      '',
      'IMAGE_PROMPT_USED',
      imageResult.imagePromptUsed,
      '',
      'IMAGE_GENERATION_INFO',
      imageResult.rawImageInfo,
    ].join('\n');

    await writeText(path.join(promptDir, 'image.txt'), imageResult.promptText);
    await writeText(path.join(rawDir, 'image.txt'), rawImageCombined);
    runRecord.hashes.promptImage = sha256(imageResult.promptText);
  } catch (error) {
    await handleGeminiError(error, outputDir, runRecord, runPath, startedAt);
    return;
  }

  const copyWithVersion = {
    ...copyResult.data,
    schemaVersion: SCHEMA_VERSIONS.copy,
  };
  await writeJson(path.join(outputDir, 'copy.json'), copyWithVersion);
  runRecord.hashes.copy = sha256(JSON.stringify(copyWithVersion));

  const imageOutput = await persistImageResult(imageResult, outputDir, outputDirRelative, companyContext);
  const overlayOutput = await composeOverlayIfPossible({
    imageOutput,
    imagePrompt: imageResult.promptSpec,
    idea: ideaResult.data,
    outputDir,
    outputDirRelative,
  });

  const imageOutputWithOverlay = overlayOutput
    ? { ...imageOutput, composedPath: overlayOutput.composedPath, overlayPath: overlayOutput.overlayPath }
    : imageOutput;

  const postReady = {
    platform: 'instagram',
    format: 'single_image',
    schemaVersion: SCHEMA_VERSIONS.post,
    idea: ideaWithVersion,
    copy: copyWithVersion,
    image: imageOutputWithOverlay,
    metadata: {
      companyId: getCompanyId(companyContext),
      brandVoice: getBrandVoice(companyContext),
      createdAt: new Date().toISOString(),
      approvedBy: 'terminal',
      generationModels: {
        idea: env.GEMINI_TEXT_MODEL,
        copy: env.GEMINI_TEXT_MODEL,
        image: env.GEMINI_IMAGE_MODEL,
      },
    },
  };

  const validatedPost = PostV1Schema.parse(postReady);
  await writeJson(path.join(outputDir, 'post.ready.json'), validatedPost);
  runRecord.hashes.post = sha256(JSON.stringify(validatedPost));

  logGeminiTotal(runRecord);
  await finalizeRun(runRecord, runPath, startedAt, 'approved');

  console.log(`Output: ${outputDirRelative}`);
  console.log(`Status: approved. Image mode: ${imageOutput.generationMode}`);
}

function formatTimestamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join('') +
    '-' +
    [pad(date.getHours()), pad(date.getMinutes()), pad(date.getSeconds())].join('');
}

function toPosixPath(filePath: string): string {
  if (!filePath) {
    return '.';
  }
  return filePath.split(path.sep).join('/');
}

async function writeJson(filePath: string, data: unknown): Promise<void> {
  await writeFile(filePath, JSON.stringify(data, null, 2));
}

async function writeText(filePath: string, content: string): Promise<void> {
  await writeFile(filePath, content ?? '', 'utf-8');
}

async function loadCompanyContext(): Promise<unknown> {
  const contextPath = path.resolve('data', 'company-context.mock.json');
  const raw = await readFile(contextPath, 'utf-8');
  return JSON.parse(raw);
}

function printHeader(): void {
  console.log(`${PROJECT_NAME}`);
  console.log(`Text model: ${env.GEMINI_TEXT_MODEL}`);
  console.log(`Image model: ${env.GEMINI_IMAGE_MODEL}`);
  console.log('');
}

function renderIdea(idea: IdeaV1): void {
  console.log('IDEIA GERADA');
  console.log(`Tema: ${idea.theme}`);
  console.log(`Objetivo: ${idea.objective}`);
  console.log(`Publico-alvo: ${idea.targetAudience}`);
  console.log(`Hook/Angulo: ${idea.hook}`);
  console.log(`Mensagem-chave: ${idea.keyMessage}`);
  console.log(`Pilar de conteudo: ${idea.contentPillar}`);
  console.log(`Acao desejada: ${idea.desiredAction}`);
  console.log(`Estrutura do post: ${idea.postStructure}`);
  console.log('Texto na imagem:');
  console.log(`- Headline: ${idea.textOverlay.headline}`);
  if (idea.textOverlay.body) {
    console.log(`- Body: ${idea.textOverlay.body}`);
  }
  if (idea.textOverlay.footer) {
    console.log(`- Footer: ${idea.textOverlay.footer}`);
  }
  console.log(`Sugestao de imagem: ${idea.imageSuggestion}`);
  console.log(`Paleta/Estilo: ${idea.paletteStyle}`);
  console.log('Riscos/Observacoes:');
  if (idea.risksObservations.length === 0) {
    console.log('- Nenhum risco apontado.');
  } else {
    for (const risk of idea.risksObservations) {
      console.log(`- ${risk}`);
    }
  }
  console.log('Compliance:');
  if (idea.complianceNotes.length === 0) {
    console.log('- Nenhuma nota de compliance.');
  } else {
    for (const note of idea.complianceNotes) {
      console.log(`- ${note}`);
    }
  }
  console.log('');
}

async function askApproval(): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    while (true) {
      const answer = await rl.question('Aprovar ideia? (y/n) ');
      const normalized = answer.trim().toLowerCase();
      if (normalized === 'y') {
        return true;
      }
      if (normalized === 'n') {
        return false;
      }
      console.log('Resposta invalida. Use y ou n.');
    }
  } finally {
    rl.close();
  }
}

async function finalizeRun(
  runRecord: RunRecord,
  runPath: string,
  startedAt: Date,
  status: RunRecord['status'],
  error?: RunRecord['error'],
): Promise<void> {
  runRecord.status = status;
  runRecord.finishedAt = new Date().toISOString();
  runRecord.durationMs = Date.now() - startedAt.getTime();
  if (error) {
    runRecord.error = error;
  }
  await writeJson(runPath, runRecord);
  await writeLatestPointer(runRecord);
}

async function handleGeminiError(
  error: unknown,
  outputDir: string,
  runRecord: RunRecord,
  runPath: string,
  startedAt: Date,
): Promise<void> {
  if (error instanceof GeminiServiceError) {
    const prefix = stageToPrefix(error.stage);
    if (error.promptText) {
      await writeText(path.join(outputDir, 'prompt', `${prefix}.txt`), error.promptText);
    }
    if (error.rawText) {
      await writeText(path.join(outputDir, 'raw', `${prefix}.txt`), error.rawText);
    }
    if (error.details) {
      await writeJson(path.join(outputDir, 'parse-error.json'), error.details);
    }
    logGeminiTotal(runRecord);
    await finalizeRun(runRecord, runPath, startedAt, 'failed', {
      stage: error.stage,
      message: error.message,
      details: error.details,
    });
    console.error(`Erro na etapa ${error.stage}: ${error.message}`);
    return;
  }

  logGeminiTotal(runRecord);
  await finalizeRun(runRecord, runPath, startedAt, 'failed', {
    message: error instanceof Error ? error.message : String(error),
    details: error,
  });
  console.error(`Erro inesperado: ${error instanceof Error ? error.message : String(error)}`);
}

function stageToPrefix(stage: string): string {
  if (stage === 'idea') {
    return 'idea';
  }
  if (stage === 'copy') {
    return 'copy';
  }
  if (stage === 'image-prompt') {
    return 'image';
  }
  return 'unknown';
}

async function persistImageResult(
  imageResult: {
    imageResult?: { mimeType: string; base64: string };
    imagePromptUsed: string;
    promptSpec: unknown;
    rawImageInfo: string;
    error?: string;
  },
  outputDir: string,
  outputDirRelative: string,
  companyContext: unknown,
): Promise<ReturnType<typeof ImageOutputV1Schema.parse>> {
  if (imageResult.imageResult) {
    const extension = imageResult.imageResult.mimeType === 'image/jpeg' ? 'jpg' : 'png';
    const fileName = `image.${extension}`;
    const filePath = path.join(outputDir, fileName);
    await writeFile(filePath, Buffer.from(imageResult.imageResult.base64, 'base64'));

    const imageOutput = {
      schemaVersion: SCHEMA_VERSIONS.image,
      path: toPosixPath(path.join(outputDirRelative, fileName)),
      prompt: imageResult.imagePromptUsed,
      size: env.IMAGE_SIZE,
      mimeType: imageResult.imageResult.mimeType,
      generationMode: 'binary' as const,
    };

    return ImageOutputV1Schema.parse(imageOutput);
  }

  const fallback = {
    reason: imageResult.error ?? 'Image generation not available.',
    promptUsed: imageResult.imagePromptUsed,
    promptSpec: imageResult.promptSpec,
    rawImageInfo: imageResult.rawImageInfo,
    model: env.GEMINI_IMAGE_MODEL,
    companyId: getCompanyId(companyContext),
    createdAt: new Date().toISOString(),
  };
  await writeJson(path.join(outputDir, 'image.fallback.json'), fallback);

  const imageOutput = {
    schemaVersion: SCHEMA_VERSIONS.image,
    path: null,
    prompt: imageResult.imagePromptUsed,
    size: env.IMAGE_SIZE,
    mimeType: null,
    generationMode: 'prompt-only' as const,
  };

  return ImageOutputV1Schema.parse(imageOutput);
}

function getCompanyId(context: any): string {
  if (context?.company?.id) {
    return String(context.company.id);
  }
  return 'unknown';
}

function getBrandVoice(context: any): string {
  const voice = context?.brand?.voice;
  if (!voice) {
    return 'unknown';
  }
  if (typeof voice === 'string') {
    return voice;
  }
  if (voice?.brandPersona) {
    return String(voice.brandPersona);
  }
  if (Array.isArray(voice?.tone)) {
    return voice.tone.join(', ');
  }
  return 'unknown';
}

type TimingKey = Exclude<keyof NonNullable<RunRecord['timings']>, 'totalGeminiMs'>;

function recordTiming(runRecord: RunRecord, key: TimingKey, durationMs: number): void {
  if (!Number.isFinite(durationMs)) {
    return;
  }
  if (!runRecord.timings) {
    runRecord.timings = {};
  }
  runRecord.timings[key] = Math.round(durationMs);
  runRecord.timings.totalGeminiMs = computeTotalGeminiMs(runRecord.timings);
}

function computeTotalGeminiMs(timings: NonNullable<RunRecord['timings']>): number {
  return Object.entries(timings)
    .filter(([entryKey]) => entryKey !== 'totalGeminiMs')
    .reduce((sum, [, value]) => sum + (typeof value === 'number' ? value : 0), 0);
}

function logGeminiTiming(label: string, durationMs: number): void {
  console.log(`Gemini ${label}: ${formatDuration(durationMs)}`);
}

function logGeminiTotal(runRecord: RunRecord): void {
  if (!runRecord.timings?.totalGeminiMs) {
    return;
  }
  console.log(`Gemini total: ${formatDuration(runRecord.timings.totalGeminiMs)}`);
}

function formatDuration(durationMs: number): string {
  const rounded = Math.round(durationMs);
  if (rounded >= 1000) {
    return `${(rounded / 1000).toFixed(2)}s`;
  }
  return `${rounded}ms`;
}

async function writeLatestPointer(runRecord: RunRecord): Promise<void> {
  const latestPath = path.resolve(env.OUTPUT_DIR, 'latest.json');
  const outputDir = runRecord.outputDir;
  const latest = {
    outputDir,
    runFile: `${outputDir}/run.json`,
    status: runRecord.status ?? 'unknown',
    startedAt: runRecord.startedAt,
    finishedAt: runRecord.finishedAt ?? null,
  };
  await writeJson(latestPath, latest);
}

async function composeOverlayIfPossible(params: {
  imageOutput: ReturnType<typeof ImageOutputV1Schema.parse>;
  imagePrompt: {
    textPlacement: {
      box: { x: number; y: number; width: number; height: number; unit: 'percent' };
      alignment: 'left' | 'center' | 'right';
      paddingPercent: number;
      textColor: string;
      fontFamily: string;
    };
    textContrast: {
      textColor: string;
      backgroundTone: 'light' | 'dark' | 'mixed';
      contrastReason: string;
    };
    textPlacementGuidance: string;
  };
  idea: IdeaV1;
  outputDir: string;
  outputDirRelative: string;
}): Promise<{ composedPath: string; overlayPath: string } | null> {
  if (!params.imageOutput.path || params.imageOutput.generationMode !== 'binary') {
    return null;
  }

  const overlay = params.idea.textOverlay;
  if (!overlay?.headline) {
    return null;
  }

  const inputPath = path.resolve(params.imageOutput.path);
  const composedFileName = 'image.composed.png';
  const composedPathAbs = path.join(params.outputDir, composedFileName);
  const composedPathRel = toPosixPath(path.join(params.outputDirRelative, composedFileName));

  let composeResult: Awaited<ReturnType<typeof composeImageWithText>> | null = null;

  try {
    const result = await composeImageWithText({
      inputPath,
      outputPath: composedPathAbs,
      overlay: {
        headline: overlay.headline,
        body: overlay.body ?? null,
        footer: overlay.footer ?? null,
      },
      placement: params.imagePrompt.textPlacement,
    });
    composeResult = result;

    if (result.resolvedTextColor !== result.requestedTextColor) {
      console.log(
        `Ajuste de contraste: cor de texto ${result.requestedTextColor} -> ${result.resolvedTextColor} (ratio ${result.contrastRatio.toFixed(
          2,
        )})`,
      );
    }
  } catch (error) {
    await writeJson(path.join(params.outputDir, 'image.overlay.error.json'), {
      message: error instanceof Error ? error.message : String(error),
    });
    return null;
  }

  if (!composeResult) {
    return null;
  }

  const overlayFileName = 'image.overlay.json';
  const overlayPathAbs = path.join(params.outputDir, overlayFileName);
  const overlayPathRel = toPosixPath(path.join(params.outputDirRelative, overlayFileName));
  await writeJson(overlayPathAbs, {
    text: overlay,
    placement: params.imagePrompt.textPlacement,
    contrast: params.imagePrompt.textContrast,
    guidance: params.imagePrompt.textPlacementGuidance,
    resolved: composeResult,
  });

  return { composedPath: composedPathRel, overlayPath: overlayPathRel };
}

void main().catch((error) => {
  console.error(`Erro inesperado: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
