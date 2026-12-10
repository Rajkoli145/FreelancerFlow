const { catchAsync } = require('../middleware/errorMiddleware');
const { NotFoundError } = require('../utils/errors');
const { createOwned, deleteOwned, getOwned, listOwned, updateOwned } = require('./store');

const roundHours = (value) => Math.round(value * 10) / 10;
const sum = (rows, field) => rows.reduce((total, row) => total + Number(row[field] || 0), 0);
const isPending = (invoice) => ['sent', 'partial', 'overdue', 'viewed'].includes(invoice.status);

const attachClient = (project, clients) => ({
  ...project,
  clientId: clients.find((client) => client._id === project.clientId) || project.clientId,
});

exports.createProject = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const client = await getOwned('clients', req.body.clientId, userId);
  if (!client) throw new NotFoundError('Client not found');
  const project = await createOwned('projects', userId, {
    status: 'active',
    ...req.body,
  });
  res.status(201).json({ success: true, data: project });
});

exports.getProjects = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const [projects, clients] = await Promise.all([
    listOwned('projects', userId), listOwned('clients', userId),
  ]);
  let filtered = projects;
  const clientId = req.query.client || req.query.clientId;
  if (clientId) filtered = filtered.filter((project) => project.clientId === clientId);
  if (req.query.status) {
    const status = String(req.query.status).toLowerCase().trim().replace(/[-\s]+/g, '_');
    filtered = filtered.filter((project) => project.status === status);
  }
  if (req.query.search) {
    const search = String(req.query.search).toLowerCase();
    filtered = filtered.filter((project) => project.title?.toLowerCase().includes(search));
  }
  const total = filtered.length;
  filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = parseInt(req.query.limit, 10);
  if (limit > 0) filtered = filtered.slice((page - 1) * limit, page * limit);
  res.json({
    success: true,
    data: filtered.map((project) => attachClient(project, clients)),
    total,
    page,
    totalPages: limit > 0 ? Math.max(1, Math.ceil(total / limit)) : 1,
  });
});

exports.getProjectById = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const project = await getOwned('projects', req.params.id, userId);
  if (!project) throw new NotFoundError('Project not found');
  const client = await getOwned('clients', project.clientId, userId);
  res.json({ success: true, data: attachClient(project, client ? [client] : []) });
});

exports.updateProject = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  if (req.body.clientId && !(await getOwned('clients', req.body.clientId, userId))) {
    throw new NotFoundError('Client not found');
  }
  const project = await updateOwned('projects', req.params.id, userId, req.body);
  if (!project) throw new NotFoundError('Project not found');
  res.json({ success: true, data: project });
});

exports.deleteProject = catchAsync(async (req, res) => {
  const project = await deleteOwned('projects', req.params.id, String(req.user._id));
  if (!project) throw new NotFoundError('Project not found');
  res.json({ success: true, message: 'Project deleted' });
});

exports.getProjectStats = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const [projects, logs] = await Promise.all([
    listOwned('projects', userId), listOwned('timelogs', userId),
  ]);
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);
  res.json({
    success: true,
    total: projects.length,
    active: projects.filter((project) => project.status === 'active').length,
    hoursThisMonth: roundHours(sum(logs.filter((log) => new Date(log.date) >= startOfMonth), 'hours')),
  });
});

exports.getProjectStatsById = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const project = await getOwned('projects', req.params.id, userId);
  if (!project) throw new NotFoundError('Project not found');
  const [allLogs, allInvoices] = await Promise.all([
    listOwned('timelogs', userId), listOwned('invoices', userId),
  ]);
  const logs = allLogs.filter((log) => log.projectId === project._id);
  const invoices = allInvoices.filter((invoice) => invoice.projectId === project._id);
  res.json({ success: true, data: {
    totalHours: roundHours(sum(logs, 'hours')),
    unbilledHours: roundHours(sum(logs.filter((log) => log.billable && !log.invoiced), 'hours')),
    totalBilled: sum(invoices, 'totalAmount'),
    totalPaid: sum(invoices, 'amountPaid'),
    pendingAmount: invoices.filter(isPending).reduce((total, invoice) => total + Math.max(0,
      Number(invoice.totalAmount || 0) - Number(invoice.amountPaid || 0)), 0),
  } });
});
