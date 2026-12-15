import {frames,groups,summaryKeys} from './constants.ts'
import type {PlayerProfile} from './types.ts'
export function draw(p:PlayerProfile & {gradeBases79?:Record<string,number>},id:string,imageMode:'AI'|'ORIGINAL',random=Math.random){
 const roll=random(), condition=roll<0.5?'PRIME':roll<0.9?'ALL_STAR':'VETERAN'
 const low={PRIME:1,ALL_STAR:-1,VETERAN:-3}[condition]
 const detailedStats=structuredClone(p.baseStats), summaryStats:Record<string,number>={}
 for(const group of Object.keys(groups) as (keyof typeof groups)[]){
  const values:Record<string,number>=detailedStats[group]
  let total=0
  for(const key of groups[group]) {
   if(p.frontGrades){
    total+=values[key]
   }else if(p.scoreScale==="EVENT_80"){
    const detailOnly=values[key]===79
    const baseline=detailOnly?(p.gradeBases79?.[key]??80):values[key]
    const floor=[98,95,92,89,86,83,80].find(n=>baseline>=n)??80
    const roll=Math.floor(3*random()), second=Math.floor(3*random())
    const offset=condition==='PRIME'?Math.max(roll,second):condition==='VETERAN'?Math.min(roll,second):roll
    const graded=Math.min(99,floor+offset)
    total+=graded
    values[key]=detailOnly?79:graded
   }else {
    values[key]=Math.max(1,Math.min(99,values[key]+low+Math.floor(3*random())))
    total+=values[key]
   }
  }
  summaryStats[summaryKeys[group]]=Math.round(total/groups[group].length)
 }
 const options=p.positions.flatMap(pos=>[...frames[pos]])
 const {id:playerId,baseStats,gradeBases79,normalizedName,enabled,portraitDirection,...identity}=p
 const overall={PRIME:97,ALL_STAR:94,VETERAN:91}[condition]+Math.floor(random()*3)
 return {...identity,overall,id,playerId,imageMode,condition,detailedStats,summaryStats,frameId:options[Math.floor(random()*options.length)],createdAt:new Date().toISOString(),path:playerId+'/'+id+'.jpg',direction:portraitDirection}
}
