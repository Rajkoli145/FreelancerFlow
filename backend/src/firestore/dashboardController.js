const { catchAsync } = require('../middleware/errorMiddleware');
const { listOwned } = require('./store');

const sum = (rows, field) => rows.reduce((total, row) => total + Number(row[field] || 0), 0);
const dateOf = (value) => new Date(value);

exports.getDashboardStats = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const [invoices, projects, logs, expenses, clients] = await Promise.all([
    listOwned('invoices', userId), listOwned('projects', userId),
    listOwned('timelogs', userId), listOwned('expenses', userId), listOwned('clients', userId),
  ]);
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const paid = invoices.filter((invoice) => invoice.status === 'paid');
  const thisMonth = sum(paid.filter((invoice) => dateOf(invoice.updatedAt) >= monthStart), 'amountPaid');
  const thisMonthExpenses = sum(expenses.filter((expense) => dateOf(expense.date) >= monthStart), 'amount');
  const earningsData = Array.from({ length: 6 }, (_, index) => {
    const month = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    return {
      month: month.toLocaleString('en', { month: 'short' }),
      amount: sum(paid.filter((invoice) => {
        const created = dateOf(invoice.createdAt);
        return created.getFullYear() === month.getFullYear() && created.getMonth() === month.getMonth();
      }), 'amountPaid'),
    };
  });
  const productivityData = Array.from({ length: 4 }, (_, index) => {
    const weekEnd = new Date(now);
    weekEnd.setDate(now.getDate() - (3 - index) * 7);
    weekEnd.setHours(23, 59, 59, 999);
    const weekStart = new Date(weekEnd);
    weekStart.setDate(weekEnd.getDate() - 6);
    weekStart.setHours(0, 0, 0, 0);
    return { week: `W${index + 1}`, hours: Math.round(sum(logs.filter((log) =>
      dateOf(log.date) >= weekStart && dateOf(log.date) <= weekEnd), 'hours') * 10) / 10 };
  });
  const recentInvoices = [...invoices].sort((a, b) => dateOf(b.createdAt) - dateOf(a.createdAt))
    .slice(0, 5).map((invoice) => ({ ...invoice,
      clientId: clients.find((client) => client._id === invoice.clientId) || invoice.clientId,
      projectId: projects.find((project) => project._id === invoice.projectId) || invoice.projectId }));
  const recentTimeLogs = [...logs].sort((a, b) => dateOf(b.date) - dateOf(a.date))
    .slice(0, 5).map((log) => ({ ...log,
      projectId: projects.find((project) => project._id === log.projectId) || log.projectId }));
  res.json({ success: true, data: {
    stats: {
      totalEarnings: sum(paid, 'amountPaid'), thisMonth,
      hoursLogged: Math.round(sum(logs.filter((log) => dateOf(log.date) >= monthStart), 'hours') * 10) / 10,
      pendingInvoices: invoices.filter((invoice) => ['sent', 'partial', 'overdue', 'viewed'].includes(invoice.status)).length,
      activeProjects: projects.filter((project) => project.status === 'active').length,
      expenses: thisMonthExpenses, netProfit: Math.round((thisMonth - thisMonthExpenses) * 100) / 100,
    },
    earningsData, productivityData, recentInvoices, recentTimeLogs,
  } });
});
