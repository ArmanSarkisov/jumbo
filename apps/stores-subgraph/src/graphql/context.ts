import type { StoreRepository } from '../domain/repository.js'

export interface GraphqlContext {
  repository: StoreRepository
  /** Authoritative per-request evaluation timestamp (immutable; never mutated by field-level `at` arguments). */
  evaluationDate: Date
}
