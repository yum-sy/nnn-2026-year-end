const prompt='Create a premium photorealistic professional basketball athlete portrait using the reference. Preserve recognizable facial structure, hairstyle and natural features without beautification. Realistic anatomy and arena lighting. Black or white basketball jersey following direction; AUTO uses clothing color. Vertical composition with space around head and upper body. No logos, text, frames, watermarks or branding. Approved direction: '

type EditResult = {photo:Blob} | {retryAt:Date}

export async function editPortrait(
 photo:Blob, direction:unknown, attempt:number, model:string, apiKey:string, send:typeof fetch=fetch
):Promise<EditResult>{
 const form=new FormData()
 for(const [key,value] of Object.entries({model,size:'1024x1536',quality:'medium',output_format:'jpeg',prompt:prompt+JSON.stringify(direction)})){
  form.set(key,value)
 }
 form.set('image',photo,'reference.jpg')
 const response=await send('https://api.openai.com/v1/images/edits',{
  method:'POST',headers:{Authorization:'Bearer '+apiKey},body:form,signal:AbortSignal.timeout(100000)
 })
 if(response.status===429){
  await response.body?.cancel()
  if(attempt>=3)throw Error('RATE_LIMITED')
  const raw=response.headers.get('Retry-After')?.trim()
  const now=Date.now()
  const requested=raw && /^\d+$/.test(raw)?now+Number(raw)*1000:Date.parse(raw??'')
  // An excessively long wait is terminal for a live event; never retry before the provider permits.
  if(requested-now>300000)throw Error('RATE_LIMITED')
  const retryAt=new Date(Math.max(now+15000*2**attempt,Number.isFinite(requested)?requested:now))
  return {retryAt}
 }
 if(!response.ok){await response.body?.cancel();throw Error('IMAGE_GENERATION_FAILED')}
 const encoded=(await response.json()).data?.[0]?.b64_json
 if(typeof encoded!=='string')throw Error('IMAGE_GENERATION_FAILED')
 const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
 if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes.at(-2)!==255||bytes.at(-1)!==217)throw Error('IMAGE_GENERATION_FAILED')
 return {photo:new Blob([bytes],{type:'image/jpeg'})}
}
