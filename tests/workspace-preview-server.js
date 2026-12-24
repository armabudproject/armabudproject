'use strict';
// Local-only preview: the browser sees synthetic data and never contacts Firebase.
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const db={data:{projects:[{id:'old',name:'Тест 2026',revenue:100000,date:'2026-01-01',sections:[],advances:[]}],executors:[{id:'e1',name:'Тестовий виконавець'}],tasks:[]},yearWorkspaces:{}};
const versions={};
const clone=value=>JSON.parse(JSON.stringify(value));
function at(parts){let value=db;for(const part of parts)value=value&&value[part];return value===undefined?null:value;}
function write(parts,value){let parent=db;for(const part of parts.slice(0,-1))parent=parent[part]||(parent[part]={});parent[parts.at(-1)]=value;}
http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname.startsWith('/mockfb/')){
    const parts=url.pathname.slice('/mockfb/'.length).replace(/\.json$/,'').split('/');
    const key=parts.join('/'),etag=()=>`"${versions[key]||0}"`;
    res.setHeader('Content-Type','application/json');
    res.setHeader('Access-Control-Expose-Headers','ETag');
    if(req.method==='GET'){res.setHeader('ETag',etag());return res.end(JSON.stringify(at(parts)));}
    if(req.method==='PUT'){
      if(req.headers['if-match']!==etag()){res.statusCode=412;return res.end('{}');}
      let body='';req.on('data',chunk=>body+=chunk);return req.on('end',()=>{
        const value=JSON.parse(body);write(parts,value);versions[key]=(versions[key]||0)+1;
        if(key==='data/executors')versions.data=(versions.data||0)+1;
        res.end(JSON.stringify(value));
      });
    }
    res.statusCode=405;return res.end('{}');
  }
  if(url.pathname==='/auth-client.js'){
    res.setHeader('Content-Type','application/javascript');
    return res.end("window.ArmabudAuth={token:async()=> 'synthetic-token',start:async f=>{await f();document.body.classList.remove('auth-locked');document.querySelector('.app').inert=false},signOut:async()=>{}};");
  }
  const relative=url.pathname==='/'?'index.html':url.pathname.slice(1);
  if(relative.startsWith('.')||relative.includes('/.')){res.statusCode=403;return res.end();}
  const file=path.resolve(root,relative);
  if(!file.startsWith(root+path.sep)){res.statusCode=403;return res.end();}
  try{
    let data=fs.readFileSync(file);
    if(relative==='index.html')data=Buffer.from(data.toString().replace(/const FB_URL='[^']+';/,"const FB_URL='/mockfb';"));
    res.setHeader('Content-Type',relative.endsWith('.js')?'application/javascript':relative.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream');
    res.end(data);
  }catch(error){res.statusCode=404;res.end();}
}).listen(8766,'127.0.0.1',()=>console.log('Synthetic preview ready on 127.0.0.1:8766'));
