import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handleContact,configResponse} from '../server/contact.mjs';
const env={CONTACT_RATE_LIMITER:{fetch:async()=>new Response(null,{status:204})},TURNSTILE_SITE_KEY:'public',TURNSTILE_SECRET_KEY:'secret',BREVO_API_KEY:'private',CONTACT_FROM:'sender@example.org',CONTACT_TO:'owner@example.org'};
const form={name:'Test Visitor',email:'visitor@example.org',service:'job',message:'A genuine sample inquiry',website:'',token:'sample'};
const request=(body=form,headers={},method='POST')=>new Request('https://example.org/api/contact',{method,headers:{'cf-connecting-ip':'192.0.2.10',origin:'https://example.org','content-type':'application/json',...headers},...(method==='POST'?{body:JSON.stringify(body)}:{})});
const verified={success:true,hostname:'example.org',action:'contact'};
function fake(result=verified,status=201){const calls=[];return {calls,fetch:async(url,options)=>{calls.push({url,options});return calls.length===1?Response.json(result):Response.json({messageId:'sample-receipt'},{status})}}}
test('config whitelists the public key only and fails closed',async()=>{assert.deepEqual(await configResponse(env).json(),{code:'ready',siteKey:'public'});assert.equal(configResponse({}).status,503)});
test('validity, same origin and content type',async()=>{const f=fake();for(const r of [request(form,{},'GET'),request(form,{origin:'https://other.org'}),request(form,{'content-type':'text/plain'}),request({...form,email:'bad'}),request({...form,website:'spam'}),request({...form,service:'constructor'}),request({...form,name:'bad\nname'}),request({...form,token:''}),request({...form,message:'x'.repeat(20000)})])assert.ok((await handleContact(r,env,f.fetch)).status>=400);assert.equal(f.calls.length,0)});
test('missing credentials prevent sending',async()=>{const f=fake();assert.equal((await handleContact(request(),{},f.fetch)).status,503);assert.equal(f.calls.length,0)});
test('challenge failure or wrong hostname/action never sends',async()=>{for(const v of [{success:false},{...verified,hostname:'other.org'},{...verified,action:'other'}]){const f=fake(v);assert.equal((await handleContact(request(),env,f.fetch)).status,403);assert.equal(f.calls.length,1)}});
test('valid request sends to fixed recipient, plaintext, Reply-To visitor',async()=>{const f=fake();const r=await handleContact(request({...form,to:'attacker@example.org',message:'<b>test plaintext</b>'}),env,f.fetch);assert.equal(r.status,200);assert.equal((await r.json()).code,'accepted');const sent=JSON.parse(f.calls[1].options.body);assert.equal(sent.to[0].email,env.CONTACT_TO);assert.equal(sent.sender.email,env.CONTACT_FROM);assert.equal(sent.replyTo.email,form.email);assert.ok(sent.textContent.includes('<b>test plaintext</b>'));assert.equal(sent.htmlContent,undefined)});
test('provider rejection, rate limit and outage never claim success',async()=>{for(const status of [400,429,500]){const f=fake(verified,status);assert.notEqual((await handleContact(request(),env,f.fetch)).status,200)}assert.equal((await handleContact(request(),env,async()=>{throw Error('offline')})).status,503)});


test('API security headers are present', async () => {
 const responses = [
  configResponse(env),
  configResponse({}),
  await handleContact(request(),env,fake().fetch),
  await handleContact(request(form,{origin:'https://other.org'}),env,fake().fetch)
 ];
 for(const r of responses){
  assert.equal(r.headers.get('cache-control'),'no-store');
  assert.equal(r.headers.get('x-content-type-options'),'nosniff');
  assert.equal(r.headers.get('strict-transport-security'),'max-age=31536000');
  assert.equal(r.headers.get('x-frame-options'),'DENY');
  assert.equal(r.headers.get('referrer-policy'),'no-referrer');
  assert.ok(r.headers.get('content-security-policy').includes("default-src 'none'"));
  assert.ok(r.headers.get('permissions-policy').includes('camera=()'));
 }
});

test('cross-origin preflight is rejected', async () => {
 const f=fake();
 const r=await handleContact(request(form,{
  origin:'https://other.org',
  'access-control-request-method':'POST'
 },'OPTIONS'),env,f.fetch);
 assert.equal(r.status,405);
 assert.equal(r.headers.get('access-control-allow-origin'),null);
 assert.equal(f.calls.length,0);
});

test('cross-site requests cannot trigger external services', async () => {
 const f=fake();
 const r=await handleContact(request(form,{
  'sec-fetch-site':'cross-site'
 }),env,f.fetch);
 assert.equal(r.status,403);
 assert.equal(f.calls.length,0);
});

test('API responses do not grant cross-origin access', async () => {
 const responses=[
  configResponse(env),
  await handleContact(request(),env,fake().fetch)
 ];
 for(const r of responses){
  assert.equal(r.headers.get('access-control-allow-origin'),null);
  assert.equal(r.headers.get('access-control-allow-credentials'),null);
 }
});


test('rate limiter receives hashed IP before verification',async()=>{
 const f=fake();
 let calls=0;
 const e={...env,CONTACT_RATE_LIMITER:{
  fetch:async(url,options)=>{
   calls++;
   assert.equal(f.calls.length,0);
   assert.equal(options.method,'POST');
   assert.match(options.body,/^[a-f0-9]{64}$/);
   assert.notEqual(options.body,'192.0.2.10');
   return new Response(null,{status:204});
  }
 }};
 const r=await handleContact(request(),e,f.fetch);
 assert.equal(r.status,200);
 assert.equal(calls,1);
});

test('rate limit rejection prevents external requests',async()=>{
 const f=fake();
 const e={...env,CONTACT_RATE_LIMITER:{
  fetch:async()=>new Response(null,{status:429})
 }};
 const r=await handleContact(request(),e,f.fetch);
 assert.equal(r.status,429);
 assert.equal((await r.json()).code,'limit');
 assert.equal(f.calls.length,0);
});

test('missing rate limiter fails closed',async()=>{
 const f=fake();
 const e={...env,CONTACT_RATE_LIMITER:undefined};
 const r=await handleContact(request(),e,f.fetch);
 assert.equal(r.status,503);
 assert.equal(f.calls.length,0);
});

test('rate limiter outage fails closed',async()=>{
 const f=fake();
 const e={...env,CONTACT_RATE_LIMITER:{
  fetch:async()=>{throw Error('offline')}
 }};
 const r=await handleContact(request(),e,f.fetch);
 assert.equal(r.status,503);
 assert.equal(f.calls.length,0);
});

test('missing client IP fails closed',async()=>{
 const f=fake();
 const r=request();
 r.headers.delete('cf-connecting-ip');
 assert.equal((await handleContact(r,env,f.fetch)).status,503);
 assert.equal(f.calls.length,0);
});

test('unexpected rate limiter response fails closed',async()=>{
 const f=fake();
 const e={...env,CONTACT_RATE_LIMITER:{
  fetch:async()=>new Response(null,{status:500})
 }};
 assert.equal((await handleContact(request(),e,f.fetch)).status,503);
 assert.equal(f.calls.length,0);
});
