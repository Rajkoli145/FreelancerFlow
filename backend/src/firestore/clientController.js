const { catchAsync } = require('../middleware/errorMiddleware');
const { NotFoundError } = require('../utils/errors');
const { createOwned, deleteOwned, getOwned, listOwned, updateOwned } = require('./store');

const sum = (records, field) => records.reduce((total, record) => total + Number(record[field] || 0), 0);
const outstanding = (invoice) => Math.max(0, Number(invoice.totalAmount || 0) - Number(invoice.amountPaid || 0));

exports.createClient = catchAsync(async (req, res) => {
  const client = await createOwned('clients', String(req.user._id), {
    clientType: 'Individual',
    status: 'Active',
    currency: 'INR',
    ...req.body,
  });
  res.status(201).json({ success: true, data: client });
});

exports.getClients = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const [clients, invoices] = await Promise.all([
    listOwned('clients', userId), listOwned('invoices', userId),
  ]);
  const data = clients.map((client) => {
    const related = invoices.filter((invoice) => invoice.clientId === client._id);
    return {
      ...client,
      totalBilled: sum(related, 'totalAmount'),
      outstandingAmount: related.reduce((total, invoice) => total + outstanding(invoice), 0),
    };
  }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ success: true, data });
});

exports.getClientById = catchAsync(async (req, res) => {
  const client = await getOwned('clients', req.params.id, String(req.user._id));
  if (!client) throw new NotFoundError('Client not found');
  res.json({ success: true, data: client });
});

exports.updateClient = catchAsync(async (req, res) => {
  const client = await updateOwned('clients', req.params.id, String(req.user._id), req.body);
  if (!client) throw new NotFoundError('Client not found');
  res.json({ success: true, data: client });
});

exports.deleteClient = catchAsync(async (req, res) => {
  const client = await deleteOwned('clients', req.params.id, String(req.user._id));
  if (!client) throw new NotFoundError('Client not found');
  res.json({ success: true, message: 'Client deleted' });
});

exports.getAllClientsStats = catchAsync(async (req, res) => {
  const invoices = await listOwned('invoices', String(req.user._id));
  const outstandingAmount = invoices
    .filter((invoice) => invoice.status !== 'paid')
    .reduce((total, invoice) => total + outstanding(invoice), 0);
  res.json({ success: true, data: { outstandingAmount } });
});

exports.getClientStats = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const client = await getOwned('clients', req.params.id, userId);
  if (!client) throw new NotFoundError('Client not found');
  const [allProjects, allInvoices, allLogs] = await Promise.all([
    listOwned('projects', userId),
    listOwned('invoices', userId),
    listOwned('timelogs', userId),
  ]);
  const projects = allProjects.filter((project) => project.clientId === client._id);
  const invoices = allInvoices.filter((invoice) => invoice.clientId === client._id);
  const projectIds = new Set(projects.map((project) => project._id));
  const logs = allLogs.filter((log) => projectIds.has(log.projectId));
  const unpaid = invoices.filter((invoice) => ['sent', 'partial', 'overdue', 'viewed'].includes(invoice.status));
  res.json({ success: true, data: {
    totalProjects: projects.length,
    activeProjects: projects.filter((project) => project.status === 'active').length,
    totalInvoices: invoices.length,
    totalBilled: sum(invoices, 'totalAmount'),
    totalPaid: sum(invoices, 'amountPaid'),
    outstanding: unpaid.reduce((total, invoice) => total + outstanding(invoice), 0),
    totalHours: Math.round(sum(logs, 'hours') * 10) / 10,
    unbilledHours: Math.round(sum(logs.filter((log) => log.billable && !log.invoiced), 'hours') * 10) / 10,
  } });
});
