import {sanitize} from '../../supabase/functions/api/photo.ts'
import {issue,subject} from '../../supabase/functions/_shared/session.ts'
const codec=()=>Deno.readFile('supabase/functions/api/magick.wasm.gz')
Deno.test('valid PNG becomes a JPEG; malformed files rejected',async()=>{
 const data=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC'),c=>c.charCodeAt(0))
 try{await sanitize(new File([data],'example.png'),()=>Promise.reject(Error('unavailable')));throw Error('accepted missing codec')}catch(e){if(!(e instanceof Error)||e.message!=='STORAGE_FAILED')throw e}
 const jpg=await sanitize(new File([data],'example.png'),codec)
 if(jpg[0]!==255||jpg[1]!==216)throw Error('invalid JPEG')
 try{await sanitize(new File(['invalid'],'picture.jpg'),codec)}catch(e){if(e instanceof Error&&e.message==='INVALID_IMAGE')return}
 throw Error('accepted invalid image')
})
Deno.test('session signature and expiry are required',async()=>{
 const id=crypto.randomUUID(),secret=crypto.randomUUID()
 const token=await issue(id,secret)
 if(await subject('Bearer '+token,secret)!==id)throw Error('invalid subject')
 try{await subject('Bearer '+token,crypto.randomUUID())}catch(e){if(e instanceof Error&&e.message==='SESSION_EXPIRED')return}
 throw Error('accepted incorrect key')
})
