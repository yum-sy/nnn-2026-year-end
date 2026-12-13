import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {syncBatch} from '../shared/sync.ts'
const examples=JSON.parse(readFileSync('data/examples/players.example.json','utf8'))
const ctx=vm.createContext({})
vm.runInContext(readFileSync('google-sheets/Code.gs','utf8'),ctx)
const tables=[[],[],[],[],[]] as unknown[][][]
for(const p of examples.players){
 const n=p.playerNumber,d=p.portraitDirection
 tables[0].push([n,p.name,'','',p.positions[0],'',p.nickname,true,n===15?'DRAFT':'APPROVED'])
 tables[1].push([n,p.name,'private scouting notes'])
 tables[2].push([n,p.name,...Object.values(p.baseStats).flatMap(v=>Object.values(v as object))])
 tables[3].push([n,p.name,...p.signatureSkills.flatMap(s=>[s.name,s.iconId,s.effectLabel,s.effectValue,s.description])])
 tables[4].push([n,p.name,p.biography,p.visualEffect,d.pose,d.expression,d.cameraAngle,d.lighting,d.styleNotes,d.uniformPreference])
}
test('sheet rows join by number, approval filter, actionable validation',()=>{
 const t=structuredClone(tables);t[2].reverse();t[4].reverse()
 const r=ctx.assemble(t,false)
 assert.equal(r.errors.length,0);assert.equal(r.players.length,14);assert.equal(r.skippedCount,1)
 assert.equal(JSON.stringify(r.players).includes('private scouting notes'),false)
 syncBatch.parse({...examples,players:r.players,skippedCount:1})
 t[2][14][2]=100;t[4][14][2]=''
 const issues=ctx.assemble(t,false).errors.join('\n')
 assert.match(issues,/1번.*능력치 16행.*3PT/);assert.match(issues,/1번.*카드 연출 16행.*선수 소개/)
})
test('first draft-only sync records the matching server receipt under the document lock',()=>{
 const calls:string[]=[],rows:unknown[][]=[]
 const runtime=vm.createContext({
  Utilities:{getUuid:()=>crypto.randomUUID()},
  LockService:{getDocumentLock:()=>({tryLock:()=>true,releaseLock:()=>calls.push('unlock')})},
  PropertiesService:{getScriptProperties:()=>({getProperty:(key:string)=>key==='SUPABASE_SYNC_URL'?'https://example.supabase.co/functions/v1/sync-players':'test-only'})},
  SpreadsheetApp:{getActive:()=>({getSheetByName:()=>({getLastRow:()=>rows.length,appendRow:(r:unknown[])=>{rows.push(r);calls.push('append')}})}),flush:()=>calls.push('flush')}
 })
 vm.runInContext(readFileSync('google-sheets/Code.gs','utf8'),runtime)
 runtime.readRoster=()=>({players:[],skippedCount:15,errors:[]})
 let failReceipt=false
 runtime.UrlFetchApp={fetch:(_url:string,o:{payload:string})=>{
  const req=JSON.parse(o.payload)
  return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({...req,success:true,syncId:failReceipt?'wrong-id':req.syncId,totalPlayers:15,insertedCount:0,updatedCount:0,unchangedCount:0,errors:[]})}
 }}
 const first=runtime.syncRosterRecord()
 assert.equal(first.success,true)
 assert.deepEqual(Array.from(rows[1].slice(2,8)),[true,15,0,0,0,15])
 assert.deepEqual(calls,['append','append','flush','unlock'])
 failReceipt=true
 assert.equal(runtime.syncRosterRecord().success,false)
 assert.match(String(rows[2][8]),/요청 ID/)
})
