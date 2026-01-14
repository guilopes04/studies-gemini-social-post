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
    'TAREFA: Gere a copy de um post para Instagram (imagem unica).',
    `Idioma: ${input.locale}.`,
    `Schema alvo (Zod): ${input.schemaRef.name} em ${input.schemaRef.file}.`,
    'Retorne SOMENTE JSON puro. Sem markdown, sem blocos de codigo, sem texto extra.',
    'A resposta deve seguir exatamente as chaves do schema.',
    '',
    'Regras:',
    '- Respeite brand voice, doSay/dontSay, bannedTerms e contentRules.',
    '- Evite conteudo sensivel a menos que permitido.',
    '- captionShort deve ter 1-2 linhas curtas.',
    '- captionLong deve ter no maximo ~2200 caracteres.',
    '- hashtags devem ter entre 10 e 20 itens.',
    '- Alinhe a copy com keyMessage, contentPillar, desiredAction e textOverlay da ideia.',
    '- Inclua complianceNotes.',
    '- disclaimer pode ser null se nao for necessario.',
    '',
    'Exemplo minimo de saida JSON:',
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
    'Contexto da empresa (JSON):',
    contextJson,
    '',
    'Ideia aprovada (JSON):',
    ideaJson,
  ].join('\n');
}
