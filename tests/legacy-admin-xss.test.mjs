import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {legacyAdminError} from '../public/admin-full/error-messages.mjs';

const html=readFileSync(new URL('../public/admin-full/index.html',import.meta.url),'utf8');
const moduleSource=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1].replace(/^import[^\n]+\n/gm,'');
// Benign local marker only: no production account, network request or token access.
const attack="'><img src=x onerror=globalThis.__4545_xss_test=1>";

function adminFixture(){
 const row={id:'a0104156-e739-4a19-bcb8-0446907af902',user_id:'7bacb527-d991-47dc-8d5f-66e6fc67c2c5',club_id:'8ad6ce40-1523-451b-857d-63ff1dbb70b9',name:attack,name_he:attack,display_name:attack,username:'fixture',title:attack,question:attack,line:attack,reason:attack,role_key:'moderator',role_name:attack,public_badge:attack,status:'pending'};
 const listeners=new Map(),edits=[],notifications=[];
 const main={innerHTML:'',addEventListener:(name,fn)=>listeners.set(name,fn),contains:()=>true};
 const query={select(){return this;},order(){return this;},eq(){return this;},async limit(){return {data:[row],error:null};}};
 const db={auth:{async getSession(){return {data:{session:null}};}},from:()=>query,rpc:async name=>({data:name==='admin_users'?[row]:{},error:null})};
 const context={URL,Map,Set,Promise,Error,legacyAdminError,window:{},createClient:()=>db,main,loginBtn:{},email:{},password:{},clubFilter:{value:''},nav:{querySelectorAll:()=>[]},document:{},setTimeout,console};
 vm.runInNewContext(moduleSource+'\nglobalThis.testAdmin={render,show,editAction};',context);
 for(const name of ['editClub','editMatch','editPlayer','editPoll','editChant','editWidget','editHistory','editCase','makeStaff'])context.window[name]=value=>edits.push({name,row:value});
 return {context,row,main,listeners,edits,notifications};
}

test('a quote-closing profile payload escapes the former inline-JSON handler but stays text in the current users table',async()=>{
 const s=adminFixture();
 const vulnerable=`<button onclick='makeStaff(${JSON.stringify(s.row)})'>Staff</button>`;
 assert.match(vulnerable,/'><img src=x onerror=globalThis\.__4545_xss_test=1>/,'Control fixture reaches the historical attribute-breaking sink');
 await s.context.testAdmin.render.users();
 assert.doesNotMatch(s.main.innerHTML,/<(?:img|svg|script)\b/i);
 assert.match(s.main.innerHTML,/&lt;img src=x onerror=/);
 assert.match(s.main.innerHTML,/data-row-edit="\d+"/);
 assert.doesNotMatch(s.main.innerHTML,/onclick=['"]makeStaff\(/);
});

test('all legacy row editors keep stored text out of executable HTML attributes',async()=>{
 const s=adminFixture();
 for(const page of ['clubs','matches','players','polls','chants','widget','history','moderation','users','staff']){
  await s.context.testAdmin.render[page]();
  assert.doesNotMatch(s.main.innerHTML,/<(?:img|svg|script)\b/i,page+' emitted active injected markup');
  assert.match(s.main.innerHTML,/data-row-edit="\d+"/,page+' lacks a safe row action');
  assert.ok(!s.main.innerHTML.includes(JSON.stringify(s.row)),page+' serialized raw row data into markup');
 }
});

test('safe delegated edit actions retain the original row data without evaluating its text',async()=>{
 const s=adminFixture();await s.context.testAdmin.render.users();
 const token=s.main.innerHTML.match(/data-row-edit="(\d+)"/)[1];
 let prevented=false;
 s.listeners.get('click')({target:{closest:()=>({dataset:{rowEdit:token}})},preventDefault:()=>{prevented=true;}});
 await Promise.resolve();await Promise.resolve();
 assert.equal(prevented,true);assert.equal(s.edits.length,1);assert.equal(s.edits[0].name,'makeStaff');
 assert.equal(s.edits[0].row,s.row);assert.equal(s.edits[0].row.display_name,attack);
 assert.equal(s.context.__4545_xss_test,undefined);
});

test('stale or unknown row action IDs cannot invoke an editor after changing pages',async()=>{
 const s=adminFixture();await s.context.testAdmin.render.users();
 const token=s.main.innerHTML.match(/data-row-edit="(\d+)"/)[1];
 await s.context.testAdmin.show('dashboard');
 for(const value of [token,'unknown'])s.listeners.get('click')({target:{closest:()=>({dataset:{rowEdit:value}})},preventDefault(){}});
 await Promise.resolve();await Promise.resolve();assert.equal(s.edits.length,0);
});
