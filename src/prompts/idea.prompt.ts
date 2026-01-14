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
    'TAREFA: Gere uma ideia de post para Instagram (imagem unica).',
    `Idioma: ${input.locale}.`,
    `Schema alvo (Zod): ${input.schemaRef.name} em ${input.schemaRef.file}.`,
    'Retorne SOMENTE JSON puro. Sem markdown, sem blocos de codigo, sem texto extra.',
    'A resposta deve seguir exatamente as chaves do schema.',
    '',
    'Regras:',
    '- Respeite brand voice, doSay/dontSay, bannedTerms e contentRules.',
    '- Evite conteudo sensivel (medico/financeiro/etc) a menos que permitido.',
    '- Seja criativo na direcao visual: evite repetir a mesma cena (mesa/caderno/caneta).',
    '- Pode usar pessoas, cenas urbanas, objetos simbolicos ou grafismos, se coerente com a marca.',
    '- Inclua complianceNotes e risksObservations como listas de strings.',
    '- postStructure deve indicar formato single_image.',
    '- contentPillar deve corresponder a um pilar de conteudo valido do contexto.',
    '- keyMessage e desiredAction devem ser claros e acionaveis.',
    '- textOverlay deve ter titulo curto e bullets (quando fizer sentido).',
    '- imageSuggestion deve ser detalhada (assunto, ambiente, luz, clima, composicao, elementos-chave, e o que evitar).',
    '- paletteStyle deve ser um texto curto. Se nao houver, use "N/A".',
    '',
    'Exemplo minimo de saida JSON:',
    '{',
    '  "theme": "Educacao financeira basica",',
    '  "objective": "Gerar salvamentos e comentarios",',
    '  "targetAudience": "Jovens profissionais iniciando carreira",',
    '  "hook": "O erro comum que custa caro todo mes",',
    '  "keyMessage": "Separar o salario em etapas simples evita gastos impulsivos.",',
    '  "contentPillar": "habitos e rotina",',
    '  "desiredAction": "Salvar e comentar o passo mais dificil",',
    '  "postStructure": "single_image com titulo, subtitulo e 3 bullets",',
    '  "textOverlay": {',
    '    "title": "3 passos quando o salario cai",',
    '    "subtitle": "Organize sem estresse",',
    '    "bullets": ["Separe o essencial", "Reserve o futuro", "Defina limites"]',
    '  },',
    '  "imageSuggestion": "Ilustracao minimalista com tres caixas numeradas (1,2,3) e icones simples. Fundo claro, luz suave, composicao centralizada, espaco negativo para leitura. Evitar fotos de luxo ou elementos de investimento.",',
    '  "paletteStyle": "tons neutros com destaque em verde",',
    '  "complianceNotes": ["Nao prometer resultados garantidos"],',
    '  "risksObservations": ["Evitar termos absolutos como sempre e nunca"]',
    '}',
    '',
    'Contexto da empresa (JSON):',
    contextJson,
  ].join('\n');
}
