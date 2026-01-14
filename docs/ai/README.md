# AI Contracts

## Filosofia

Prompts sao contratos. Cada prompt referencia um schema Zod, exige JSON estrito e inclui exemplo minimo. Isso reduz ambiguidade e facilita validacao automatica.

## Parse robusto

O util `src/utils/json-extract.ts` tenta:

1) JSON.parse direto
2) Se falhar, extrai o primeiro JSON valido do texto
3) Valida com Zod
4) Em erro, salva `raw/` e `parse-error.json`

## Versionamento

- Schemas versionados em `src/schemas/*.v1.ts`
- Referencias centralizadas em `src/versioning/index.ts`
- `post.ready.json` inclui `schemaVersion` por parte

## Reprodutibilidade e determinismo

- Temperatures controladas via `.env`
- Prompts finais salvos em `prompt/`
- Respostas brutas salvas em `raw/`
- Hashes sha256 em `run.json`
- Para variar criacao, ajuste `TEMPERATURE_*` e modelo
