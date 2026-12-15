import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {roster} from '../shared/schemas.ts'
import {normalizeName} from '../shared/constants.ts'
const data=JSON.parse(readFileSync('data/examples/players.json','utf8'))
test('15 unique complete profiles',()=>{roster.parse(data);assert.equal(roster.safeParse([...data.slice(1),data[1]]).success,false)})
test('name normalization',()=>assert.equal(normalizeName(' 한 '.normalize('NFD')),'한'))
import {draw} from '../shared/draw.ts'
test('condition frequencies and monotonic stats with 2-position frames',()=>{
 const tally={PRIME:0,ALL_STAR:0,VETERAN:0},totals={...tally},frames=new Set()
 let seed=17
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
 for(let i=0;i<15000;i++){
  const card=draw({...data[0],positions:['PG','C']},data[0].id,'ORIGINAL',rng)
  tally[card.condition]++;totals[card.condition]+=card.summaryStats.SHO;frames.add(card.frameId)
  const minimum={PRIME:97,ALL_STAR:94,VETERAN:91}[card.condition]
  assert.ok(card.overall>=minimum && card.overall<=minimum+2)
 }
 for(const [i,k] of (['PRIME','ALL_STAR','VETERAN'] as const).entries())assert.ok(Math.abs(tally[k]/15000-[.5,.4,.1][i])<.015)
 assert.ok(totals.PRIME/tally.PRIME>totals.ALL_STAR/tally.ALL_STAR && totals.ALL_STAR/tally.ALL_STAR>totals.VETERAN/tally.VETERAN)
 assert.equal(frames.size,4)
})
test('79 is fixed on the detail line while the prior baseline still drives the grade',()=>{
 const player={...structuredClone(data[0]),scoreScale:'EVENT_80'}
 player.baseStats.defense.steal=97
 const edited=structuredClone(player)
 edited.baseStats.defense.steal=79
 edited.gradeBases79={steal:97}
 for(const roll of [.1,.7,.95]){
  const before=draw(player,player.id,'AI',()=>roll), after=draw(edited,player.id,'AI',()=>roll)
  assert.equal(after.detailedStats.defense.steal,79)
  assert.deepEqual(after.summaryStats,before.summaryStats)
  assert.equal(after.condition,before.condition)
  assert.equal(after.overall,before.overall)
  assert.ok(!('gradeBases79' in after))
 }
})
test('sheet grades and exact detail values survive every card condition',()=>{
 const frontGrades={SHO:'S',FIN:'A+',PLY:'A',DEF:'A-',REB:'S-',PHY:'B+'}
 const player={...structuredClone(data[0]),scoreScale:'EVENT_80',frontGrades}
 player.baseStats.physical={speed:79,stamina:79,strength:98}
 for(const roll of [.1,.7,.95]){
  const card=draw(player,player.id,'AI',()=>roll)
  assert.deepEqual(card.frontGrades,frontGrades)
  assert.deepEqual(card.detailedStats,player.baseStats)
  assert.equal(card.summaryStats.PHY,85)
  assert.equal(card.overall,{PRIME:97,ALL_STAR:94,VETERAN:91}[card.condition]+Math.floor(roll*3))
 }
})
