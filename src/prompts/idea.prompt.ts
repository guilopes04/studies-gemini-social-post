export type SchemaRef = {
  file: string;
  name: string;
  version: string;
};

export type IdeaPromptInput = {
  locale: string;
  companyContext: unknown;
  schemaRef: SchemaRef;
};

export function buildIdeaPrompt(input: IdeaPromptInput): string {
  const contextJson = JSON.stringify(input.companyContext, null, 2);

  return [
    'TASK: Generate an Instagram post idea (single image).',
    `Locale for user-facing content: ${input.locale}.`,
    `Target schema (Zod): ${input.schemaRef.name} in ${input.schemaRef.file}.`,
    'Return ONLY raw JSON. No markdown, no code fences, no extra text.',
    'All user-facing text fields must be written in pt-BR.',
    '',
    'Rules:',
    '- Follow brand voice, doSay/dontSay, bannedTerms, and contentRules.',
    '- Avoid sensitive content unless explicitly allowed.',
    '- Be creative with visual direction; avoid repeating the same scene.',
    '- You may use people, urban scenes, symbolic objects, or graphic motifs if coherent with the brand.',
    '- Use assets.imageStyleReferences and instagram.layoutPatterns to guide the visual direction when present.',
    '- Include complianceNotes and risksObservations as arrays of strings.',
    '- postStructure must state single_image and describe the visual hierarchy/blocks.',
    '- contentPillar must match a valid pillar from the context.',
    '- keyMessage and desiredAction must be clear and actionable.',
    '- textOverlay must reflect the chosen structure.',
    '- headline must be short and strong; body must be a short paragraph (1-3 sentences); footer is optional.',
    '- Avoid list formatting; prefer natural sentences.',
    '- imageSuggestion must be detailed (subject, environment, light, mood, composition, key elements, and what to avoid).',
    '- paletteStyle must be short; use "N/A" if unavailable.',
    '',
    'Minimal JSON example:',
    '{',
    '  "theme": "Educacao financeira basica",',
    '  "objective": "Gerar salvamentos e comentarios",',
    '  "targetAudience": "Jovens profissionais iniciando carreira",',
    '  "hook": "O erro comum que custa caro todo mes",',
    '  "keyMessage": "Separar o salario em etapas simples evita gastos impulsivos.",',
    '  "contentPillar": "habitos e rotina",',
    '  "desiredAction": "Salvar e comentar o passo mais dificil",',
    '  "postStructure": "single_image com headline e paragrafo curto sobreposto, sem listas",',
    '  "textOverlay": {',
    '    "headline": "Salario caiu: por onde comecar?",',
    '    "body": "Um passo simples ja muda o mes e evita o aperto no fim do mes.",',
    '    "footer": null',
    '  },',
    '  "imageSuggestion": "Ilustracao minimalista com tres caixas numeradas (1,2,3) e icones simples. Fundo claro, luz suave, composicao centralizada, espaco negativo para leitura. Evitar fotos de luxo ou elementos de investimento.",',
    '  "paletteStyle": "tons neutros com destaque em verde",',
    '  "complianceNotes": ["Nao prometer resultados garantidos"],',
    '  "risksObservations": ["Evitar termos absolutos como sempre e nunca"]',
    '}',
    '',
    'Company context (JSON):',
    contextJson,
  ].join('\\n');
}
