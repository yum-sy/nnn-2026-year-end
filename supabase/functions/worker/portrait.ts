const poses = [
 'Front-facing media day portrait, arms relaxed.',
 'Three-quarter stance holding a ball low beside the hip, face turned toward camera. Frame the relaxed free arm against the hip; crop the entire figure at one hip-level boundary, with no dangling fingers below the crop.',
 'Three-quarter lateral dribble with the whole ball beside the outer mid-thigh on the upward bounce, balanced mid-low stance, knees bent about 45 degrees, feet one and a half shoulder widths apart, dribbling elbow softly bent. Average adult limb lengths and head-to-body proportions, waist-height camera; compose a tight head-to-knees portrait cropped just below the knees, with space below the ball.',
]
export function cardPortraitDirection(card: {id:string; jerseyNumber?:string|null; direction:Record<string,unknown>}) {
 // Two independent random bytes of the saved card UUID keep worker retries consistent.
 const bytes=card.id.replaceAll('-','')
 return {...card.direction, uniformPreference:parseInt(bytes.slice(0,2),16)%2?'WHITE':'BLACK',
  pose:poses[parseInt(bytes.slice(2,4),16)%poses.length], jerseyNumber:card.jerseyNumber??''}
}
const prompt='Create a photorealistic basketball media-day portrait. Faithfully preserve the reference facial identity and hairstyle. Integrate face, jaw shadow, neck and arms with continuous natural skin tone, texture and studio lighting. Use the specified jersey color and pose. Brooklyn-inspired team jersey: bold arched NNN chest letters, centered specified jersey number, NNN basketball crest on viewer left shoulder, vertical red-white-blue NBA patch on viewer right shoulder. Contrast ink against jersey. Keep markings and face visible in a vertical composition framed for the specified pose. No card frame or overlays. Approved direction: '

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
