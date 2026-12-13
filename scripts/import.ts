import {readFileSync} from 'node:fs'
import {createClient} from '@supabase/supabase-js'
import {roster} from '../shared/schemas.ts'
const profiles=roster.parse(JSON.parse(readFileSync(process.argv[2],'utf8')))
if(process.argv.includes('--apply')){
 const db=createClient(process.env.SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY!)
 const {error}=await db.from('players').upsert(profiles.map(p=>({id:p.id,number:p.playerNumber,name_key:p.normalizedName,profile:p})),{onConflict:'id',defaultToNull:false})
 if(error) throw Error(error.code)
}
console.log('Validated',profiles.length,'profiles')
