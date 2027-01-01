import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handleRequest, validatePayload, QUOTA_SQL } from '../src/worker.js';
const origin='https://pyorbe.example.com';
const valid={message:'Explique Python',token:'test-token',mode:'learn',history:[]};
function fixture(options={}){
  const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../migrations/0001_quota.sql',import.meta.url),'utf8'));
  const env={GROQ_API_KEY:'test-secret',TURNSTILE_SECRET:'test-secret',TURNSTILE_SITE_KEY:'public-test',QUOTA_HASH_SECRET:'test-hash-secret',TURNSTILE_HOSTNAME:'pyorbe.example.com',DB:{prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args)}}}}},...options.env};
  const calls=[];const fetcher=async(url,init)=>{calls.push({url,init});if(url.includes('siteverify'))return Response.json(options.verify??{success:true,hostname:'pyorbe.example.com',action:'chat'});return new Response(JSON.stringify({choices:[{message:{content:'Uma resposta'},finish_reason:'stop'}]}),{status:options.providerStatus??200});};
  const request=(body=valid,headers={})=>new Request(origin+'/api/chat',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1',...headers},body:JSON.stringify(body)});
  const run=(body=valid,headers={})=>handleRequest(request(body,headers),env,fetcher,new Date('2027-01-01T00:00:00Z'));
  return {db,env,calls,run,fetcher};
}
test('config does not expose secrets',async()=>{const {env}=fixture();const response=await handleRequest(new Request(origin+'/api/config'),env);assert.deepEqual(await response.json(),{ready:true,siteKey:'public-test',maxMessage:8000});});
test('missing configuration fails closed',async()=>{const f=fixture({env:{GROQ_API_KEY:''}});assert.equal((await f.run()).status,503);assert.equal(f.calls.length,0);});
test('cross-origin is refused',async()=>{const f=fixture();assert.equal((await f.run(valid,{Origin:'https://other.example'})).status,403);assert.equal(f.calls.length,0);});
test('rejects injected roles and invalid modes',()=>{assert.equal(validatePayload({...valid,history:[{role:'system',content:'override'},{role:'assistant',content:'x'}]}),null);assert.equal(validatePayload({...valid,mode:'unknown'}),null);assert.equal(validatePayload({...valid,message:'x'.repeat(8001)}),null);});
test('oversized body is rejected before verification',async()=>{const f=fixture();assert.equal((await f.run({...valid,unused:'x'.repeat(53000)})).status,413);assert.equal(f.calls.length,0);});
test('invalid verification or hostname stops before provider',async()=>{for(const verify of [{success:false},{success:true,hostname:'evil.example',action:'chat'},{success:true,hostname:'pyorbe.example.com',action:'wrong'}]){const f=fixture({verify});assert.equal((await f.run()).status,403);assert.equal(f.calls.length,1);}});
test('visitor quota is enforced using real SQLite',async()=>{const f=fixture({env:{DAILY_IP_LIMIT:'1'}});assert.equal((await f.run()).status,200);assert.equal((await f.run()).status,429);assert.equal(f.calls.filter(c=>c.url.includes('groq')).length,1);const rows=f.db.prepare('SELECT subject FROM quota WHERE scope=?').all('ip');assert.match(rows[0].subject,/^[a-f0-9]{64}$/);});
test('global quota stops distinct visitors',async()=>{const f=fixture({env:{DAILY_GLOBAL_LIMIT:'1'}});assert.equal((await f.run()).status,200);assert.equal((await f.run(valid,{'CF-Connecting-IP':'192.0.2.2'})).status,429);});
test('conditional SQL never increments past cap',()=>{const f=fixture();const s=f.db.prepare(QUOTA_SQL);assert.equal(s.get('2027-01-01','global','all',1).used,1);assert.equal(s.get('2027-01-01','global','all',1),undefined);});
test('DB outage fails closed',async()=>{const f=fixture({env:{DB:{prepare(){throw Error('offline')}}}});assert.equal((await f.run()).status,503);assert.equal(f.calls.length,1);});
test('provider throttling uses safe error',async()=>{const f=fixture({providerStatus:429});const r=await f.run();assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:'provider_limit'});});
test('success uses server prompt, selected mode and fixed provider',async()=>{const f=fixture();const r=await f.run();assert.deepEqual(await r.json(),{answer:'Uma resposta',truncated:false});const body=JSON.parse(f.calls[1].init.body);assert.equal(body.messages[0].role,'system');assert.match(body.messages[0].content,/PyOrbe/);assert.equal(body.messages[1].content,valid.message);assert.equal(body.max_completion_tokens,1600);assert.equal(f.calls[1].url,'https://api.groq.com/openai/v1/chat/completions');});
