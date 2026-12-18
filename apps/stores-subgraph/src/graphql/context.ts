import type { StoreRepository } from '../domain/repository.js'

export interface GraphqlContext {
  repository: StoreRepository
  /** Per-request evaluation timestamp override (propagated from query `at` argument) */
  evaluationDate: Date
}
