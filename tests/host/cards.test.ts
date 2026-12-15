import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {createHmac} from 'node:crypto'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {setTimeout as wait} from 'node:timers/promises'
import test from 'node:test'
import {startDatabase} from '../database.ts'
import * as schemas from '../../shared/schemas.ts'

const profiles=JSON.parse(readFileSync('data/examples/players.json','utf8'))
const photo=new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC','base64')],{type:'image/png'})
const ports={pg:29161,rest:29162,gateway:29163,api:29164,worker:29165}
const host=(port:number)=>'http://127.0.0.1:'+port
const tokenKey=crypto.randomUUID()
function serviceToken(){
 const encode=(v:unknown)=>Buffer.from(JSON.stringify(v)).toString('base64url')
 const body=encode({alg:'HS256',typ:'JWT'})+'.'+encode({role:'service_role',exp:Math.floor(Date.now()/1000)+3600})
 return body+'.'+createHmac('sha256',tokenKey).update(body).digest('base64url')
}

test('15 photo uploads, async workers, recovery, consent and signed collection via HTTP', {timeout:90000}, async()=>{
 const database=await startDatabase('http',ports.pg)
 const {pool}=database
 const objects=new Map<string,Buffer>()
 objects.set('runtime-assets/magick-0.0.47.wasm.gz',gzipSync(readFileSync('node_modules/@imagemagick/magick-wasm/dist/x86/magick.wasm')))
 let calls=0,failNext=false,cleanupUnavailable=true
 const gateway=createServer(async(req,res)=>{
  const url=new URL(req.url!,host(ports.gateway)),path=decodeURIComponent(url.pathname)
  const send=(status:number,data:unknown)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
  try{
   const chunks=[];for await(const c of req)chunks.push(c)
   const bytes=Buffer.concat(chunks)
   if(path.startsWith('/rest/v1/')){
    const upstream=await fetch(host(ports.rest)+path.slice(8)+url.search,{
     method:req.method,body:['POST','PATCH','DELETE'].includes(req.method!)?bytes:undefined,
     headers:{Authorization:req.headers.authorization??'',Accept:req.headers.accept??'application/json','Content-Type':req.headers['content-type']??'application/json',Prefer:String(req.headers.prefer??'')}
    })
    res.writeHead(upstream.status,{'Content-Type':upstream.headers.get('content-type')??'application/json'})
    res.end(Buffer.from(await upstream.arrayBuffer()));return
   }
   if(path==='/fixture/image'){
    calls++
    if(failNext){failNext=false;send(502,{});return}
    const form=await new Response(bytes,{headers:{'Content-Type':req.headers['content-type']!}}).formData()
    const reference=form.get('image')
    assert.ok(reference instanceof File && reference.type==='image/jpeg')
    const jpeg=Buffer.from(await reference.arrayBuffer())
    assert.deepEqual([...jpeg.subarray(0,2)],[255,216])
    send(200,{data:[{b64_json:jpeg.toString('base64')}]});return
   }
   const prefix='/storage/v1/object/'
   if(!path.startsWith(prefix)){send(404,{});return}
   const suffix=path.slice(prefix.length)
   if(req.method==='POST'&&suffix.startsWith('sign/')){
    if(!objects.has(suffix.slice(5))){send(404,{});return}
    send(200,{signedURL:'/object/sign/'+suffix.slice(5)+'?token=fixture'});return
   }
   if(req.method==='GET'){
    const key=suffix.replace(/^(authenticated|sign)\//,'')
    if(!objects.has(key)){send(404,{});return}
    res.writeHead(200,{'Content-Type':key.endsWith('.gz')?'application/octet-stream':'image/jpeg'})
    res.end(objects.get(key));return
   }
   if(req.method==='DELETE'){
    if(cleanupUnavailable){send(503,{});return}
    for(const key of JSON.parse(bytes.toString()).prefixes)objects.delete(suffix+'/'+key)
    send(200,[]);return
   }
   if(req.method==='POST'){
    if(objects.has(suffix)){send(409,{});return}
    // The SDK sends Uint8Array inputs as raw bytes and Blob inputs as multipart.
    let stored=bytes
    if(req.headers['content-type']?.startsWith('multipart/')){
     const form=await new Response(bytes,{headers:{'Content-Type':req.headers['content-type']}}).formData()
     const file=[...form.values()].find(v=>v instanceof Blob)
     assert.ok(file instanceof Blob);stored=Buffer.from(await file.arrayBuffer())
    }
    objects.set(suffix,stored);send(200,{Key:suffix});return
   }
   send(404,{})
  }catch{send(500,{message:'local fixture error'})}
 })
 const children:ReturnType<typeof spawn>[]=[]
 const child=(bin:string,args:string[],env:Record<string,string>)=>{
  const c=spawn(bin,args,{env:{...process.env,...env},stdio:['ignore','pipe','pipe']});children.push(c)
  let log='';c.stderr?.on('data',b=>{log=(log+b).slice(-1200)})
  c.on('error',e=>{log=e.message})
  return {c,diagnostics:()=>log}
 }
 async function ready(port:number,proc:ReturnType<typeof child>){
  for(let i=0;i<150;i++){
   if(proc.c.exitCode!==null||proc.c.signalCode)throw Error('Test service stopped: '+proc.diagnostics())
   try{await fetch(host(port));return}catch{await wait(100)}
  }
  throw Error('Test service startup timed out: '+proc.diagnostics())
 }
 async function api(route:string,opts:RequestInit={},token?:string){
  const r=await fetch(host(ports.api)+'/api/'+route,{...opts,headers:{...opts.headers,...token?{Authorization:'Bearer '+token}:{}}})
  return {status:r.status,data:await r.json()}
 }
 const verify=(name:string)=>api('player/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name})})
 const worker=async()=>{const r=await fetch(host(ports.worker),{method:'POST',headers:{Authorization:'Bearer local-worker'}});assert.equal(r.status,204);await r.text()}
 function submit(token:string,key:string,mode='AI',confirmed=true){
  const form=new FormData()
  form.set('photo',photo,'fixture.png');form.set('imageConsent','true');form.set('replacementConfirmed',String(confirmed));form.set('imageMode',mode);form.set('idempotencyKey',key)
  return api('generation/create',{method:'POST',body:form},token)
 }
 try{
  await pool.query(readFileSync('supabase/migrations/202612140001_core.sql','utf8'))
  await pool.query(readFileSync('supabase/migrations/202612150002_event_ai.sql','utf8'))
  await pool.query(readFileSync('supabase/migrations/202612150003_generation_limits.sql','utf8'))
  await pool.query(readFileSync('supabase/migrations/202612150004_collection_default.sql','utf8'))
  for(const p of profiles)await pool.query('insert into players(id,number,name_key,profile) values($1,$2,$3,$4)',[p.id,p.playerNumber,p.normalizedName,p])
  await pool.query('update event_settings set enabled=true')
  await new Promise<void>(resolve=>gateway.listen(ports.gateway,'127.0.0.1',resolve))
  const binary=process.env.POSTGREST_BIN??'postgrest'
  const rest=child(binary,[],{PGRST_DB_URI:database.connectionString,PGRST_DB_ANON_ROLE:'anon',PGRST_JWT_SECRET:tokenKey,PGRST_SERVER_PORT:String(ports.rest),PGRST_SERVER_HOST:'127.0.0.1'})
  await ready(ports.rest,rest)
  for(const role of ['api','worker'] as const){
   const edge=child('node_modules/.bin/deno',['run','--cached-only','--allow-env','--allow-read','--allow-net=127.0.0.1','--config=supabase/functions/deno.json','tests/host/edge.ts',role],{
    NNN_EVENT_CLOSES_AT:"2099-01-01T00:00:00Z",TEST_GATEWAY:host(ports.gateway),TEST_EDGE_PORT:String(ports[role]),SUPABASE_URL:host(ports.gateway),SUPABASE_SERVICE_ROLE_KEY:serviceToken(),SESSION_SECRET:tokenKey,WORKER_SECRET:'local-worker',OPENAI_IMAGE_MODEL:'mock',OPENAI_API_KEY:'offline',ALLOWED_ORIGINS:'https://example.test'
   });await ready(ports[role],edge)
  }
  assert.equal((await verify('미등록 가상 선수')).status,404)
  const players=await Promise.all(profiles.map(async p=>schemas.verified.parse((await verify(p.name)).data)))
  await pool.query('update players set failures=5 where number=1')
  assert.deepEqual((await verify(players[0].displayName)).data.allowedImageModes,['AI','ORIGINAL'])
  assert.deepEqual(players[0].allowedImageModes,['AI','ORIGINAL'])
  const keys=players.map(()=>crypto.randomUUID())
  const jobs=await Promise.all(players.map(async(p,i)=>{
   const r=await submit(p.sessionToken,keys[i]);assert.equal(r.status,202,JSON.stringify(r.data));return schemas.job.parse(r.data)
  }))
  assert.equal(new Set(jobs.map(j=>j.jobId)).size,15)
  const first=players[0],old=jobs[0].jobId,t=first.sessionToken
  assert.equal((await submit(t,keys[0])).data.jobId,old)
  assert.equal((await submit(t,crypto.randomUUID())).data.errorCode,'GENERATION_IN_PROGRESS')
  assert.equal((await verify(first.displayName)).data.activeJobId,old)
  assert.equal((await api('generation/status?jobId='+jobs[1].jobId,{},t)).status,404)
  for(let i=0;i<5;i++)await Promise.all([worker(),worker(),worker()])
  assert.equal(calls,15)
  assert.ok([...objects.keys()].some(path=>path.startsWith('originals/')))
  cleanupUnavailable=false
  for(let i=0;i<3;i++)await worker()
  for(const [i,p] of players.entries()){
   const s=schemas.status.parse((await api('generation/status?jobId='+jobs[i].jobId,{},p.sessionToken)).data)
   assert.equal(s.status,'SUCCEEDED');assert.equal(s.card?.id,jobs[i].jobId);assert.equal(s.generationCount,1)
  }
  assert.equal((await submit(t,crypto.randomUUID(),'AI',false)).data.errorCode,'REPLACEMENT_CONFIRMATION_REQUIRED')
  const published=schemas.collection.parse((await api('collection')).data)
  assert.equal(published.revealedCount,15)
  const portrait=published.slots[0].card!.portraitUrl
  const downloaded=await fetch(portrait);assert.equal(downloaded.status,200)
  assert.deepEqual([...new Uint8Array(await downloaded.arrayBuffer()).slice(0,2)],[255,216])
  await api('player/visibility',{method:'POST',body:JSON.stringify({visible:false})},t)
  const hidden=schemas.collection.parse((await api('collection')).data)
  assert.equal(hidden.revealedCount,14);assert.equal(hidden.slots[0].card,null)
  failNext=true
  const failed=(await submit(t,crypto.randomUUID())).data.jobId
  await worker()
  assert.equal((await api('generation/status?jobId='+failed,{},t)).data.status,'FAILED')
  assert.equal((await api('player/card',{},t)).data.currentCard.id,old)
  await pool.query('update event_settings set enabled=false')
  assert.deepEqual((await verify(first.displayName)).data.allowedImageModes,[])
  assert.equal((await submit(t,keys[0])).data.jobId,old)
  assert.equal((await submit(t,crypto.randomUUID(),'ORIGINAL')).data.errorCode,'SERVICE_PAUSED')
  await pool.query('update event_settings set enabled=true,call_limit=calls')
  assert.deepEqual((await api('player/card',{},t)).data.allowedImageModes,['ORIGINAL'])
  const originalPaths=[...objects.keys()].filter(path=>path.startsWith('originals/'))
  const denied=await submit(t,crypto.randomUUID())
  assert.equal(denied.status,429);assert.equal(denied.data.retryable,false)
  assert.deepEqual(denied.data.allowedImageModes,['ORIGINAL'])
  assert.deepEqual([...objects.keys()].filter(path=>path.startsWith('originals/')),originalPaths)
  assert.equal((await submit(t,keys[0])).data.jobId,old)
  const replacement=(await submit(t,crypto.randomUUID(),'ORIGINAL')).data.jobId
  await worker();await worker()
  const state=schemas.playerState.parse((await api('player/card',{},t)).data)
  assert.equal(state.collectionVisibility,false)
  assert.equal(state.currentCard?.id,replacement);assert.equal(state.currentCard?.imageMode,'ORIGINAL');assert.equal(state.generationCount,2)
  assert.equal((await api('generation/status?jobId='+old,{},t)).data.card,null)
  assert.equal((await fetch(portrait)).status,404)
  assert.equal(calls,16)
  assert.equal([...objects.keys()].filter(path=>path.startsWith('originals/')).length,0)
  assert.equal([...objects.keys()].filter(path=>path.startsWith('portraits/')).length,15)
 }finally{
  for(const c of children)c.kill()
  gateway.closeAllConnections();gateway.close()
  await database.stop()
 }
})
