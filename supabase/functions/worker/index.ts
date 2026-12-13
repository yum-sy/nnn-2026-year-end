import {db,env,value} from '../_shared/db.ts'
const prompt='Create a premium photorealistic professional basketball athlete portrait using the reference. Preserve recognizable facial structure, hairstyle and natural features without beautification. Realistic anatomy and arena lighting. Black or white basketball jersey following direction; AUTO uses clothing color. Vertical composition with space around head and upper body. No logos, text, frames, watermarks or branding. Approved direction: '
async function run(){
 const pending=await value(db.from('cleanup').select('*').limit(30))
 for(const item of pending??[]){
  const {error}=await db.storage.from(item.bucket).remove([item.path])
  if(!error)await value(db.from('cleanup').delete().eq('bucket',item.bucket).eq('path',item.path))
 }
 const j=await value(db.rpc('claim_job'))
 if(!j?.id)return
 let err='STORAGE_FAILED'
 try{
  let photo=await value(db.storage.from('originals').download(j.source))
  if(!photo)throw Error()
  if(j.snapshot.imageMode==='AI'){
   err='IMAGE_GENERATION_FAILED'
   const form=new FormData()
   for(const [k,v] of Object.entries({model:env('OPENAI_IMAGE_MODEL'),size:'1024x1536',quality:'medium',output_format:'jpeg',prompt:prompt+JSON.stringify(j.snapshot.direction)}))form.set(k,v)
   form.set('image',photo,'reference.jpg')
   const res=await fetch('https://api.openai.com/v1/images/edits',{method:'POST',headers:{Authorization:'Bearer '+env('OPENAI_API_KEY')},body:form,signal:AbortSignal.timeout(100000)})
   if(res.status===429&&j.attempts<3){
    const delay=Math.max(15*2**j.attempts,Number(res.headers.get('Retry-After'))||0)
    await value(db.from('generation_jobs').update({status:'QUEUED',available:new Date(Date.now()+delay*1000).toISOString()}).eq('id',j.id).eq('status','PROCESSING').eq('attempts',j.attempts))
    return
   }
   if(!res.ok)throw Error()
   const raw=(await res.json()).data?.[0]?.b64_json
   if(typeof raw!=='string')throw Error()
   photo=new Blob([Uint8Array.from(atob(raw),c=>c.charCodeAt(0))],{type:'image/jpeg'})
  }
  err='STORAGE_FAILED'
  await value(db.storage.from('portraits').upload(j.snapshot.path,photo,{contentType:'image/jpeg'}))
 }catch{
  await value(db.rpc('finish_job',{jid:j.id,attempt:j.attempts,problem:err}))
  return
 }
 await value(db.rpc('finish_job',{jid:j.id,attempt:j.attempts,problem:null}))
}
Deno.serve(async req=>{
 if(req.method!=='POST'||req.headers.get('authorization')!=='Bearer '+env('WORKER_SECRET'))return new Response(null,{status:403})
 await run()
 return new Response(null,{status:204})
})
