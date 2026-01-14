import type { IdeaV1 } from '../schemas/idea.v1.js';

export type CopyPromptInput = {
  locale: string;
  companyContext: unknown;
  idea: IdeaV1;
  schemaRef: {
    file: string;
    name: string;
    version: string;
  };
};

export function buildCopyPrompt(input: CopyPromptInput): string {
  const contextJson = JSON.stringify(input.companyContext, null, 2);
  const ideaJson = JSON.stringify(input.idea, null, 2);

  return [
    'TASK: Generate the copy for an Instagram post (single image).',
    `Locale for user-facing content: ${input.locale}.`,
    `Target schema (Zod): ${input.schemaRef.name} in ${input.schemaRef.file}.`,
    'Return ONLY raw JSON. No markdown, no code fences, no extra text.',
    'All user-facing text fields must be written in pt-BR.',
    '',
    'Rules:',
    '- Follow brand voice, doSay/dontSay, bannedTerms, and contentRules.',
    '- Avoid sensitive content unless explicitly allowed.',
    '- captionShort must be 1-2 short lines.',
    '- captionLong must be at most ~2200 characters.',
    '- hashtags must have 10 to 20 items.',
    '- Align the copy with keyMessage, contentPillar, desiredAction, and textOverlay (headline/body/footer).',
    '- Include complianceNotes.',
    '- disclaimer can be null if not needed.',
    '',
    'Minimal JSON example:',
    '{',
    '  "captionShort": "Economizar ficou mais simples.",',
    '  "captionLong": "Texto longo aqui...",',
    '  "cta": "Comente sua duvida",',
    '  "hashtags": ["#financas", "#planejamento", "#educacao", "#dinheiro", "#organizar", "#foco", "#metas", "#habitos", "#aprendizado", "#equilibrio"],',
    '  "altText": "Descricao acessivel da imagem",',
    '  "disclaimer": null,',
    '  "suggestedPostTime": "Terca 19:00",',
    '  "complianceNotes": ["Nao prometer resultados"],',
    '  "variations": {',
    '    "A": "Variacao A da legenda",',
    '    "B": "Variacao B da legenda",',
    '    "C": "Variacao C da legenda"',
    '  }',
    '}',
    '',
    'Company context (JSON):',
    contextJson,
    '',
    'Approved idea (JSON):',
    ideaJson,
  ].join('\n');
}
