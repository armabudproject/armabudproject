'use strict';
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const test=require('node:test');
const source=fs.readFileSync('auth-client.js','utf8').replace(/\bimport\(/g,'mockImport(');
const email='data@armabudproject.com';
function setup(){
  const app={inert:false};const button={disabled:true,addEventListener(){}};const message={textContent:''};
  const classes=new Set(['auth-locked']);let observer,loads=0,signouts=0;
  const auth={currentUser:null};
  const sdk={getAuth:()=>auth,onAuthStateChanged:(_auth,callback)=>{observer=callback;},signOut:async()=>{signouts++;auth.currentUser=null;}};
  const context={document:{body:{classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)}},getElementById:id=>id==='auth-message'?message:button,querySelector:()=>app},
    mockImport:async url=>url.includes('firebase-app.js')?{initializeApp:x=>x}:sdk,
    location:{reload(){}},console};
  context.window=context;vm.createContext(context);vm.runInContext(source,context);
  return {app,button,classes,auth,api:context.ArmabudAuth,loads:()=>loads,signouts:()=>signouts,start:()=>context.ArmabudAuth.start(async()=>{loads++;}),emit:async candidate=>{auth.currentUser=candidate;await observer(candidate);}};
}
function user(address=email,verified=true,provider='google.com',claimsVerified=verified){
  return {email:address,emailVerified:verified,providerData:[{providerId:provider}],getIdTokenResult:async()=>({claims:{email:address,email_verified:claimsVerified},signInProvider:provider,token:'test-token'})};
}
test('unauthenticated, wrong account, unverified or wrong provider cannot unlock or get token',async()=>{
  for(const candidate of [null,user('other@example.com'),user(email,false),user(email,true,'password'),user(email,true,'google.com',false)]){
    const t=setup();await t.start();await t.emit(candidate);assert.equal(t.loads(),0);assert.ok(t.classes.has('auth-locked'));assert.equal(t.app.inert,true);await assert.rejects(t.api.token());
  }
});
test('verified owner receives token and can unlock only after authenticated loading',async()=>{
  const t=setup();await t.start();assert.ok(t.classes.has('auth-locked'));await t.emit(user());assert.equal(t.loads(),1);assert.equal(await t.api.token(),'test-token');assert.equal(t.classes.has('auth-locked'),false);await t.emit(null);assert.ok(t.classes.has('auth-locked'));await assert.rejects(t.api.token());
});
test('database rules have no public grants and restrict both workspace paths',()=>{
  const {rules}=JSON.parse(fs.readFileSync('database.rules.json','utf8'));
  assert.equal(rules['.read'],false);assert.equal(rules['.write'],false);
  for(const path of ['data','yearWorkspaces'])for(const action of ['.read','.write']){
    const condition=rules[path][action];assert.match(condition,/auth != null/);assert.ok(condition.includes(email));assert.match(condition,/email_verified == true/);assert.match(condition,/sign_in_provider == 'google.com'/);
  }
});
