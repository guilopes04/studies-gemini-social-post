# studies-gemini-social-post

CLI em Node.js + TypeScript para gerar ideia, copy e imagem (imagem unica) de um post de Instagram a partir de contexto de empresa usando Gemini.

## Requisitos

- Node.js 20+
- pnpm (preferencial) ou npm

## Setup rapido

1) Instale dependencias:

```
pnpm install
```

2) Crie o `.env` a partir do exemplo:

```
cp .env.example .env
```

3) Preencha `GEMINI_API_KEY` e ajuste os modelos se quiser.

## Scripts

- `pnpm dev`: roda o CLI em TS (tsx)
- `pnpm build`: compila para `dist/`
- `pnpm start`: roda o CLI compilado
- `pnpm lint`: eslint
- `pnpm format`: prettier
- `pnpm typecheck`: tsc sem emit

## Fluxo

1) Le o contexto de `data/company-context.mock.json`.
2) Gera uma ideia (JSON) e pede aprovacao no terminal.
3) Se aprovado, gera copy e imagem (ou fallback prompt-only).
4) Salva artefatos em `out/<timestamp>/`.

## Artefatos gerados

- `run.json`
- `company-context.used.json`
- `idea.approved.json` ou `idea.rejected.json`
- `copy.json`
- `image.png`/`image.jpg` (quando disponivel)
- `image.composed.png` (imagem com texto aplicado via sharp, quando disponivel)
- `image.overlay.json` (detalhes de texto e posicionamento)
- `image.fallback.json` (quando imagem indisponivel)
- `post.ready.json`
- `raw/idea.txt`, `raw/copy.txt`, `raw/image.txt`
- `prompt/idea.txt`, `prompt/copy.txt`, `prompt/image.txt`
- `parse-error.json` (apenas em falha de parse)
- `out/latest.json` (ponteiro para a ultima execucao)

## Contexto de empresa (mock)

Arquivo: `data/company-context.mock.json`

Campos principais:

- `company`: id, name, legalName, industry, description, mission, values, differentiators
- `brand`:
  - `voice`: tom/personalidade (tone, personality, brandPersona)
  - `doSay`, `dontSay`, `bannedTerms`
  - `styleGuide`: colors (hex), fonts, imagery
  - `emojiPolicy`, `hashtagStrategy`
- `audience`:
  - `personas`: 2-3 perfis com goals/painPoints/motivations
  - `pains`, `desires`, `objections`, `languageLevel`
- `productsServices`: lista com features, benefits, pricingHints, promos
- `locations`: city, state, serviceModes, hours, coverage
- `contentRules`:
  - `compliance`, `claims` (allowed/forbidden)
  - `disclaimers`, `topicsAllowed`, `topicsForbidden`
- `competitors`: 3 exemplos ficticios
- `assets`: logoDescription, imageStyleReferences, photoGuidelines
- `instagram`: objectives, postingFrequency, contentPillars, layoutPatterns, pastPosts
- `seasonal`: relevantDates, campaigns
- `dynamicPlaceholders`: campos dinamicos para uso futuro

## Estrutura de pastas

- `src/cli.ts`: entrypoint do CLI
- `src/services/gemini.service.ts`: chamadas Gemini + parse robusto
- `src/prompts/*`: prompts com contrato (JSON estrito + schema)
- `src/schemas/*`: schemas versionados (Zod)
- `src/utils/*`: hash + json-extract
- `src/versioning/*`: versoes e referencias
- `data/`: contexto mock
- `docs/ai/`: documentacao de contratos e reproducibilidade

## Observacoes

- Nao ha integracao com Instagram.
- Saida de imagem pode ser prompt-only se o modelo nao suportar imagem.
- Nunca logar `GEMINI_API_KEY`.
