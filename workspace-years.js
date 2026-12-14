/* Workspace boundaries. This module only creates copies; it never writes data. */
(function (root) {
  'use strict';
  const FIRST_YEAR = 2026;
  function copy(value) {
    return JSON.parse(JSON.stringify(value));
  }
  function storagePath(year) {
    if (!Number.isInteger(year) || year < FIRST_YEAR || year > 2100) throw new RangeError('Invalid workspace year');
    return year === FIRST_YEAR ? '/data.json' : '/yearWorkspaces/' + year + '.json';
  }
  function makeEmptyWorkspace(executors) {
    return {projects: [], tasks: [], plans: [], tenders: [], adminCosts: {},
      adminImports: {}, adminBudgets: [], partnerInvestments: {},
      executors: copy(Array.isArray(executors) ? executors : [])};
  }
  function attachSharedExecutors(workspace, executors) {
    const result = copy(workspace || {});
    result.executors = copy(Array.isArray(executors) ? executors : []);
    return result;
  }
  function withoutSharedExecutors(workspace) {
    const result = copy(workspace);
    delete result.executors;
    return result;
  }
  const api = {FIRST_YEAR, storagePath, makeEmptyWorkspace, attachSharedExecutors, withoutSharedExecutors};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ArmabudWorkspaces = api;
})(typeof globalThis === 'undefined' ? this : globalThis);
