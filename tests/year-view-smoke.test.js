'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const html = fs.readFileSync('index.html', 'utf8');
const inline = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).find(s=>s.includes('function renderDashboard()'));
assert.ok(inline, 'Main application script exists');
const elements = new Map();
function element(id) {
  if (!elements.has(id)) elements.set(id, { id, value:'', innerHTML:'', textContent:'', style:{}, classList:{add(){},remove(){},contains(){return false;}}, setAttribute(){}, addEventListener(){}, querySelectorAll(){return [];} });
  return elements.get(id);
}
const document = {getElementById:element, querySelectorAll(){return [];}, querySelector(){return null;}, body:{classList:{add(){},remove(){},contains(){return false;}}}, addEventListener(){}};
const context = {console, document, location:{search:''}, localStorage:{getItem(){return null;},setItem(){}}, URLSearchParams, Intl, Date, Math, setTimeout(){}, clearTimeout(){}, requestAnimationFrame(){}, performance:{now(){return 0;}}, ArmabudYearAccounting:require('../year-accounting.js')};
context.window=context;
context.Chart=function(element,config){this.config=config;this.destroy=function(){};};
context.Chart.defaults={};
vm.createContext(context);
vm.runInContext(inline.replace("load().then(()=>navigate('dashboard'));",''),context);
vm.runInContext(`state={projects:[
  {id:'p1',name:'Перехідний',date:'2026-01-01',deadline:'2027-12-31',revenue:1000000,taxRate:6,advances:[{date:'2026-01-20',amount:400000},{date:'2027-01-20',amount:600000}],sections:[{cost:500000,paid:500000,payments:[{date:'2026-03-01',amount:200000},{date:'2027-03-01',amount:300000}]}]},
  {id:'bp',name:'БП',type:'БП',date:'2026-01-01',deadline:'2026-12-01',revenue:100,advances:[{date:'2026-01-01',amount:100}],sections:[]}
],executors:[],tasks:[{id:'t1',name:'Задача 2026',deadline:'2026-06-01'},{id:'t2',name:'Задача 2027',deadline:'2027-06-01'}],adminCosts:{'2026-01':5000,'2027-01':7000},partnerInvestments:{}};workYear=2026;`,context);
vm.runInContext('renderProjects();renderDashboard();renderEconomics();renderAdminCosts();renderTasksPage();renderCashflowCharts();',context);
assert.match(element('projects-grid').innerHTML,/Перехідний/);
assert.match(element('economics-content').innerHTML,/2026/);
assert.match(element('cf-gap-summary').innerHTML,/з них отримано/);
assert.match(element('all-tasks-table').innerHTML,/Задача 2026/);
assert.doesNotMatch(element('all-tasks-table').innerHTML,/Задача 2027/);
assert.equal(vm.runInContext("calcCashflow().forecast.reduce((s,r)=>s+r['Прихід'],0)",context),400000);
assert.equal(vm.runInContext("calcCashflow().history.reduce((s,r)=>s+r['Надходження від Замовників'],0)",context),400000);
vm.runInContext('workYear=2027;renderProjects();renderDashboard();renderEconomics();renderAdminCosts();renderTasksPage();',context);
assert.match(element('projects-grid').innerHTML,/Перехідний/);
assert.match(element('all-tasks-table').innerHTML,/Задача 2027/);
assert.doesNotMatch(element('all-tasks-table').innerHTML,/Задача 2026/);
assert.equal(vm.runInContext("calcCashflow().forecast.reduce((s,r)=>s+r['Прихід'],0)",context),600000);
assert.equal(vm.runInContext("calcCashflow().forecast.reduce((s,r)=>s+r['Виплати'],0)",context),307000);
context.prompt=(()=>{const answers=['100000','2026-05-01'];return()=>answers.shift();})();
vm.runInContext("state.projects[0].sections[0].paid=600000;curPid='p1';save=function(){};renderDetail=function(){};dateRecordedPayment(0);",context);
assert.equal(vm.runInContext('state.projects[0].sections[0].paid',context),600000,'Dating an old payment must not increase the paid total');
assert.equal(vm.runInContext('state.projects[0].sections[0].payments[2].amount',context),100000);
assert.equal(vm.runInContext("state.projects[0].sections[0].payments[2].date",context),'2026-05-01');
vm.runInContext('workYear=2035;renderDashboard();',context);
assert.match(element('dash-attention').innerHTML,/2035/);
console.log('Year views and cashflow smoke tests passed');
