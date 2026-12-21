// Pure handler, shared by Cloudflare Pages and tests. Never log inquiry contents.
const services={job:'Oportunidad laboral',interview:'Entrevista',other:'Otro contacto profesional'};
const emailOK=v=>typeof v==='string'&&v.length<=254&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v)&&!/[\u0000-\u001f\u007f]/.test(v);
const json=(status,code,other={})=>new Response(JSON.stringify({code,...other}),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',
'strict-transport-security':'max-age=31536000',
'referrer-policy':'no-referrer',
'x-frame-options':'DENY',
'content-security-policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
'permissions-policy':'camera=(), microphone=(), geolocation=()'}});
const configured=e=>!!(e.TURNSTILE_SITE_KEY&&e.TURNSTILE_SECRET_KEY&&e.BREVO_API_KEY&&emailOK(e.CONTACT_FROM)&&emailOK(e.CONTACT_TO));
export function configResponse(env){return configured(env)?json(200,'ready',{siteKey:env.TURNSTILE_SITE_KEY}):json(503,'unavailable')}
async function readBody(request){
 const reader=request.body?.getReader();if(!reader)throw Error('body');
 const decoder=new TextDecoder('utf-8',{fatal:true});let size=0,raw='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16000){await reader.cancel();throw Error('size')}raw+=decoder.decode(value,{stream:true})}return JSON.parse(raw+decoder.decode())}finally{reader.releaseLock()}
}
export async function handleContact(request,env,fetcher=fetch){
 if(request.method!=='POST')return json(405,'method');
 const url=new URL(request.url);
 if(request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site')return json(403,'origin');
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return json(415,'type');
 if(Number(request.headers.get('content-length'))>16000)return json(413,'size');
 if(!configured(env))return json(503,'unavailable');
 let body;try{body=await readBody(request)}catch{return json(400,'invalid')}
 if(!body||Array.isArray(body)||typeof body!=='object')return json(400,'invalid');
 const {name,email,service,message,website,token}=body;
 if(website!==''||typeof name!=='string'||typeof message!=='string'||!emailOK(email)||typeof service!=='string'||!Object.hasOwn(services,service)||typeof token!=='string'||token.length<1||token.length>2048||name.trim().length<2||name.length>100||message.trim().length<10||message.length>3000||/[\u0000-\u001f\u007f]/.test(name)||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(message))return json(400,'invalid');
 try{
  // Distributed rate limiting through a private service binding.
  const ip=request.headers.get('cf-connecting-ip');
  if(!ip||!env.CONTACT_RATE_LIMITER)return json(503,'unavailable');

  const digest=await crypto.subtle.digest(
   'SHA-256',new TextEncoder().encode(ip)
  );
  const key=Array.from(new Uint8Array(digest),
   b=>b.toString(16).padStart(2,'0')).join('');

  const rate=await env.CONTACT_RATE_LIMITER.fetch(
   'https://rate-limiter.internal/check',{
    method:'POST',
    body:key
   }
  );

  if(rate.status===429)return json(429,'limit');
  if(rate.status!==204)return json(503,'unavailable');

  const verify=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:token}),signal:AbortSignal.timeout(8000)});
  if(!verify.ok)return json(503,'unavailable');
  const result=await verify.json();
  if(result.success!==true||result.hostname!==url.hostname||result.action!=='contact')return json(403,'challenge');
  // Fixed recipient and subject; sender is verified by Brevo. No open mail relay.
  const response=await fetcher('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'content-type':'application/json','accept':'application/json','api-key':env.BREVO_API_KEY},body:JSON.stringify({sender:{name:'Julio Augusto Braganza',email:env.CONTACT_FROM},to:[{email:env.CONTACT_TO}],replyTo:{email:email.trim(),name:name.trim()},subject:'Contacto laboral — Portfolio',textContent:'Nombre: '+name.trim()+'\nCorreo: '+email+'\nServicio: '+services[service]+'\n\n'+message.trim()}),signal:AbortSignal.timeout(10000)});
  if(response.status!==201)return json(response.status===429?429:502,response.status===429?'limit':'provider');
  const receipt=await response.json();
  if(typeof receipt.messageId!=='string'||!receipt.messageId)return json(502,'provider');
  return json(200,'accepted');
 }catch{return json(503,'unavailable')}
}
