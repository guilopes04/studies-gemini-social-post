export const SCHEMA_VERSIONS = {
  idea: 'idea.v1',
  copy: 'copy.v1',
  post: 'post.v1',
  image: 'image.v1',
} as const;

export const SCHEMA_REFS = {
  idea: {
    file: 'src/schemas/idea.v1.ts',
    name: 'IdeaV1Schema',
    version: SCHEMA_VERSIONS.idea,
  },
  copy: {
    file: 'src/schemas/copy.v1.ts',
    name: 'CopyV1Schema',
    version: SCHEMA_VERSIONS.copy,
  },
  imagePrompt: {
    file: 'src/schemas/image.v1.ts',
    name: 'ImagePromptV1Schema',
    version: SCHEMA_VERSIONS.image,
  },
  imageOutput: {
    file: 'src/schemas/image.v1.ts',
    name: 'ImageOutputV1Schema',
    version: SCHEMA_VERSIONS.image,
  },
  post: {
    file: 'src/schemas/post.v1.ts',
    name: 'PostV1Schema',
    version: SCHEMA_VERSIONS.post,
  },
} as const;
