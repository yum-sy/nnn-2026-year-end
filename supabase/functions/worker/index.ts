import {eventClosed} from '../_shared/event.ts'
import {db,env,value} from '../_shared/db.ts'
import {editPortrait,cardPortraitDirection} from './portrait.ts'
async function cleanImages(){
 const pending=await value(db.from('cleanup').select('*').limit(8))
 await Promise.all((pending??[]).map(async item=>{
  const {error}=await db.storage.from(item.bucket).remove([item.path])
  if(!error)await value(db.from('cleanup').delete().eq('bucket',item.bucket).eq('path',item.path))
 }))
}
async function run(){
 const j=await value(db.rpc('claim_job'))
 if(!j?.id)return
 let err='STORAGE_FAILED'
 try{
  let photo=await value(db.storage.from('originals').download(j.source))
  if(!photo)throw Error()
  if(j.snapshot.imageMode==='AI'){
   err='IMAGE_GENERATION_FAILED'
   const result=await editPortrait(photo,cardPortraitDirection(j.snapshot),j.attempts,env('OPENAI_IMAGE_MODEL'),env('OPENAI_API_KEY'))
   if('retryAt' in result){
    await value(db.from('generation_jobs').update({status:'QUEUED',available:result.retryAt.toISOString()}).eq('id',j.id).eq('status','PROCESSING').eq('attempts',j.attempts))
    return
   }
   photo=result.photo
  }
  err='STORAGE_FAILED'
  await value(db.storage.from('portraits').upload(j.snapshot.path,photo,{contentType:'image/jpeg'}))
 }catch(e){
  if(e instanceof Error && e.message==='RATE_LIMITED')err='RATE_LIMITED'
  await value(db.rpc('finish_job',{jid:j.id,attempt:j.attempts,problem:err}))
  return
 }
 await value(db.rpc('finish_job',{jid:j.id,attempt:j.attempts,problem:null}))
}
Deno.serve(async req=>{
 if(req.method!=='POST'||req.headers.get('authorization')!=='Bearer '+env('WORKER_SECRET'))return new Response(null,{status:403})
 if(!eventClosed())await run()
 // Failed deletions stay queued. A cleanup outage cannot stall a new job before admission.
 await cleanImages()
 return new Response(null,{status:204})
})
