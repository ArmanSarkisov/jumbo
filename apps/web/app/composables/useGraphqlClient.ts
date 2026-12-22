import type { TypedDocumentString } from '~/graphql/generated/graphql'

interface GraphqlResponse<TData> {
  data?: TData
  errors?: Array<{ message: string }>
}

export interface GraphqlExecuteOptions {
  signal?: AbortSignal
}

export class GraphqlRequestError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GraphqlRequestError'
  }
}

export function useGraphqlClient() {
  const endpoint = import.meta.server
    ? useRuntimeConfig().graphqlEndpoint
    : '/api/graphql'

  async function execute<TResult, TVariables>(
    document: TypedDocumentString<TResult, TVariables>,
    variables?: TVariables,
    options?: GraphqlExecuteOptions,
  ): Promise<TResult> {
    const response = await $fetch<GraphqlResponse<TResult>>(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: {
        query: document.toString(),
        variables: variables ?? {},
      },
      signal: options?.signal,
    })

    if (response.errors && response.errors.length > 0) {
      throw new GraphqlRequestError(
        response.errors.map((err) => err.message).join('; '),
      )
    }

    if (!response.data) {
      throw new GraphqlRequestError('Empty GraphQL response received')
    }

    return response.data
  }

  return { execute }
}
