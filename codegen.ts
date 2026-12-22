import type { CodegenConfig } from '@graphql-codegen/cli'

const config: CodegenConfig = {
  schema: 'apps/stores-subgraph/src/graphql/schema.graphql',
  generates: {
    'apps/stores-subgraph/src/graphql/generated/resolvers-types.ts': {
      plugins: ['typescript', 'typescript-resolvers'],
      config: {
        federation: true,
        useIndexSignature: true,
        useTypeImports: true,
        strictScalars: true,
        enumsAsTypes: true,
        contextType: '../context.js#GraphqlContext',
        scalars: {
          _Any: 'unknown',
          _FieldSet: 'string',
        },
      },
    },
    'apps/web/app/graphql/generated/': {
      documents: 'apps/web/app/graphql/**/*.graphql',
      preset: 'client',
      presetConfig: {
        gqlTagName: 'graphql',
        fragmentMasking: false,
      },
      config: {
        useTypeImports: true,
        documentMode: 'string',
        enumsAsTypes: true,
        strictScalars: true,
      },
    },
  },
}

export default config
