import {
  GetStoreByIdDocument,
  GetStoreFilterFacetsDocument,
  GetStoreMapPinsDocument,
  GetStoreOpeningIndexDocument,
  GetStoreSuggestionsDocument,
  GetStoresDocument,
} from '../../app/graphql/generated/graphql'

export const MAX_BFF_VARIABLES_BYTES = 4_096

interface AllowedOperationSpec {
  operationName: string
  allowedVariables: ReadonlySet<string>
}

const ALLOWED_OPERATIONS = new Map<string, AllowedOperationSpec>([
  [
    GetStoresDocument.toString(),
    {
      operationName: 'GetStores',
      allowedVariables: new Set(['filter', 'page', 'pageSize', 'at']),
    },
  ],
  [
    GetStoreFilterFacetsDocument.toString(),
    {
      operationName: 'GetStoreFilterFacets',
      allowedVariables: new Set(['at']),
    },
  ],
  [
    GetStoreByIdDocument.toString(),
    {
      operationName: 'GetStoreById',
      allowedVariables: new Set(['storeId', 'at']),
    },
  ],
  [
    GetStoreSuggestionsDocument.toString(),
    {
      operationName: 'GetStoreSuggestions',
      allowedVariables: new Set(['query', 'limit']),
    },
  ],
  [
    GetStoreMapPinsDocument.toString(),
    {
      operationName: 'GetStoreMapPins',
      allowedVariables: new Set(['filter', 'at']),
    },
  ],
  [
    GetStoreOpeningIndexDocument.toString(),
    {
      operationName: 'GetStoreOpeningIndex',
      allowedVariables: new Set([]),
    },
  ],
])

export interface ValidatedGraphqlBffRequest {
  query: string
  variables: Record<string, unknown>
  operationName: string
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/**
 * Validates incoming browser BFF payloads against the exact compiled GraphQL allowlist,
 * verifying operation name parity, plain-object variables, allowed variable keys, and size bounds.
 */
export function validateGraphqlBffPayload(
  body: unknown,
): { ok: true; value: ValidatedGraphqlBffRequest } | { ok: false; statusCode: number; message: string } {
  if (!isPlainObject(body)) {
    return { ok: false, statusCode: 400, message: 'Invalid GraphQL request body' }
  }

  if (typeof body.query !== 'string') {
    return { ok: false, statusCode: 400, message: 'Unsupported GraphQL operation' }
  }

  const spec = ALLOWED_OPERATIONS.get(body.query)
  if (!spec) {
    return { ok: false, statusCode: 400, message: 'Unsupported GraphQL operation' }
  }

  if (body.operationName !== undefined && body.operationName !== null) {
    if (typeof body.operationName !== 'string' || body.operationName !== spec.operationName) {
      return { ok: false, statusCode: 400, message: 'Invalid GraphQL operationName' }
    }
  }

  let variables: Record<string, unknown> = {}
  if (body.variables !== undefined && body.variables !== null) {
    if (!isPlainObject(body.variables)) {
      return { ok: false, statusCode: 400, message: 'GraphQL variables must be a JSON object' }
    }

    for (const key of Object.keys(body.variables)) {
      if (!spec.allowedVariables.has(key)) {
        return {
          ok: false,
          statusCode: 400,
          message: `Unexpected GraphQL variable "${key}"`,
        }
      }
    }

    const serialized = JSON.stringify(body.variables)
    if (Buffer.byteLength(serialized, 'utf8') > MAX_BFF_VARIABLES_BYTES) {
      return {
        ok: false,
        statusCode: 413,
        message: 'GraphQL variables exceed maximum allowed size',
      }
    }

    variables = body.variables
  }

  return {
    ok: true,
    value: {
      query: body.query,
      variables,
      operationName: spec.operationName,
    },
  }
}
