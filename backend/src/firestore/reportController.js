const { catchAsync } = require('../middleware/errorMiddleware');
const { listOwned } = require('./store');

const round = (value) => Math.round((Number(value) || 0) * 100) / 100;
const sum = (rows, field) => rows.reduce((total, row) => total + Number(row[field] || 0), 0);
const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const unpaidStatuses = ['sent', 'partial', 'overdue', 'viewed'];
const amountDue = (invoice) => Math.max(0, Number(invoice.totalAmount || 0) - Number(invoice.amountPaid || 0));

const rangeFrom = (query, field) => {
  const start = query.startDate ? new Date(query.startDate) : null;
  const end = query.endDate ? new Date(query.endDate) : null;
  if (end) end.setHours(23, 59, 59, 999);
  return (row) => {
    const date = new Date(row[field]);
    if (start && date < start) return false;
    if (end && date > end) return false;
    return true;
  };
};

const groupBy = (rows, keyOf) => rows.reduce((groups, row) => {
  const key = keyOf(row);
  if (key === undefined || key === null || key === '') return groups;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(row);
  return groups;
}, new Map());

exports.getFinancialReport = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const [invoices, expenses] = await Promise.all([
    listOwned('invoices', userId), listOwned('expenses', userId),
  ]);
  const inRange = rangeFrom(req.query, 'createdAt');
  const expenseInRange = rangeFrom(req.query, 'date');

  const paid = invoices.filter((invoice) => invoice.status === 'paid' && inRange(invoice));
  const rangedExpenses = expenses.filter(expenseInRange);
  const outstanding = invoices.filter((invoice) => unpaidStatuses.includes(invoice.status));

  const revenue = round(sum(paid, 'amountPaid'));
  const totalExpenses = round(sum(rangedExpenses, 'amount'));
  const profit = round(revenue - totalExpenses);

  const monthly = new Map();
  paid.forEach((invoice) => {
    const date = new Date(invoice.createdAt);
    const key = `${date.getFullYear()}-${date.getMonth() + 1}`;
    const entry = monthly.get(key) || { year: date.getFullYear(), month: date.getMonth() + 1, revenue: 0, expenses: 0 };
    entry.revenue = round(entry.revenue + Number(invoice.amountPaid || 0));
    monthly.set(key, entry);
  });
  rangedExpenses.forEach((expense) => {
    const date = new Date(expense.date);
    const key = `${date.getFullYear()}-${date.getMonth() + 1}`;
    const entry = monthly.get(key) || { year: date.getFullYear(), month: date.getMonth() + 1, revenue: 0, expenses: 0 };
    entry.expenses = round(entry.expenses + Number(expense.amount || 0));
    monthly.set(key, entry);
  });

  const expenseByCategory = [...groupBy(rangedExpenses, (expense) => expense.category).entries()]
    .map(([category, rows]) => ({ _id: category, total: round(sum(rows, 'amount')), count: rows.length }))
    .sort((a, b) => b.total - a.total);

  res.json({
    success: true,
    data: {
      summary: {
        totalRevenue: revenue,
        totalExpenses,
        netProfit: profit,
        profitMargin: revenue > 0 ? parseFloat(((profit / revenue) * 100).toFixed(2)) : 0,
        invoiceCount: paid.length,
        expenseCount: rangedExpenses.length,
        taxDeductible: round(sum(rangedExpenses.filter((expense) => expense.taxDeductible), 'amount')),
        outstandingAmount: round(outstanding.reduce((total, invoice) => total + amountDue(invoice), 0)),
        outstandingCount: outstanding.length,
      },
      monthlyTrend: [...monthly.values()]
        .sort((a, b) => a.year - b.year || a.month - b.month)
        .map((entry) => ({
          month: monthNames[entry.month - 1],
          revenue: entry.revenue,
          expenses: entry.expenses,
          profit: round(entry.revenue - entry.expenses),
        })),
      expenseByCategory,
    },
  });
});

exports.getTimeReport = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const [allLogs, projects, clients] = await Promise.all([
    listOwned('timelogs', userId), listOwned('projects', userId), listOwned('clients', userId),
  ]);
  const inRange = rangeFrom(req.query, 'date');
  const logs = allLogs.filter(inRange)
    .filter((log) => !req.query.projectId || log.projectId === req.query.projectId)
    .filter((log) => !req.query.clientId || projects.some((project) => (
      project._id === log.projectId && project.clientId === req.query.clientId
    )));

  const totalHours = round(sum(logs, 'hours'));
  const billedHours = round(sum(logs.filter((log) => log.invoiced === true), 'hours'));
  const unbilledHours = round(sum(logs.filter((log) => log.invoiced !== true), 'hours'));

  const hoursByProject = [...groupBy(logs, (log) => log.projectId).entries()]
    .map(([projectId, rows]) => ({
      projectId,
      projectName: projects.find((project) => project._id === projectId)?.title || 'Unknown',
      hours: round(sum(rows, 'hours')),
      entries: rows.length,
    }))
    .sort((a, b) => b.hours - a.hours)
    .slice(0, 10);

  const withClient = logs.map((log) => ({
    log,
    clientId: projects.find((project) => project._id === log.projectId)?.clientId,
  }));
  const hoursByClient = [...groupBy(withClient, (row) => row.clientId).entries()]
    .map(([clientId, rows]) => ({
      clientId,
      clientName: clients.find((client) => client._id === clientId)?.name || 'Unknown',
      hours: round(sum(rows.map((row) => row.log), 'hours')),
      entries: rows.length,
    }))
    .sort((a, b) => b.hours - a.hours)
    .slice(0, 10);

  const daily = new Map();
  logs.forEach((log) => {
    const date = new Date(log.date);
    const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    const entry = daily.get(key) || {
      _id: { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() }, hours: 0,
    };
    entry.hours = round(entry.hours + Number(log.hours || 0));
    daily.set(key, entry);
  });

  res.json({
    success: true,
    data: {
      summary: {
        totalHours,
        totalEntries: logs.length,
        billedHours,
        unbilledHours,
        billablePercentage: totalHours > 0 ? ((billedHours / totalHours) * 100).toFixed(2) : 0,
      },
      hoursByProject,
      hoursByClient,
      dailyTrend: [...daily.values()]
        .sort((a, b) => a._id.year - b._id.year || a._id.month - b._id.month || a._id.day - b._id.day)
        .slice(0, 30),
    },
  });
});

exports.getClientReport = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const [invoices, projects, clients] = await Promise.all([
    listOwned('invoices', userId), listOwned('projects', userId), listOwned('clients', userId),
  ]);
  const inRange = rangeFrom(req.query, 'createdAt');
  const clientOf = (id) => clients.find((client) => client._id === id);

  const revenueByClient = [...groupBy(
    invoices.filter((invoice) => invoice.status === 'paid' && inRange(invoice)),
    (invoice) => invoice.clientId,
  ).entries()]
    .filter(([clientId]) => clientOf(clientId))
    .map(([clientId, rows]) => ({
      clientId,
      clientName: clientOf(clientId).name,
      company: clientOf(clientId).company,
      revenue: round(sum(rows, 'amountPaid')),
      invoiceCount: rows.length,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const outstandingByClient = [...groupBy(
    invoices.filter((invoice) => unpaidStatuses.includes(invoice.status)),
    (invoice) => invoice.clientId,
  ).entries()]
    .filter(([clientId]) => clientOf(clientId))
    .map(([clientId, rows]) => ({
      clientId,
      clientName: clientOf(clientId).name,
      company: clientOf(clientId).company,
      outstanding: round(rows.reduce((total, invoice) => total + amountDue(invoice), 0)),
      invoiceCount: rows.length,
    }))
    .sort((a, b) => b.outstanding - a.outstanding);

  const activeProjects = [...groupBy(
    projects.filter((project) => project.status === 'active'),
    (project) => project.clientId,
  ).entries()]
    .filter(([clientId]) => clientOf(clientId))
    .map(([clientId, rows]) => ({
      clientId,
      clientName: clientOf(clientId).name,
      projectCount: rows.length,
    }));

  res.json({ success: true, data: { revenueByClient, outstandingByClient, activeProjects } });
});

exports.getProjectReport = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const [projects, logs, invoices, expenses, clients] = await Promise.all([
    listOwned('projects', userId), listOwned('timelogs', userId), listOwned('invoices', userId),
    listOwned('expenses', userId), listOwned('clients', userId),
  ]);

  const projectReports = projects.map((project) => {
    const projectLogs = logs.filter((log) => log.projectId === project._id);
    const projectInvoices = invoices.filter((invoice) => invoice.projectId === project._id
      && invoice.status === 'paid');
    const projectExpenses = expenses.filter((expense) => expense.projectId === project._id);
    const hours = round(sum(projectLogs, 'hours'));
    const revenue = round(sum(projectInvoices, 'amountPaid'));
    const expenseTotal = round(sum(projectExpenses, 'amount'));
    const profit = round(revenue - expenseTotal);
    return {
      projectId: project._id,
      projectName: project.title,
      clientName: clients.find((client) => client._id === project.clientId)?.name || 'Unknown',
      status: project.status,
      hours,
      revenue,
      expenses: expenseTotal,
      profit,
      profitMargin: revenue > 0 ? ((profit / revenue) * 100).toFixed(2) : 0,
      effectiveHourlyRate: (hours > 0 ? revenue / hours : 0).toFixed(2),
    };
  }).sort((a, b) => b.profit - a.profit);

  res.json({
    success: true,
    data: {
      projects: projectReports,
      summary: {
        totalProjects: projectReports.length,
        profitableProjects: projectReports.filter((project) => project.profit > 0).length,
        totalRevenue: round(sum(projectReports, 'revenue')),
        totalExpenses: round(sum(projectReports, 'expenses')),
        totalProfit: round(sum(projectReports, 'profit')),
      },
    },
  });
});

exports.getTaxReport = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const currentYear = req.query.year ? parseInt(req.query.year, 10) : new Date().getFullYear();
  const [invoices, expenses] = await Promise.all([
    listOwned('invoices', userId), listOwned('expenses', userId),
  ]);
  const inYear = (value) => new Date(value).getFullYear() === currentYear;
  const paid = invoices.filter((invoice) => invoice.status === 'paid' && inYear(invoice.createdAt));
  const deductible = expenses.filter((expense) => expense.taxDeductible && inYear(expense.date));

  const deductibleExpenses = [...groupBy(deductible, (expense) => expense.category).entries()]
    .map(([category, rows]) => ({ _id: category, total: round(sum(rows, 'amount')), count: rows.length }))
    .sort((a, b) => b.total - a.total);
  const totalDeductions = round(deductibleExpenses.reduce((total, row) => total + row.total, 0));
  const grossIncome = round(sum(paid, 'amountPaid'));

  const monthly = new Map();
  paid.forEach((invoice) => {
    const month = new Date(invoice.createdAt).getMonth() + 1;
    monthly.set(month, round((monthly.get(month) || 0) + Number(invoice.amountPaid || 0)));
  });

  res.json({
    success: true,
    data: {
      year: currentYear,
      summary: {
        grossIncome,
        totalDeductions,
        taxableIncome: round(grossIncome - totalDeductions),
        taxCollected: round(sum(paid, 'taxAmount')),
      },
      deductibleExpenses,
      monthlyIncome: [...monthly.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([month, income]) => ({ month: monthNames[month - 1], income })),
    },
  });
});
