import {z} from 'zod'
import {MAX_GENERATIONS,groups,frames,normalizeName} from './constants.ts'
const text=z.string().trim().min(1).max(1000)
const number=z.number().int().min(1).max(99)
type Stats = {[G in keyof typeof groups]:Record<(typeof groups)[G][number],number>}
export const stats=z.strictObject(Object.fromEntries(Object.entries(groups).map(([group,keys])=>[group,z.strictObject(Object.fromEntries(keys.map(k=>[k,number]))) ]))) as unknown as z.ZodType<Stats>
const skill=z.strictObject({id:text,type:z.enum(['BASKETBALL','HUMOR']),name:text,iconId:text,effectLabel:text,effectValue:z.number().nullable(),description:text})
const direction=z.strictObject({pose:text,expression:text,cameraAngle:text,lighting:text,styleNotes:text,uniformPreference:z.enum(['AUTO','BLACK','WHITE'])})
const grade=z.enum(["B-","B","B+","A-","A","A+","S-","S","S+"])
const frontGrades=z.strictObject({SHO:grade,FIN:grade,PLY:grade,DEF:grade,REB:grade,PHY:grade})
const identity={frontGrades:frontGrades.optional(),playerNumber:z.number().int().min(1).max(21),name:text,englishName:text.nullable(),jerseyNumber:text.nullable(),positions:z.array(z.enum(['PG','SG','SF','PF','C'])).min(1).max(2).refine(a=>new Set(a).size===a.length),nickname:text,overall:z.literal(99),rarity:z.literal('LEGENDARY'),visualEffect:z.enum(['FIRE','LIGHTNING','ICE','SHIELD','TITAN','VISION','AURA','COSMIC']),scoreScale:z.literal("EVENT_80").optional(),scoutingNote:text.optional(),comparisonPlayer:text.max(80).nullable().optional(),signatureSkills:z.array(skill).min(1).max(2).refine(a=>a.some(s=>s.type==="BASKETBALL")&&new Set(a.map(s=>s.type)).size===a.length),biography:text}
export const profile=z.strictObject({...identity,id:z.uuid(),normalizedName:text,baseStats:stats,portraitDirection:direction,enabled:z.boolean()}).refine(p=>normalizeName(p.name)===p.normalizedName)
export const roster=z.array(profile).min(1).max(21).refine(a=>['id','normalizedName','playerNumber'].every(k=>new Set(a.map(p=>p[k as keyof typeof p])).size===a.length))
export const mode=z.enum(['AI','ORIGINAL'])
const imageModeList=z.array(mode).max(2).optional()
export const card=z.strictObject({...identity,overall:z.number().int().min(91).max(99),id:z.uuid(),playerId:z.uuid(),generationNumber:z.number().int().min(1).max(MAX_GENERATIONS),createdAt:z.iso.datetime(),condition:z.enum(['PRIME','ALL_STAR','VETERAN']),frameId:z.enum(Object.values(frames).flat()),detailedStats:stats,summaryStats:z.strictObject({SHO:number,FIN:number,PLY:number,DEF:number,REB:number,PHY:number}),portraitUrl:z.url(),cardSerial:z.string().regex(/^NNN26-(0[1-9]|1[0-9]|2[01])-0[1-5]$/),imageMode:mode})
export const verifyRequest=z.strictObject({name:text})
export const visibilityRequest=z.strictObject({visible:z.boolean()})
export const createFields=z.strictObject({idempotencyKey:z.uuid(),imageConsent:z.literal('true'),replacementConfirmed:z.enum(['true','false']),imageMode:mode})
// Optional while clients, mock fixtures and hosted APIs roll out independently.
const state={allowedImageModes:imageModeList,currentCard:card.nullable(),generationCount:z.number().int(),remainingGenerations:z.number().int(),collectionVisibility:z.boolean(),activeJobId:z.uuid().nullable()}
export const playerState=z.object(state)
export const verified=z.object({...state,playerId:z.uuid(),displayName:text,sessionToken:text})
export const job=z.object({jobId:z.uuid(),status:z.enum(['QUEUED','PROCESSING','SUCCEEDED','FAILED']),stage:text})
export const error=z.object({errorCode:text,message:text,retryable:z.boolean(),retryAfter:z.number().optional(),allowedImageModes:imageModeList})
export const status=job.extend({card:card.nullable(),generationCount:z.number(),remainingGenerations:z.number(),error:error.nullable()})
export const collection=z.object({totalSlots:z.literal(21),revealedCount:z.number(),collectionComplete:z.boolean(),slots:z.array(z.object({playerNumber:z.number(),card:card.nullable()})).length(21)})
export const visibility=z.object({success:z.literal(true),collectionVisibility:z.boolean()})
