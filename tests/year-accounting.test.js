'use strict';
const assert = require('node:assert/strict');
const accounting = require('../year-accounting.js');

const project = {
  date: '2026-01-01', deadline: '2027-12-31', revenue: 1000000, taxRate: 6,
  advances: [{date: '2026-02-01', amount: 400000}, {date: '2027-02-01', amount: 600000}],
  sections: [{cost: 500000, payments: [{date: '2026-03-01', amount: 200000}, {date: '2027-03-01', amount: 300000}]}]
};
assert.equal(accounting.projectInYear(project, 2026), true);
assert.equal(accounting.projectInYear(project, 2027), true);
assert.equal(accounting.projectInYear(project, 2028), false);
assert.deepEqual(accounting.projectYear(project, 2026), {
  received: 400000, paid: 200000, receivedThroughYear: 400000, paidThroughYear: 200000,
  clientBalance: 600000, executorBalance: 300000
});
assert.deepEqual(accounting.projectYear(project, 2027), {
  received: 600000, paid: 300000, receivedThroughYear: 1000000, paidThroughYear: 500000,
  clientBalance: 0, executorBalance: 0
});
assert.equal(accounting.annualPnl(project, 2026).tax, 24000);
assert.equal(accounting.annualPnl(project, 2027).net, 264000);
assert.equal(accounting.projectInYear({...project, advances: [project.advances[0]]}, 2028), true);
assert.equal(accounting.projectInYear({date:'2026-01-01',deadline:'2026-12-31',revenue:500000,status:'done',advances:[],sections:[{cost:200000,paid:200000}]}, 2027), false);
assert.equal(accounting.projectInYear({date:'2026-01-01',revenue:500000,status:'active',advances:[],sections:[]}, 2027), false);
assert.equal(accounting.projectInYear({date:'2026-01-01',deadline:'2026-12-31',revenue:500000,status:'done',advances:[{date:'2026-02-01',amount:300000}],sections:[]}, 2027), true);
assert.equal(accounting.projectInYear({date:'2026-01-01',deadline:'2026-12-31',revenue:0,status:'done',sections:[{cost:200000,paid:200000}]}, 2027), false);
assert.equal(accounting.projectInYear({date:'2026-01-01',deadline:'2026-12-31',revenue:0,status:'done',sections:[{cost:200000,paid:100000,payments:[{date:'2026-02-01',amount:100000}]}]}, 2027), true);
assert.equal(accounting.projectInYear({date:'2026-01-01',deadline:'2026-12-31',expectedPaymentDate:'2027-01-15',revenue:500000}, 2027), true);
assert.equal(accounting.totalInYear([{date: '', amount: 100}, {date: '2026-01-01', amount: 50}], 2026), 50);
console.log('Year accounting tests passed');
