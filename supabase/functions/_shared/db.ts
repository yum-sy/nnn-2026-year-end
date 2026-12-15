import {remainingSeconds} from './event.ts'
import {createClient} from '@supabase/supabase-js'
export function env(k:string){const v=Deno.env.get(k);if(!v)throw Error('INTERNAL_ERROR');return v}
export const db=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'),{auth:{persistSession:false,autoRefreshToken:false}})
export async function value<T>(op:PromiseLike<{data:T,error:{message:string}|null}>){
 const result=await op
 if(result.error)throw Error(result.error.message)
 return result.data
}
export async function publicCard(c:Record<string,unknown>|null){
 if(!c)return null
 const {path,...record}=c
 const ttl=Math.min(300,remainingSeconds())
 if(ttl<=0)throw Error('EVENT_CLOSED')
 const result=await value(db.storage.from('portraits').createSignedUrl(String(path),ttl))
 if(!result)throw Error('STORAGE_FAILED')
 return {...record,portraitUrl:result.signedUrl}
}
