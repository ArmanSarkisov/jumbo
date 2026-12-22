import type { StoreRepository } from '../domain/repository.js'

export interface GraphqlContext {
  repository: StoreRepository
  evaluationDate: Date
}
