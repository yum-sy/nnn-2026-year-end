import {eventClosed} from '../_shared/event.ts'
import {z} from 'zod'
import {db,env,value,publicCard} from '../_shared/db.ts'
import {issue,subject} from '../_shared/session.ts'
import {sanitize} from './photo.ts'
import {createFields,verifyRequest,visibilityRequest} from '../../../shared/schemas.ts'
import {MAX_GENERATIONS,normalizeName} from '../../../shared/constants.ts'
import {draw} from '../../../shared/draw.ts'
const codes:Record<string,number>={EVENT_CLOSED:410,INVALID_REQUEST:400,PLAYER_NOT_FOUND:404,PLAYER_DISABLED:403,INVALID_IMAGE:400,IMAGE_TOO_LARGE:413,CONSENT_REQUIRED:400,SESSION_EXPIRED:401,GENERATION_LIMIT_REACHED:409,GENERATION_IN_PROGRESS:409,REPLACEMENT_CONFIRMATION_REQUIRED:409,RATE_LIMITED:429,SERVICE_PAUSED:503,IMAGE_GENERATION_FAILED:502,STORAGE_FAILED:503,INTERNAL_ERROR:500,NOT_FOUND:404}
const problem=(code:string)=>({errorCode:code,message:code,retryable:['RATE_LIMITED','STORAGE_FAILED','INTERNAL_ERROR'].includes(code)})
const stage:Record<string,string>={QUEUED:'WAITING',PROCESSING:'GENERATING_IMAGE',SUCCEEDED:'FINALIZED',FAILED:'FAILED'}
const job=(j:{id:string,status:string})=>({jobId:j.id,status:j.status,stage:stage[j.status]})
async function imageModes():Promise<Array<'AI'|'ORIGINAL'>>{
 const settings=await value(db.from('event_settings').select('enabled,calls,call_limit').eq('id',1).single())
 if(!settings)throw Error('INTERNAL_ERROR')
 if(!settings.enabled)return []
 if(settings.calls>=settings.call_limit)return ['ORIGINAL']
 return ['AI','ORIGINAL']
}
async function limit(key:string,max:number){
 if(!await value(db.rpc('allow_request',{k:key,ceiling:max})))throw Error('RATE_LIMITED')
}
async function body(req:Request,max:number){
 const chunks:Uint8Array<ArrayBuffer>[]=[]
 let size=0
 const reader=req.body?.getReader()
 if(!reader)throw Error('INVALID_REQUEST')
 while(true){
  const part=await reader.read()
  if(part.done)break
  size+=part.value.length
  if(size>max){await reader.cancel();throw Error('IMAGE_TOO_LARGE')}
  chunks.push(new Uint8Array(part.value))
 }
 return new Response(new Blob(chunks),{headers:{'Content-Type':req.headers.get('content-type')??''}})
}
Deno.serve(async req=>{
 const origin=req.headers.get('origin')
 const headers=new Headers({'Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'GET,POST,OPTIONS'})
 const send=(data:unknown,status=200)=>Response.json(data,{status,headers})
 try{
  if(origin){if(!env('ALLOWED_ORIGINS').split(',').includes(origin))return send(problem('FORBIDDEN'),403);headers.set('Access-Control-Allow-Origin',origin)}
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
  if(eventClosed())return send(problem('EVENT_CLOSED'),410)
  const url=new URL(req.url),route=req.method+' '+url.pathname.replace(/^.*?\/api(?=\/)/,'')
  if(route==='GET /collection'){
   await limit('collection',300)
   const rows=await value(db.from('players').select('number,card').eq('visible',true).eq('profile->>enabled','true').not('card','is',null))
   const slots=await Promise.all(Array.from({length:21},async(_,i)=>({playerNumber:i+1,card:await publicCard(rows?.find(p=>p.number===i+1)?.card??null)})))
   const revealedCount=slots.filter(s=>s.card).length
   return send({totalSlots:21,slots,revealedCount,collectionComplete:revealedCount===21})
  }
  const verify=route==='POST /player/verify'
  const playerId=verify?null:await subject(req.headers.get('Authorization'),env('SESSION_SECRET'))
  if(route==='GET /generation/status'){
   const id=z.uuid().safeParse(url.searchParams.get('jobId'))
   if(!id.success)throw Error('INVALID_REQUEST')
   // The job and current card must come from the same committed database snapshot.
   const j=await value(db.from('generation_jobs').select('id,status,error,owner:players!inner(count,card,profile->>enabled)').eq('id',id.data).eq('player',playerId).maybeSingle())
   if(!j)throw Error('NOT_FOUND')
   const owner=Array.isArray(j.owner)?j.owner[0]:j.owner
   if(owner.enabled!=='true')throw Error('PLAYER_DISABLED')
   return send({...job(j),generationCount:owner.count,remainingGenerations:MAX_GENERATIONS-owner.count,card:j.status==='SUCCEEDED'&&owner.card?.id===j.id?await publicCard(owner.card):null,error:j.error?problem(j.error):null})
  }
  let query=db.from('players').select('*,generation_jobs(id)').in('generation_jobs.status',['QUEUED','PROCESSING'])
  if(verify){
   await limit('verify',90)
   const parsed=verifyRequest.safeParse(await (await body(req,4096)).json())
   if(!parsed.success)throw Error('INVALID_REQUEST')
   query=query.eq('name_key',normalizeName(parsed.data.name))
  }else query=query.eq('id',playerId)
  const p=await value(query.maybeSingle())
  if(!p)throw Error('PLAYER_NOT_FOUND')
  if(!p.profile.enabled)throw Error('PLAYER_DISABLED')
  const counts={generationCount:p.count,remainingGenerations:MAX_GENERATIONS-p.count}
  if(verify||route==='GET /player/card'){
   const [allowedImageModes,currentCard]=await Promise.all([imageModes(),publicCard(p.card)])
   return send({...counts,allowedImageModes,currentCard,collectionVisibility:p.visible,activeJobId:p.generation_jobs[0]?.id??null,...(verify?{playerId:p.id,displayName:p.profile.name,sessionToken:await issue(p.id,env('SESSION_SECRET'))}:{})})
  }
  if(route==='POST /player/visibility'){
   const parsed=visibilityRequest.safeParse(await (await body(req,4096)).json())
   if(!parsed.success)throw Error('INVALID_REQUEST')
   await value(db.from('players').update({visible:parsed.data.visible}).eq('id',p.id))
   return send({success:true,collectionVisibility:parsed.data.visible})
  }
  if(route!=='POST /generation/create')throw Error('NOT_FOUND')
  await limit('create:'+p.id,12)
  const form=await (await body(req,10*1024*1024+16384)).formData()
  if(form.get('imageConsent')!=='true')throw Error('CONSENT_REQUIRED')
  const {photo,...fields}=Object.fromEntries(form)
  const parsed=createFields.safeParse(fields)
  if(!parsed.success)throw Error('INVALID_REQUEST')
  const f=parsed.data
  const existing=await value(db.from('generation_jobs').select('id,status').eq('player',p.id).eq('request_key',f.idempotencyKey).maybeSingle())
  if(existing)return send(job(existing),202)
  const allowedImageModes=await imageModes()
  if(!allowedImageModes.length)throw Error('SERVICE_PAUSED')
  if(!allowedImageModes.includes(f.imageMode)){
   return send({...problem('RATE_LIMITED'),retryable:false,allowedImageModes},429)
  }
  const id=crypto.randomUUID(),src=p.id+'/'+id+'.jpg'
  const bytes=await sanitize(photo,async()=>{
   const codec=await value(db.storage.from('runtime-assets').download('magick-0.0.47.wasm.gz'))
   if(!codec)throw Error('INTERNAL_ERROR')
   return new Uint8Array(await codec.arrayBuffer())
  })
  const upload=await db.storage.from('originals').upload(src,bytes,{contentType:'image/jpeg'})
  if(upload.error)throw Error('STORAGE_FAILED')
  const {data:j,error}=await db.rpc('reserve',{pid:p.id,rkey:f.idempotencyKey,jid:id,src,draft:draw(p.profile,id,f.imageMode),confirmed:f.replacementConfirmed==='true'})
  // Only discard a private upload after a definite rollback or a confirmed replay.
  // The scheduled orphan sweep handles indeterminate transport failures.
  if(error?.code==='P0001' || (!error && j.id!==id)){
   await db.from('cleanup').upsert({bucket:'originals',path:src})
  }
  if(error)throw Error(error.message)
  return send(job(j),202)
 }catch(e){
  const msg=e instanceof Error?e.message:''
  const code=Object.hasOwn(codes,msg)?msg:e instanceof SyntaxError||e instanceof TypeError?'INVALID_REQUEST':'INTERNAL_ERROR'
  return send(problem(code),codes[code])
 }
})
