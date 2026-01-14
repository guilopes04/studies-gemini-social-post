import type { IdeaV1 } from '../schemas/idea.v1.js';

export type ImagePromptInput = {
  locale: string;
  companyContext: unknown;
  idea: IdeaV1;
  imageSize: string;
  schemaRef: {
    file: string;
    name: string;
    version: string;
  };
};

export function buildImagePrompt(input: ImagePromptInput): string {
  const contextJson = JSON.stringify(input.companyContext, null, 2);
  const ideaJson = JSON.stringify(input.idea, null, 2);

  return [
    'TAREFA: Gere um prompt de imagem para Instagram (imagem unica) a partir do contexto.',
    `Idioma geral: ${input.locale}.`,
    'O prompt deve estar em ingles para melhor desempenho do modelo de imagem.',
    `Tamanho solicitado: ${input.imageSize}.`,
    `Schema alvo (Zod): ${input.schemaRef.name} em ${input.schemaRef.file}.`,
    'Retorne SOMENTE JSON puro. Sem markdown, sem blocos de codigo, sem texto extra.',
    'A resposta deve seguir exatamente as chaves do schema.',
    '',
    'Regras:',
    '- Respeite brand voice, doSay/dontSay, bannedTerms e contentRules.',
    '- Evite conteudo sensivel a menos que permitido.',
    '- Inclua complianceNotes quando houver riscos.',
    '- imageSize deve ser o tamanho solicitado.',
    '- textOnImage deve ser EXATAMENTE um de: none | minimal | yes (sem texto extra).',
    '- Se textOnImage for none, textOverlay deve ser null.',
    '- Se textOnImage for minimal/yes, textOverlay deve ser um objeto com title, subtitle (ou null) e bullets (max 4).',
    '- Evite repetir a mesma cena (mesa/caderno/caneta) sem necessidade. Varie a direcao visual.',
    '- Preencha subject, environment, lighting, mood, camera e props com detalhes concretos.',
    '- prompt deve ser bem detalhado e coerente com subject, environment, lighting, mood, camera e props.',
    '',
    'Exemplo minimo de saida JSON:',
    '{',
    '  "prompt": "Modern minimalist illustration of three stacked blocks representing priorities, subtle texture and soft shadows, clean negative space for readability.",',
    '  "subject": "Three stacked blocks with simple icons for essentials, goals, and leisure",',
    '  "environment": "Neutral studio backdrop with subtle grain, no specific location",',
    '  "lighting": "Soft diffused light from the left, gentle shadows",',
    '  "mood": "Calm, organized, encouraging",',
    '  "camera": "Orthographic or straight-on view, no perspective distortion",',
    '  "props": ["simple line icons", "subtle paper texture"],',
    '  "negativePrompt": "low quality, blurry, watermark",',
    '  "composition": "Centered stack with ample breathing space around it",',
    '  "styleNotes": ["clean", "bright", "professional", "minimal illustration"],',
    '  "colorPalette": ["#F5F3EE", "#1F2A44"],',
    '  "textOnImage": "minimal",',
    '  "textOverlay": {',
    '    "title": "3 prioridades do mes",',
    '    "subtitle": null,',
    '    "bullets": ["Essenciais", "Futuro", "Flexivel"]',
    '  },',
    '  "imageSize": "1024x1024",',
    '  "complianceNotes": ["No misleading claims"]',
    '}',
    '',
    'Contexto da empresa (JSON):',
    contextJson,
    '',
    'Ideia aprovada (JSON):',
    ideaJson,
  ].join('\n');
}
