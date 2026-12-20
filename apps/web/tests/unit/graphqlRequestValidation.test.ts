import { describe, expect, it } from 'vitest'
import {
  GetStoreByIdDocument,
  GetStoreOpeningIndexDocument,
  GetStoresDocument,
} from '../../app/graphql/generated/graphql'
import {
  MAX_BFF_VARIABLES_BYTES,
  validateGraphqlBffPayload,
} from '../../server/utils/graphqlRequestValidation'

describe('validateGraphqlBffPayload', () => {
  it('accepts allowlisted compiled operations with valid variables and optional matching operationName', () => {
    const withoutOpName = validateGraphqlBffPayload({
      query: GetStoresDocument.toString(),
      variables: { filter: { query: 'eindhoven' }, page: 1, pageSize: 12 },
    })
    expect(withoutOpName).toEqual({
      ok: true,
      value: {
        query: GetStoresDocument.toString(),
        variables: { filter: { query: 'eindhoven' }, page: 1, pageSize: 12 },
        operationName: 'GetStores',
      },
    })

    const withMatchingOpName = validateGraphqlBffPayload({
      query: GetStoreByIdDocument.toString(),
      variables: { storeId: '3126' },
      operationName: 'GetStoreById',
    })
    expect(withMatchingOpName.ok).toBe(true)

    const noVariables = validateGraphqlBffPayload({
      query: GetStoreOpeningIndexDocument.toString(),
    })
    expect(noVariables).toEqual({
      ok: true,
      value: {
        query: GetStoreOpeningIndexDocument.toString(),
        variables: {},
        operationName: 'GetStoreOpeningIndex',
      },
    })
  })

  it('rejects non-allowlisted queries, non-object bodies, and mismatched or non-string operationName', () => {
    expect(validateGraphqlBffPayload(null)).toMatchObject({ ok: false, statusCode: 400 })
    expect(validateGraphqlBffPayload([])).toMatchObject({ ok: false, statusCode: 400 })
    expect(
      validateGraphqlBffPayload({ query: '{ __schema { queryType { name } } }' }),
    ).toMatchObject({ ok: false, statusCode: 400 })

    expect(
      validateGraphqlBffPayload({
        query: GetStoresDocument.toString(),
        operationName: 'WrongName',
      }),
    ).toMatchObject({ ok: false, statusCode: 400 })

    expect(
      validateGraphqlBffPayload({
        query: GetStoresDocument.toString(),
        operationName: 123,
      }),
    ).toMatchObject({ ok: false, statusCode: 400 })
  })

  it('rejects non-object variables, unexpected variable keys, and oversized variables payloads', () => {
    expect(
      validateGraphqlBffPayload({
        query: GetStoresDocument.toString(),
        variables: ['not', 'an', 'object'],
      }),
    ).toMatchObject({ ok: false, statusCode: 400 })

    expect(
      validateGraphqlBffPayload({
        query: GetStoreOpeningIndexDocument.toString(),
        variables: { representations: [{ __typename: 'Store', storeId: '3126' }] },
      }),
    ).toMatchObject({ ok: false, statusCode: 400 })

    expect(
      validateGraphqlBffPayload({
        query: GetStoresDocument.toString(),
        variables: { filter: { query: 'x'.repeat(MAX_BFF_VARIABLES_BYTES + 100) } },
      }),
    ).toMatchObject({ ok: false, statusCode: 413 })
  })
})
