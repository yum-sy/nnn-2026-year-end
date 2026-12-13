import {SignJWT,jwtVerify} from 'npm:jose@6'
export async function issue(id:string,secret:string){
 return await new SignJWT({}).setProtectedHeader({alg:'HS256'}).setSubject(id).setAudience('nnn-player').setIssuedAt().setExpirationTime('2h').sign(new TextEncoder().encode(secret))
}
export async function subject(header:string|null,secret:string){
 try{
  if(!header?.startsWith('Bearer '))throw Error()
  const {payload}=await jwtVerify(header.slice(7),new TextEncoder().encode(secret),{algorithms:['HS256'],audience:'nnn-player',requiredClaims:['sub','exp']})
  return payload.sub!
 }catch{throw Error('SESSION_EXPIRED')}
}
