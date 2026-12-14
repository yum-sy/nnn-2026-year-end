import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import pg from 'pg'

// Actions supplies two disposable databases in a service container. Its server
// lifecycle is independent of Node's test workers and their process exit hooks.
export async function startDatabase(suite:'queue'|'http',localPort:number){
 const ciPort=process.env.NNN_CI_POSTGRES_PORT
 const port=ciPort?Number(ciPort):localPort
 const name=ciPort?'nnn_'+suite+'_test':'postgres'
 const password=ciPort?'nnn-ci-fixture-only':crypto.randomUUID()
 const connectionString='postgres://postgres:'+password+'@127.0.0.1:'+port+'/'+name
 let stopServer=async()=>{}
 if(!ciPort){
  const {default:EmbeddedPostgres}=await import('embedded-postgres')
  const dir=mkdtempSync(join(tmpdir(),'nnn-'+suite+'-'))
  const server=new EmbeddedPostgres({databaseDir:dir,port,user:'postgres',password,persistent:false,onLog:()=>{}})
  stopServer=async()=>{try{await server.stop()}finally{rmSync(dir,{recursive:true,force:true})}}
  try{await server.initialise();await server.start()}catch(error){await stopServer();throw error}
 }
 const pool=new pg.Pool({connectionString,max:18})
 const stop=async()=>{try{await pool.end()}finally{await stopServer()}}
 try{
  if(!ciPort)await pool.query('create role anon;create role authenticated;create role service_role bypassrls')
  return {pool,connectionString,stop}
 }catch(error){await stop();throw error}
}
