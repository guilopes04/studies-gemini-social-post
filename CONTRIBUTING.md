# CONTRIBUTING

## Branching e commits

- Crie branches curtas e descritivas: `feat/...`, `fix/...`, `chore/...`
- Commits pequenos e focados
- Mensagens objetivas (ex: "feat: add image fallback metadata")

## Rodar validacoes

- `pnpm lint`
- `pnpm format`
- `pnpm typecheck`
- `pnpm build`
- `pnpm dev`

## Alterar prompts sem quebrar contrato

- Sempre atualizar o schema Zod correspondente
- Mantenha JSON estrito e exemplos minimos
- Verifique `raw.*.txt` quando houver falha de parse

## Adicionar schemas e versionamento

- Crie arquivo versionado em `src/schemas/` (ex: `foo.v1.ts`)
- Atualize `src/versioning/index.ts`
- Atualize prompts para referenciar arquivo e nome do schema
- Atualize `post.ready.json` quando necessario
