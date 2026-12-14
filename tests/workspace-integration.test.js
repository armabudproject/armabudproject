'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
let script=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).find(s=>s.includes('async function switchWorkspaceYear'));
assert.ok(script);
script=script.replace("load().then(()=>{navigate('dashboard');if(workspaceRevision!==workspaceSavedRevision)flushWorkspace();}).finally(()=>{if(startupApp)startupApp.inert=false;});",'');
const original={projects:[{id:'old',name:'2026',revenue:1000000}],executors:[{id:'e1',name:'Ірина'}],tasks:[]};
const store={'/data.json':structuredClone(original),'/yearWorkspaces/2027.json':null};
const versions={'/data.json':1,'/yearWorkspaces/2027.json':1,'/data/executors.json':1};
let rejectWrites=false;
function firebasePrune(value){
  if(value==null)return null;
  if(Array.isArray(value)){const out=value.map(firebasePrune);return out.every(x=>x===null)?null:out;}
  if(typeof value==='object'){const out={};for(const [key,item] of Object.entries(value)){const next=firebasePrune(item);if(next!==null)out[key]=next;}return Object.keys(out).length?out:null;}
  return value;
}
function current(path){return path==='/data/executors.json'?store['/data.json'].executors:store[path];}
const fetch=async(url,options={})=>{
  const path=new URL(url).pathname;
  const method=options.method||'GET';
  if(method==='GET')return {ok:true,headers:{get:n=>n.toLowerCase()==='etag'?'v'+versions[path]:null},json:async()=>structuredClone(current(path))};
  if(rejectWrites||options.headers['if-match']!=='v'+versions[path])return {ok:false,status:412};
  const data=JSON.parse(options.body);
  const stored=firebasePrune(data);
  if(path==='/data/executors.json'){store['/data.json'].executors=stored;versions['/data.json']++;}else store[path]=stored;
  versions[path]++;
  return {ok:true,status:200,headers:{get:()=>null},json:async()=>structuredClone(data)};
};
const elements=new Map();
function element(id){if(!elements.has(id))elements.set(id,{value:'',disabled:false,innerHTML:'',textContent:'',style:{},classList:{add(){},remove(){},contains(){return false;}},setAttribute(){}});return elements.get(id);}
const app={inert:false};
const document={getElementById:element,querySelector:q=>q==='.app'?app:null,querySelectorAll:()=>[],body:{classList:{add(){},remove(){},contains(){return false;}}},addEventListener(){}};
const values=new Map();
const localStorage={getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
const alerts=[];
const context={document,localStorage,fetch,URL,URLSearchParams,Intl,Date,Math,JSON,console,location:{search:''},setTimeout:()=>1,clearTimeout(){},requestAnimationFrame(){},alert:x=>alerts.push(x),ArmabudWorkspaces:require('../workspace-years.js')};
context.window=context;context.addEventListener=()=>{};
vm.createContext(context);vm.runInContext(script,context);
vm.runInContext('navigate=function(){};closeModal=function(){};',context);
(async()=>{
  assert.equal(await vm.runInContext('load()',context),true);
  vm.runInContext('renderEconomics()',context);
  assert.match(element('economics-content').innerHTML,/прибутку \+1 млн грн/);
  await vm.runInContext("switchWorkspaceYear('2027')",context);
  assert.equal(vm.runInContext('state.projects.length',context),0);
  assert.equal(vm.runInContext('state.executors[0].name',context),'Ірина');
  vm.runInContext('renderEconomics()',context);
  assert.match(element('economics-content').innerHTML,/прибутку \+5 млн грн/);
  assert.match(element('economics-content').innerHTML,/Додайте проєкти/);
  vm.runInContext("state.projects.push({id:'calc',revenue:1000000,taxRate:0,sections:[{cost:500000}],advances:[]});renderEconomics()",context);
  assert.match(element('economics-content').innerHTML,/10[\s\u00a0\u202f]000[\s\u00a0\u202f]000/);
  vm.runInContext('state.projects=[]',context);
  vm.runInContext("state.projects.push({id:'new',name:'2027'});save()",context);
  assert.equal(await vm.runInContext('flushWorkspace()',context),true);
  assert.equal(store['/yearWorkspaces/2027.json'].projects[0].id,'new');
  assert.equal(store['/data.json'].projects[0].id,'old');
  assert.equal('executors' in store['/yearWorkspaces/2027.json'],false);
  vm.runInContext("state.executors[0].name='Оновлена';save()",context);
  assert.equal(await vm.runInContext('flushWorkspace()',context),true);
  assert.equal(store['/data.json'].executors[0].name,'Оновлена');
  await vm.runInContext("switchWorkspaceYear('2026')",context);
  assert.equal(vm.runInContext('state.projects[0].id',context),'old');
  assert.equal(vm.runInContext('state.executors[0].name',context),'Оновлена');
  vm.runInContext("state.projects[0].name='Після офлайн';save()",context);
  rejectWrites=true;
  assert.equal(await vm.runInContext('flushWorkspace()',context),false);
  rejectWrites=false;
  assert.equal(await vm.runInContext('load()',context),true);
  assert.equal(vm.runInContext('state.projects[0].name',context),'Після офлайн');
  assert.equal(await vm.runInContext('flushWorkspace()',context),true);
  assert.equal(store['/data.json'].projects[0].name,'Після офлайн');
  vm.runInContext("state.projects[0].name='Локально';save()",context);
  versions['/data.json']++;
  assert.equal(await vm.runInContext('flushWorkspace()',context),false);
  assert.equal(store['/data.json'].projects[0].name,'Після офлайн');
  await vm.runInContext("switchWorkspaceYear('2027')",context);
  assert.equal(vm.runInContext('workspaceYear',context),2026);
  assert.equal(vm.runInContext('state.projects[0].name',context),'Локально');
  assert.equal(localStorage.getItem('armabudproject_v2_dirty'),'1');
  assert.ok(alerts.length);
  console.log('Workspace integration checks passed');
})().catch(err=>{console.error(err);process.exitCode=1;});
