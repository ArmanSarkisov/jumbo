import {
  Kind,
  type FragmentDefinitionNode,
  type OperationDefinitionNode,
  type SelectionSetNode,
  type ValidationRule,
} from 'graphql'
import { createGraphQLError, type Plugin } from 'graphql-yoga'
import { SERVER_LIMITS } from '../config.js'
import type { GraphqlContext } from './context.js'

export interface SubgraphSecurityOptions {
  disableIntrospection: boolean
  disableFieldSuggestions: boolean
  maxBodyBytes?: number
  maxQueryDepth?: number
  maxAliases?: number
  maxRootFields?: number
  maxEntityRepresentations?: number
}

const SUGGESTION_SUFFIX_PATTERN = /\s+Did you mean [^\n?]+\?$/

/**
 * Strips GraphQL's `Did you mean "..."?` field-name suggestion suffix from validation messages
 * while preserving the primary diagnostic message.
 */
export function stripFieldSuggestions(message: string): string {
  return message.replace(SUGGESTION_SUFFIX_PATTERN, '')
}

/**
 * AST-level introspection block (`__schema` and `__type`) that remains immune to
 * CJS/ESM dual-package `graphql` realm checks while preserving `__typename` and
 * Apollo Federation `_service { sdl }`.
 */
const noIntrospectionFieldsRule: ValidationRule = (context) => ({
  Field(node) {
    if (node.name.value === '__schema' || node.name.value === '__type') {
      context.reportError(
        createGraphQLError(
          `GraphQL introspection is not allowed, but the query contained "${node.name.value}".`,
          { nodes: node, extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } },
        ),
      )
    }
  },
})

/**
 * GraphQL validation rule enforcing max selection depth, alias count, root field count,
 * and inline `_entities(representations: [...])` literal list size.
 */
export function createQueryLimitsRule(limits: {
  maxQueryDepth: number
  maxAliases: number
  maxRootFields: number
  maxEntityRepresentations: number
}): ValidationRule {
  return (context) => {
    const fragments = new Map<string, FragmentDefinitionNode>()
    for (const def of context.getDocument().definitions) {
      if (def.kind === Kind.FRAGMENT_DEFINITION) {
        fragments.set(def.name.value, def)
      }
    }

    return {
      OperationDefinition(operation: OperationDefinitionNode) {
        let aliasCount = 0
        let rootFieldCount = 0
        let depthExceeded = false
        let aliasExceeded = false
        let rootFieldsExceeded = false

        function visitSelectionSet(
          selectionSet: SelectionSetNode,
          depth: number,
          isRootLevel: boolean,
          visitedFragments: Set<string>,
        ) {
          for (const selection of selectionSet.selections) {
            if (selection.kind === Kind.FIELD) {
              if (isRootLevel) {
                rootFieldCount += 1
                if (rootFieldCount > limits.maxRootFields && !rootFieldsExceeded) {
                  rootFieldsExceeded = true
                  context.reportError(
                    createGraphQLError(
                      `Query exceeds maximum allowed root fields (${limits.maxRootFields}).`,
                      { nodes: selection, extensions: { code: 'BAD_USER_INPUT' } },
                    ),
                  )
                }

                // Cap inline literal list size for Federation `_entities(representations: [...])`
                if (selection.name.value === '_entities' && selection.arguments) {
                  const repsArg = selection.arguments.find(
                    (arg) => arg.name.value === 'representations',
                  )
                  if (
                    repsArg?.value.kind === Kind.LIST &&
                    repsArg.value.values.length > limits.maxEntityRepresentations
                  ) {
                    context.reportError(
                      createGraphQLError(
                        `_entities representations exceeds maximum allowed count (${limits.maxEntityRepresentations}).`,
                        { nodes: repsArg, extensions: { code: 'BAD_USER_INPUT' } },
                      ),
                    )
                  }
                }
              }

              if (selection.alias) {
                aliasCount += 1
                if (aliasCount > limits.maxAliases && !aliasExceeded) {
                  aliasExceeded = true
                  context.reportError(
                    createGraphQLError(
                      `Query exceeds maximum allowed aliases (${limits.maxAliases}).`,
                      { nodes: selection, extensions: { code: 'BAD_USER_INPUT' } },
                    ),
                  )
                }
              }

              if (depth > limits.maxQueryDepth && !depthExceeded) {
                depthExceeded = true
                context.reportError(
                  createGraphQLError(
                    `Query exceeds maximum allowed depth (${limits.maxQueryDepth}).`,
                    { nodes: selection, extensions: { code: 'BAD_USER_INPUT' } },
                  ),
                )
              }

              if (selection.selectionSet && depth <= limits.maxQueryDepth) {
                visitSelectionSet(selection.selectionSet, depth + 1, false, visitedFragments)
              }
            } else if (selection.kind === Kind.INLINE_FRAGMENT) {
              visitSelectionSet(selection.selectionSet, depth, isRootLevel, visitedFragments)
            } else if (selection.kind === Kind.FRAGMENT_SPREAD) {
              const fragName = selection.name.value
              if (visitedFragments.has(fragName)) continue
              const fragment = fragments.get(fragName)
              if (!fragment) continue
              const nextVisited = new Set(visitedFragments)
              nextVisited.add(fragName)
              visitSelectionSet(fragment.selectionSet, depth, isRootLevel, nextVisited)
            }
          }
        }

        visitSelectionSet(operation.selectionSet, 1, true, new Set())
      },
    }
  }
}

async function readBoundedText(request: Request, maxBodyBytes: number): Promise<string> {
  const contentLengthHeader = request.headers.get('content-length')
  if (contentLengthHeader !== null) {
    const declaredLength = Number(contentLengthHeader)
    if (Number.isFinite(declaredLength) && declaredLength > maxBodyBytes) {
      throw createGraphQLError(
        `Request body exceeds maximum allowed size (${maxBodyBytes} bytes).`,
        { extensions: { code: 'PAYLOAD_TOO_LARGE', http: { status: 413 } } },
      )
    }
  }

  if (!request.body) {
    return ''
  }

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let totalBytes = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      totalBytes += value.byteLength
      if (totalBytes > maxBodyBytes) {
        await reader.cancel()
        throw createGraphQLError(
          `Request body exceeds maximum allowed size (${maxBodyBytes} bytes).`,
          { extensions: { code: 'PAYLOAD_TOO_LARGE', http: { status: 413 } } },
        )
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }

  const merged = new Uint8Array(totalBytes)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder().decode(merged)
}

/**
 * GraphQL Yoga security plugin enforcing body byte caps, query depth/alias/root-field limits,
 * `_entities` batch caps, optional production introspection disabling, and field suggestion stripping.
 */
export function createSubgraphSecurityPlugin(
  options: SubgraphSecurityOptions,
): Plugin<Record<string, never>, object, GraphqlContext> {
  const maxBodyBytes = options.maxBodyBytes ?? SERVER_LIMITS.maxBodyBytes
  const maxEntityRepresentations =
    options.maxEntityRepresentations ?? SERVER_LIMITS.maxEntityRepresentations
  const queryLimitsRule = createQueryLimitsRule({
    maxQueryDepth: options.maxQueryDepth ?? SERVER_LIMITS.maxQueryDepth,
    maxAliases: options.maxAliases ?? SERVER_LIMITS.maxAliases,
    maxRootFields: options.maxRootFields ?? SERVER_LIMITS.maxRootFields,
    maxEntityRepresentations,
  })

  return {
    onRequestParse({ request, setRequestParser }) {
      if (request.method !== 'POST') {
        return
      }
      const contentType = request.headers.get('content-type')?.toLowerCase() ?? ''
      if (!contentType.includes('application/json') && !contentType.includes('application/graphql')) {
        return
      }

      setRequestParser(async (req) => {
        const rawText = await readBoundedText(req, maxBodyBytes)
        if (contentType.includes('application/graphql')) {
          return { query: rawText }
        }
        if (!rawText.trim()) {
          return {}
        }
        try {
          return JSON.parse(rawText)
        } catch {
          throw createGraphQLError('POST body sent invalid JSON.', {
            extensions: { code: 'BAD_REQUEST', http: { status: 400 } },
          })
        }
      })
    },

    onParams({ params }) {
      const representations = params.variables?.representations
      if (
        Array.isArray(representations) &&
        representations.length > maxEntityRepresentations
      ) {
        throw createGraphQLError(
          `_entities representations exceeds maximum allowed count (${maxEntityRepresentations}).`,
          { extensions: { code: 'BAD_USER_INPUT', http: { status: 400 } } },
        )
      }
    },

    onValidate({ addValidationRule }) {
      addValidationRule(queryLimitsRule)
      if (options.disableIntrospection) {
        addValidationRule(noIntrospectionFieldsRule)
      }

      if (!options.disableFieldSuggestions) {
        return
      }

      return ({ valid, result, setResult }) => {
        if (valid || result.length === 0) {
          return
        }
        const sanitized = result.map((error) => {
          if (error && typeof error.message === 'string') {
            const cleanedMessage = stripFieldSuggestions(error.message)
            if (cleanedMessage !== error.message) {
              return createGraphQLError(cleanedMessage, {
                nodes: error.nodes,
                source: error.source,
                positions: error.positions,
                path: error.path,
                extensions: error.extensions,
              })
            }
          }
          return error
        })
        setResult(sanitized)
      }
    },
  }
}
