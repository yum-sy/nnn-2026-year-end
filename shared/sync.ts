import {z} from 'zod'
import {profile} from './schemas.ts'
const approved=profile.safeExtend({reviewStatus:z.literal('APPROVED')})
export const syncBatch=z.strictObject({
 schemaVersion:z.literal(1),syncId:z.uuid(),syncedAt:z.iso.datetime(),
 skippedCount:z.number().int().min(0).max(21),players:z.array(approved).max(21)
}).superRefine((b,ctx)=>{
 if(b.players.length+b.skippedCount>21)ctx.addIssue({code:'custom',message:'선수 수가 21명을 초과합니다.'})
 for(const key of ['playerNumber','normalizedName'] as const){
  if(new Set(b.players.map(p=>p[key])).size!==b.players.length)ctx.addIssue({code:'custom',message:key+' 중복'})
 }
})
