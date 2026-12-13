import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import EmbeddedPostgres from 'embedded-postgres'
import pg from 'pg'
import {draw} from '../shared/draw.ts'
const profiles=JSON.parse(readFileSync('data/examples/players.json','utf8'))
test('15 concurrent sessions, lease failure, atomic replacement and 45-success ceiling',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'nnn-test-'))
 const password=crypto.randomUUID(),port=29147
 const server=new EmbeddedPostgres({databaseDir:dir,port,user:'postgres',password,persistent:false,onLog:()=>{}})
 const pool=new pg.Pool({database:'postgres',host:'127.0.0.1',port,user:'postgres',password,max:18})
 try{
  await server.initialise();await server.start()
  const sql=(s:string,args:unknown[]=[])=>pool.query(s,args)
  await sql('create role anon;create role authenticated;create role service_role')
  await sql(readFileSync('supabase/migrations/202612140001_core.sql','utf8'))
  for(const p of profiles)await sql('insert into players(id,number,name_key,profile) values($1,$2,$3,$4)',[p.id,p.playerNumber,p.name,p])
  await sql('update event_settings set enabled=true')
  const submit=async(p:typeof profiles[number],key=crypto.randomUUID())=>{
   const id=crypto.randomUUID()
   return (await sql('select * from reserve($1,$2,$3,$4,$5,$6)',[p.id,key,id,id,draw(p,id,'AI'),true])).rows[0]
  }
  const claim=async()=>(await sql('select * from claim_job()')).rows[0]
  const finish=async(j:{id:string,attempts:number},err:string|null=null)=>(await sql('select finish_job($1,$2,$3) ok',[j.id,j.attempts,err])).rows[0].ok
  for(let round=1;round<=3;round++){
   const keys=profiles.map(()=>crypto.randomUUID())
   const jobs=await Promise.all(profiles.map((p,i)=>submit(p,keys[i])))
   assert.equal(new Set(jobs.map(j=>j.id)).size,15)
   assert.equal((await submit(profiles[0],keys[0])).id,jobs[0].id)
   await assert.rejects(submit(profiles[0]),/GENERATION_IN_PROGRESS/)
   let completed=0
   while(completed<15){
    const batch=(await Promise.all(Array.from({length:6},claim))).filter(j=>j.id)
    assert.equal(batch.length,Math.min(3,15-completed))
    await Promise.all(batch.map(async j=>{assert.equal(await finish(j),true);assert.equal(await finish(j),false)}))
    completed+=batch.length
   }
   if(round===1){
    const old=(await sql('select card from players where id=$1',[profiles[0].id])).rows[0].card
    await submit(profiles[0]);const j=await claim()
    await sql("update generation_jobs set started=now()-interval '4 minutes' where id=$1",[j.id])
    await claim()
    assert.equal(await finish(j),false)
    const state=(await sql('select count,card from players where id=$1',[profiles[0].id])).rows[0]
    assert.deepEqual(state,{count:1,card:old})
   }
  }
  await assert.rejects(submit(profiles[0]),/GENERATION_LIMIT_REACHED/)
  assert.equal((await sql("select count(*)::int total from generation_jobs where status='SUCCEEDED'")).rows[0].total,45)
  assert.equal((await sql("select count(*)::int total from players where count=3 and card->>'generationNumber'='3'")).rows[0].total,15)
 }finally{await pool.end();await server.stop();rmSync(dir,{recursive:true,force:true})}
})
