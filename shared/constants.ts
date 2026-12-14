export const MAX_GENERATIONS = 5
export const groups = {
 shooting:['threePoint','midRange','freeThrow'], finishing:['layup','insideScoring','driving'],
 playmaking:['passing','ballHandling','courtVision'], defense:['perimeterDefense','steal','block'],
 rebounding:['offensiveRebound','defensiveRebound','boxOut'], physical:['speed','stamina','strength']
} as const
export const summaryKeys = {shooting:'SHO',finishing:'FIN',playmaking:'PLY',defense:'DEF',rebounding:'REB',physical:'PHY'} as const
export const frames = {PG:['PG_SAPPHIRE','PG_ELECTRIC'],SG:['SG_RUBY','SG_SOLAR'],SF:['SF_EMERALD','SF_AURORA'],PF:['PF_CRIMSON','PF_BRONZE'],C:['C_DIAMOND','C_OBSIDIAN']} as const
export const normalizeName = (s:string)=>s.trim().normalize('NFC')
