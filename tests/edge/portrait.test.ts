import {strict as assert} from 'node:assert'
import {editPortrait} from '../../supabase/functions/worker/portrait.ts'

const original=new Blob([new Uint8Array([255,216,255,217])],{type:'image/jpeg'})
const direction={pose:'standing',uniformPreference:'BLACK'}
function edit(attempt:number,send:typeof fetch){
 return editPortrait(original,direction,attempt,'example-test-model','test-key',send)
}
Deno.test('image edit uses only photo and approved directions, with one call per attempt',async()=>{
 let calls=0
 const result=await edit(1,async(url,options)=>{
  calls++
  assert.equal(url,'https://api.openai.com/v1/images/edits')
  assert.equal(options?.method,'POST')
  const form=options?.body as FormData
  assert.equal(form.get('model'),'example-test-model')
  assert.ok(form.get('image') instanceof File)
  assert.ok(String(form.get('prompt')).includes(JSON.stringify(direction)))
  return Response.json({data:[{b64_json:'/9j/2Q=='}]})
 })
 assert.equal(calls,1)
 assert.ok('photo' in result && result.photo.type==='image/jpeg')
})
Deno.test('provider rate limit respects date and delta retry windows and caps attempts',async()=>{
 const when=new Date(Date.now()+90000).toUTCString()
 for(const header of [when,'90']){
  const start=Date.now()
  const result=await edit(1,()=>Promise.resolve(new Response(null,{status:429,headers:{'Retry-After':header}})))
  assert.ok('retryAt' in result && result.retryAt.getTime()>=start+88000)
 }
 for(const [attempt,delay] of [[3,'10'],[1,'900']] as const){
  await assert.rejects(edit(attempt,()=>Promise.resolve(new Response(null,{status:429,headers:{'Retry-After':delay}}))),/RATE_LIMITED/)
 }
})
Deno.test('uncertain or malformed output never retries the paid call',async()=>{
 for(const send of [
  ()=>Promise.reject(Error('timed out')),
  ()=>Promise.resolve(new Response(null,{status:502})),
  ()=>Promise.resolve(Response.json({data:[{b64_json:'AA=='}]}))
 ]){
  let calls=0
  await assert.rejects(edit(1,()=>{calls++;return send()}))
  assert.equal(calls,1)
 }
})
