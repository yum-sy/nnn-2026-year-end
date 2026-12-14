const poses = [
 'Front-facing media day portrait, arms comfortably at sides, elbows softly bent. Frame from head to upper thighs with both hands fully visible.',
 'Three-quarter stance holding a ball low at the outside hip, below the number, face turned toward camera. Frame the relaxed free arm against the hip; rest the free hand at the hip so its fingertips end above the upper-thigh crop. Show the entire ball and both hands.',
 'Three-quarter lateral dribble with the whole ball beside the outer mid-thigh on the upward bounce, balanced mid-low stance, knees bent about 45 degrees, feet one and a half shoulder widths apart, dribbling elbow softly bent. Average adult limb lengths and head-to-body proportions, waist-height camera; compose a tight head-to-knees portrait cropped just below the knees, with space below the ball; both forearms stay beside the chest.',
]
export function cardPortraitDirection(card: {id:string; jerseyNumber?:string|null; direction:Record<string,unknown>}) {
 // Two independent random bytes of the saved card UUID keep worker retries consistent.
 const bytes=card.id.replaceAll('-','')
 return {...card.direction, uniformPreference:parseInt(bytes.slice(0,2),16)%2?'WHITE':'BLACK',
  pose:poses[parseInt(bytes.slice(2,4),16)%poses.length], jerseyNumber:card.jerseyNumber??''}
}
const prompt = [
 'Photoreal basketball media-day portrait. Preserve facial identity and hairstyle. Match the face, jaw, neck and arms in texture, lighting and skin tone.',
 'All poses wear the same sleeveless V-neck mesh uniform. BLACK means black fabric with white trim, lettering and number; WHITE means white fabric with black trim, lettering and number.',
 'Sew the small NNN basketball crest on the viewer-left upper chest near the shoulder, using a single thread color for ALL lettering, basketball artwork and outlines: pure white on the BLACK jersey, pure black on the WHITE jersey. Let the jersey fabric show through the gaps. Use no orange, gold or other colored thread in this team crest. Keep the separate viewer-right vertical NBA patch in its original red, white and blue.',
 'Sew exactly three large, gently arched block letters NNN across the upper chest. Center the exact jerseyNumber in contrasting athletic digits on the middle chest below NNN, separated by clear fabric. Keep every digit fully visible.',
 'Use the selected pose and framing. Pull the camera back until the entire silhouette from shoulder through elbow, wrist and fingertips on BOTH sides, and the complete ball where present, fit inside the canvas with visible background on either side. Leave breathing room above the hair and below the lowest fingertips. Crop only across thighs or below knees according to pose. Include the waistband below the number; leave clear space between lettering, arms and ball. No card overlays.',
 'Approved direction: ',
].join(' ')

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
