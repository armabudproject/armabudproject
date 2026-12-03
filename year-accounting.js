/* Pure helpers for the year-specific view. This module does not mutate saved data. */
(function (root) {
  'use strict';
  function yearOf(date) {
    const match = /^(\d{4})-\d{2}-\d{2}$/.exec(String(date || ''));
    return match ? Number(match[1]) : null;
  }
  function amount(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
  }
  function totalInYear(records, year) {
    return (Array.isArray(records) ? records : []).reduce((sum, record) =>
      sum + (yearOf(record.date) === year ? amount(record.amount) : 0), 0);
  }
  function projectInYear(project, year) {
    const start = yearOf(project.date);
    const end = yearOf(project.deadline);
    const dated = [project.date, project.deadline, project.expectedPaymentDate];
    (project.advances || []).forEach(item => dated.push(item.date));
    (project.sections || []).forEach(section => {
      dated.push(section.plannedPayDate, section.deadline, section.startDate);
      (section.payments || []).forEach(payment => dated.push(payment.date));
    });
    if (dated.some(date => yearOf(date) === year)) return true;
    if (start !== null && end !== null && start <= year && year <= end) return true;
    if (start !== null && start < year) {
      const advances = Array.isArray(project.advances) ? project.advances : [];
      const prior = projectYear(project, year - 1);
      // A positive balance is evidence of a carry-over only if there is a
      // dated payment history. Missing historical data is not a debt.
      const hasDatedReceipt = advances.some(item => yearOf(item.date) !== null);
      const unpaidClient = hasDatedReceipt && prior.clientBalance > 0;
      const unpaidExecutor = (project.sections || []).some(section => {
        const payments = Array.isArray(section.payments) ? section.payments : [];
        const dated = payments.filter(payment => yearOf(payment.date) !== null);
        const logged = dated.reduce((sum, payment) => sum + amount(payment.amount), 0);
        // An aggregate paid amount that is not backed by dated payments
        // cannot be placed in any particular year.
        const reconciled = Math.abs(logged - amount(section.paid)) < 0.005;
        const paidBefore = dated.reduce((sum, payment) => sum + (yearOf(payment.date) < year ? amount(payment.amount) : 0), 0);
        return dated.length > 0 && reconciled && amount(section.cost) - paidBefore > 0;
      });
      if (unpaidClient || unpaidExecutor) return true;
    }
    return false;
  }
  function projectYear(project, year) {
    const sections = Array.isArray(project.sections) ? project.sections : [];
    const advances = Array.isArray(project.advances) ? project.advances : [];
    const received = totalInYear(advances, year);
    const paid = sections.reduce((sum, section) => sum + totalInYear(section.payments, year), 0);
    const receivedThroughYear = advances.reduce((sum, record) => {
      const dateYear = yearOf(record.date);
      return sum + (dateYear !== null && dateYear <= year ? amount(record.amount) : 0);
    }, 0);
    const paidThroughYear = sections.reduce((sum, section) => sum +
      (section.payments || []).reduce((sectionSum, payment) => {
        const paymentYear = yearOf(payment.date);
        return sectionSum + (paymentYear !== null && paymentYear <= year ? amount(payment.amount) : 0);
      }, 0), 0);
    const contractCosts = sections.reduce((sum, section) => sum + amount(section.cost), 0);
    return { received, paid, receivedThroughYear, paidThroughYear,
      clientBalance: amount(project.revenue) - receivedThroughYear,
      executorBalance: contractCosts - paidThroughYear };
  }
  function annualPnl(project, year) {
    const entry = projectYear(project, year);
    const rate = project.taxRate === '' || project.taxRate == null || !Number.isFinite(Number(project.taxRate)) ? 6 : Number(project.taxRate);
    const tax = entry.received * rate / 100;
    const net = entry.received - tax - entry.paid;
    return { rev: entry.received, adv: entry.received, paid: entry.paid,
      costs: entry.paid, extra: 0, totalCosts: entry.paid, tax, taxRate: rate,
      net, margin: entry.received ? Math.round(net / entry.received * 100) : 0,
      remaining: entry.clientBalance, toPay: entry.executorBalance };
  }
  function missingDates(project) {
    const warnings=[];
    if (!yearOf(project.date)) warnings.push('дата договору');
    if ((project.advances||[]).some(payment=>!yearOf(payment.date))) warnings.push('оплата замовника без дати');
    if ((project.sections||[]).some(section=>{
      const payments=Array.isArray(section.payments)?section.payments:[];
      const logged=payments.reduce((sum,payment)=>sum+amount(payment.amount),0);
      return payments.some(payment=>!yearOf(payment.date)) || Math.abs(amount(section.paid)-logged)>0.005;
    })) warnings.push('виплати виконавцям без датованої історії');
    if (amount(project.costExpertise)||amount(project.costPrint)||amount(project.costOther)) warnings.push('додаткові витрати без дати');
    return warnings;
  }
  const api = { yearOf, totalInYear, projectInYear, projectYear, annualPnl, missingDates };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ArmabudYearAccounting = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
