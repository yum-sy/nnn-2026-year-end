import type {z} from 'zod'
import type * as s from './schemas.ts'
export type PlayerProfile=z.infer<typeof s.profile>
export type GeneratedCard=z.infer<typeof s.card>
export type DetailedStats=PlayerProfile['baseStats']
export type Position=PlayerProfile['positions'][number]
export type VerifyResponse=z.infer<typeof s.verified>
export type StatusResponse=z.infer<typeof s.status>
export type CollectionResponse=z.infer<typeof s.collection>
