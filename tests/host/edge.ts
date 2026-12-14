// Test-only entry point. The Deno process itself can access only loopback.
const base=Deno.env.get('TEST_GATEWAY')!
const realFetch=globalThis.fetch
globalThis.fetch=(input,init)=>input==='https://api.openai.com/v1/images/edits'
 ? realFetch(base+'/fixture/image',init) : realFetch(input,init)
const serve=Deno.serve.bind(Deno)
Deno.serve=((handler: Deno.ServeHandler<Deno.NetAddr>)=>serve({
 hostname:'127.0.0.1', port:Number(Deno.env.get('TEST_EDGE_PORT')),
 onListen(){console.log('fixture-ready')}
},handler)) as typeof Deno.serve
if(Deno.args[0]==='worker')await import('../../supabase/functions/worker/index.ts')
else await import('../../supabase/functions/api/index.ts')
