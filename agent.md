# agent.md

## Objetivo

Gerar ideias, copy e imagem (imagem unica) para posts de Instagram usando contexto de empresa e Gemini, com contratos JSON e artefatos reprodutiveis.

## Como rodar localmente

1) `pnpm install`
2) `cp .env.example .env`
3) Preencha `GEMINI_API_KEY`
4) `pnpm dev`

## Convencoes de codigo

- Node.js 20+ e ESM
- Tipagem forte com Zod + TypeScript
- Prompts retornam JSON estrito
- Sempre salvar `raw/` e `prompt/`
- Manter `image.composed.png` e `image.overlay.json` quando gerado
- Logs claros e objetivos

## Estrutura de pastas

- `src/cli.ts`: fluxo principal
- `src/services/`: integracao com Gemini
- `src/prompts/`: contratos de prompt
- `src/schemas/`: schemas versionados
- `src/utils/`: utilitarios (hash, json-extract)
- `src/versioning/`: versoes e referencias
- `data/`: contexto mock
- `out/`: artefatos gerados
- `docs/ai/`: documentacao de contratos e reproducibilidade

## Alterar contexto sem quebrar schemas

- Atualize `data/company-context.mock.json` mantendo JSON valido
- Se adicionar novos campos, atualize o README (secao de contexto)
- Evite remover campos usados pelos prompts
- Se mudar estrutura, revise prompts e schemas juntos

## Ajustar prompts e schemas

- Sempre atualizar prompt + schema na mesma alteracao
- Garanta que o prompt referencia o arquivo e nome do schema
- Mantenha exemplos minimos de JSON

## Debug

- `out/<timestamp>/raw/`: respostas brutas
- `out/<timestamp>/prompt/`: prompts finais
- `out/<timestamp>/run.json`: parametros, hashes e modelos
- `out/<timestamp>/image.composed.png`: imagem com texto aplicado
- `out/<timestamp>/image.overlay.json`: texto e posicionamento usados
- `out/latest.json`: ponteiro para a ultima execucao

## Checklist antes de commitar

- `pnpm lint`
- `pnpm format`
- `pnpm typecheck`
- `pnpm build`
- `pnpm dev`

## Regras do que NAO fazer

- Nao integrar com Instagram
- Nao logar segredos
- Nao remover persistencia de `raw.*.txt` e `prompt.*.txt`
- Nao adicionar dependencias desnecessarias
- Nao reduzir compatibilidade com Node 20+

## Como adicionar novos jobs

- Crie um novo schema versionado (ex: `carousel.v1`)
- Adicione um prompt dedicado em `src/prompts/`
- Atualize o fluxo em `src/cli.ts` e `post.ready.json`
- Salve novos artefatos em `out/<timestamp>/`

## Runbook rapido

- `GEMINI_API_KEY` faltando: confirme `.env` e reinicie
- Parse quebrando: verifique `raw.*.txt` e `parse-error.json`
- Modelo de imagem indisponivel: verifique `image.fallback.json` e ajuste `GEMINI_IMAGE_MODEL`
