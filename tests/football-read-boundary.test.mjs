import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

// Exercise the actual HTTP handler with an isolated authenticated client and
// a provider spy. No production user, credential, or upstream request is used.
const source=readFileSync(new URL('../supabase/functions/football-data/index.ts',import.meta.url),'utf8');
const handlerSource=source.slice(source.indexOf('Deno.serve(async request=>{')).replace('let user:any=','let user=').replace("Deno.env.get('SUPABASE_ANON_KEY')!","Deno.env.get('SUPABASE_ANON_KEY')");
function fixture({known=false,lookupError=false,loggedIn=true}={}){
 let handler,providerCalls=0;
 const query={select(){return this;},eq(){return this;},limit(){return this;},in(){return this;},order(){return this;},async maybeSingle(){return lookupError?{data:null,error:{code:'XX000'}}:{data:known?{competition:'Test registered league'}:null,error:null};}};
 const db={auth:{async getUser(){return {data:{user:loggedIn?{id:'fixture-user'}:null}};}},from:()=>query};
 const context={Request,Response,Error,Number,String,db,url:'https://example.supabase.co',serviceKey:'fixture-server-value',goalKey:'fixture-provider-value',season:'2026-2027',
  validId:v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v),
  safe:async()=>{providerCalls++;return {data:{standings:[]},error:null};},publicFootballPayload:x=>x,
  createClient:()=>({from:()=>({select(){return this;},async limit(){return {error:{code:'42501'}};}})}),
  Deno:{env:{get:()=>''},serve:fn=>{handler=fn;}}};
 vm.runInNewContext(handlerSource,context);
 return {request:body=>handler(new Request('https://example.supabase.co/functions/v1/football-data',{method:'POST',headers:{Authorization:'Bearer fixture-session','Content-Type':'application/json'},body:JSON.stringify(body)})),providerCalls:()=>providerCalls};
}
test('a signed-in fan cannot spend the provider quota on an unregistered competition',async()=>{
 const f=fixture(),r=await f.request({mode:'league-history',id:'arbitrary-unregistered-id'});
 assert.equal(r.status,400);assert.equal(f.providerCalls(),0);
});
test('a failed competition lookup cannot trigger a speculative provider request',async()=>{
 const f=fixture({lookupError:true}),r=await f.request({mode:'league-history',id:'known-format'});
 assert.equal(r.status,503);assert.equal(f.providerCalls(),0);
});
test('registered competitions remain readable and malformed season requests are rejected before the provider',async()=>{
 const f=fixture({known:true}),r=await f.request({mode:'league-history',id:'known-format',season:'2025/2026'});
 assert.equal(r.status,200);assert.equal(f.providerCalls(),1);
 const invalid=await f.request({mode:'league-history',id:'known-format',season:'2025/2099'});
 assert.equal(invalid.status,400);assert.equal(f.providerCalls(),1);
});
test('an invalid session cannot reach either registered or arbitrary provider reads',async()=>{
 const f=fixture({known:true,loggedIn:false}),r=await f.request({mode:'league-history',id:'known-format'});
 assert.equal(r.status,401);assert.equal(f.providerCalls(),0);
});
