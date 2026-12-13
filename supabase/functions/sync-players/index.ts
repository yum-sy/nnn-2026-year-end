import {timingSafeEqual} from 'node:crypto'
import {db,env,value} from '../_shared/db.ts'
import {syncBatch} from '../../../shared/sync.ts'
Deno.serve(async req=>{
 const fail=(code:number,message:string)=>Response.json({success:false,syncId:null,syncedAt:new Date().toISOString(),totalPlayers:0,insertedCount:0,updatedCount:0,unchangedCount:0,skippedCount:0,errors:[message]},{status:code})
 if(req.method!=='POST')return fail(405,'POST_REQUIRED')
 try{
  const digest=(s:string)=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
  const [given,expected]=await Promise.all([digest(req.headers.get('authorization')??''),digest('Bearer '+env('NNN_SYNC_SECRET'))])
  if(!timingSafeEqual(new Uint8Array(given),new Uint8Array(expected)))return fail(401,'UNAUTHORIZED')
  if(!await value(db.rpc('allow_request',{k:'sheet-sync',ceiling:12})))return fail(429,'RATE_LIMITED')
  const reader=req.body?.getReader(),decoder=new TextDecoder()
  if(!reader)return fail(400,'EMPTY')
  let bytes=0,body=''
  while(true){const part=await reader.read();if(part.done)break
   bytes+=part.value.length;if(bytes>512000){await reader.cancel();return fail(413,'PAYLOAD_TOO_LARGE')}
   body+=decoder.decode(part.value,{stream:true})
  }
  const input=syncBatch.safeParse(JSON.parse(body+decoder.decode()))
  if(!input.success)return fail(422,input.error.issues.map(i=>i.path.join('.')+' '+i.code).join(', '))
  const {data,error}=await db.rpc('sync_profiles',{batch:input.data})
  if(error)return fail(error.code==='23505'||error.message==='SYNC_ID_CONFLICT'?409:500,error.code==='23505'?'기존 선수와 이름 중복':error.message==='SYNC_ID_CONFLICT'?error.message:'SYNC_FAILED')
  return Response.json(data)
 }catch(e){return fail(e instanceof SyntaxError?400:500,e instanceof SyntaxError?'INVALID_JSON':'SYNC_FAILED')}
})
