import {frames,groups,summaryKeys} from './constants.ts'
import type {PlayerProfile} from './types.ts'
export function draw(p:PlayerProfile,id:string,imageMode:'AI'|'ORIGINAL',random=Math.random){
 const roll=random(), condition=roll<0.5?'PRIME':roll<0.9?'ALL_STAR':'VETERAN'
 const low={PRIME:1,ALL_STAR:-1,VETERAN:-3}[condition]
 const detailedStats=structuredClone(p.baseStats), summaryStats:Record<string,number>={}
 for(const group of Object.keys(groups) as (keyof typeof groups)[]){
  const values:Record<string,number>=detailedStats[group]
  for(const key of groups[group]) values[key]=Math.max(1,Math.min(99,values[key]+low+Math.floor(3*random())))
  summaryStats[summaryKeys[group]]=Math.round(Object.values(values).reduce((sum,n)=>sum+n,0)/3)
 }
 const options=p.positions.flatMap(pos=>[...frames[pos]])
 const {id:playerId,baseStats,normalizedName,enabled,portraitDirection,...identity}=p
 return {...identity,id,playerId,imageMode,condition,detailedStats,summaryStats,frameId:options[Math.floor(random()*options.length)],createdAt:new Date().toISOString(),path:playerId+'/'+id+'.jpg',direction:portraitDirection}
}
