import {readFileSync} from 'node:fs'
import {syncBatch} from '../shared/sync.ts'
const input=JSON.parse(readFileSync(process.argv[2],'utf8'))
// Legacy roster files require the operator to explicitly attest review.
if(Array.isArray(input)&&!process.argv.includes('--approved'))throw Error('기존 배열 형식은 검수 후 --approved를 지정하세요.')
const batch=syncBatch.parse(Array.isArray(input)?{schemaVersion:1,syncId:crypto.randomUUID(),syncedAt:new Date().toISOString(),skippedCount:0,players:input.map(p=>({...p,reviewStatus:'APPROVED'}))}:input)
if(process.argv.includes('--apply')){
 const url=new URL(process.env.SUPABASE_SYNC_URL!)
 if(url.protocol!=='https:'||!process.env.NNN_SYNC_SECRET)throw Error('동기화 URL 및 전용 키를 확인하세요.')
 const response=await fetch(url,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+process.env.NNN_SYNC_SECRET,'Content-Type':'application/json'},body:JSON.stringify(batch)})
 if(!response.ok)throw Error('동기화 실패 '+response.status+' '+(await response.text()))
 console.log(await response.json())
}else console.log('검수 완료 선수',batch.players.length)
