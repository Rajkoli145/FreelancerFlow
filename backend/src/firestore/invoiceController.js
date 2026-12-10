const fs = require('fs');
const { catchAsync } = require('../middleware/errorMiddleware');
const { NotFoundError, ValidationError } = require('../utils/errors');
const generateInvoicePDF = require('../utils/pdfGenerator');
const { createOwned, deleteOwned, getOwned, listOwned, updateOwned } = require('./store');
const { createNotification } = require('./notificationController');
const {
  financialsFor, lineItemSubtotal, normalizeItems, roundMoney, withDerivedFields,
} = require('./invoiceMath');

const updatableFields = ['items', 'issueDate', 'dueDate', 'taxRate', 'discountAmount',
  'lateFeeRate', 'lateFeeType', 'notes', 'status', 'currency'];

const invoiceNumberPrefix = () => `INV-${new Date().getFullYear()}-`;

// Derive the next number from the highest existing number for this user, the
// same way the Mongo helper did, so deletions never reuse a number.
const nextInvoiceNumber = async (userId) => {
  const prefix = invoiceNumberPrefix();
  const invoices = await listOwned('invoices', userId);
  const highest = invoices
    .map((invoice) => invoice.invoiceNumber)
    .filter((number) => typeof number === 'string' && number.startsWith(prefix))
    .map((number) => parseInt(number.slice(prefix.length), 10))
    .filter((number) => Number.isInteger(number))
    .reduce((max, number) => Math.max(max, number), 0);
  return `${prefix}${String(highest + 1).padStart(4, '0')}`;
};

const assertClient = async (clientId, userId) => {
  if (!clientId) throw new ValidationError('A client is required for an invoice');
  const client = await getOwned('clients', clientId, userId);
  if (!client) throw new NotFoundError('Client not found');
  return client;
};

const assertProject = async (projectId, clientId, userId) => {
  if (!projectId) return null;
  const project = await getOwned('projects', projectId, userId);
  if (!project) throw new NotFoundError('Project not found');
  if (project.clientId !== clientId) {
    throw new ValidationError('Project does not belong to the selected client');
  }
  return project;
};

const populate = (invoice, clients, projects) => withDerivedFields({
  ...invoice,
  clientId: clients.find((client) => client._id === invoice.clientId) || invoice.clientId,
  projectId: projects.find((project) => project._id === invoice.projectId) || invoice.projectId,
});

const lineItemsFromProject = async (project, userId) => {
  const logs = await listOwned('timelogs', userId);
  const unbilled = logs.filter((log) => log.projectId === project._id
    && log.billable && !log.invoiced);
  if (unbilled.length === 0) {
    throw new ValidationError('No unbilled time logs found for this project');
  }
  const rate = Number(project.hourlyRate) || 0;
  return normalizeItems(unbilled.map((log) => ({
    description: log.description,
    quantity: Number(log.hours) || 0,
    rate,
    amount: roundMoney((Number(log.hours) || 0) * rate),
    timeLogId: log._id,
  })));
};

exports.createInvoice = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const {
    clientId, projectId, items, issueDate, dueDate, taxRate, discountAmount,
    lateFeeRate, lateFeeType, notes,
  } = req.body;

  const client = await assertClient(clientId, userId);
  const project = await assertProject(projectId, clientId, userId);

  let invoiceItems;
  if (Array.isArray(items) && items.length > 0) {
    invoiceItems = normalizeItems(items);
  } else if (project) {
    invoiceItems = await lineItemsFromProject(project, userId);
  } else {
    throw new ValidationError('Either items or projectId with unbilled hours must be provided');
  }

  const invoiceNumber = await nextInvoiceNumber(userId);
  const now = new Date();
  const draft = {
    clientId,
    projectId: projectId || null,
    items: invoiceItems,
    subtotal: roundMoney(lineItemSubtotal(invoiceItems)),
    taxRate: Number(taxRate) || 0,
    discountAmount: Number(discountAmount) || 0,
    lateFeeRate: Number(lateFeeRate) || 0,
    lateFeeType: lateFeeType === 'fixed' ? 'fixed' : 'percentage',
    amountPaid: 0,
    currency: client.currency || 'INR',
    issueDate: issueDate ? new Date(issueDate) : now,
    dueDate: dueDate ? new Date(dueDate) : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
    invoiceNumber,
    notes,
    status: 'draft',
  };
  const invoice = await createOwned('invoices', userId, {
    ...draft, ...financialsFor(draft, now),
  });

  const timeLogIds = invoiceItems.map((item) => item.timeLogId).filter(Boolean);
  await Promise.all(timeLogIds.map((id) => updateOwned('timelogs', id, userId, {
    invoiced: true, invoiceId: invoice._id,
  })));

  res.status(201).json({ success: true, data: withDerivedFields(invoice) });
});

exports.getInvoices = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const [allInvoices, clients, projects, notifications] = await Promise.all([
    listOwned('invoices', userId),
    listOwned('clients', userId),
    listOwned('projects', userId),
    listOwned('notifications', userId),
  ]);
  const { clientId, projectId, status } = req.query;
  const invoices = allInvoices.filter((invoice) => (
    (!clientId || invoice.clientId === clientId)
    && (!projectId || invoice.projectId === projectId)
    && (!status || invoice.status === String(status).toLowerCase())
  )).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const now = new Date();
  await Promise.all(invoices
    .filter((invoice) => invoice.status !== 'paid' && new Date(invoice.dueDate) < now)
    .map(async (invoice) => {
      const alreadyNotified = notifications.some((notification) => (
        notification.type === 'invoice_overdue'
        && notification.relatedEntityType === 'Invoice'
        && notification.relatedEntityId === invoice._id
      ));
      if (alreadyNotified) return;
      const client = clients.find((row) => row._id === invoice.clientId);
      await createNotification(
        userId,
        'invoice_overdue',
        `Invoice ${invoice.invoiceNumber} is overdue`,
        `Payment from ${client?.name || 'Unknown Client'} is overdue. Due date was ${new Date(invoice.dueDate).toLocaleDateString()}.`,
        'Invoice',
        invoice._id,
      );
    }));

  res.json({ success: true, data: invoices.map((invoice) => populate(invoice, clients, projects)) });
});

exports.getInvoiceById = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const invoice = await getOwned('invoices', req.params.id, userId);
  if (!invoice) throw new NotFoundError('Invoice not found');
  const [client, project] = await Promise.all([
    getOwned('clients', invoice.clientId, userId),
    invoice.projectId ? getOwned('projects', invoice.projectId, userId) : null,
  ]);
  res.json({ success: true, data: populate(invoice, client ? [client] : [], project ? [project] : []) });
});

exports.markAsPaid = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const current = await getOwned('invoices', req.params.id, userId);
  if (!current) throw new NotFoundError('Invoice not found');
  const invoice = await updateOwned('invoices', req.params.id, userId, {
    amountPaid: Number(current.totalAmount) || 0,
    status: 'paid',
  });
  res.json({ success: true, data: withDerivedFields(invoice) });
});

exports.updateInvoice = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const current = await getOwned('invoices', req.params.id, userId);
  if (!current) throw new NotFoundError('Invoice not found');

  const changes = {};
  updatableFields.forEach((field) => {
    if (req.body[field] !== undefined) changes[field] = req.body[field];
  });
  if (Array.isArray(changes.items)) {
    changes.items = normalizeItems(changes.items);
    changes.subtotal = roundMoney(lineItemSubtotal(changes.items));
  }
  if (changes.issueDate) changes.issueDate = new Date(changes.issueDate);
  if (changes.dueDate) changes.dueDate = new Date(changes.dueDate);
  if (changes.lateFeeType && !['percentage', 'fixed'].includes(changes.lateFeeType)) {
    throw new ValidationError('Invalid late fee type');
  }

  const priced = financialsFor({ ...current, ...changes, subtotal: changes.subtotal ?? current.subtotal });
  const invoice = await updateOwned('invoices', req.params.id, userId, {
    ...changes,
    subtotal: priced.subtotal,
    taxRate: priced.taxRate,
    taxAmount: priced.taxAmount,
    discountAmount: priced.discountAmount,
    lateFeeAmount: priced.lateFeeAmount,
    totalAmount: priced.totalAmount,
    status: changes.status || priced.status,
  });
  res.json({ success: true, data: withDerivedFields(invoice) });
});

exports.deleteInvoice = catchAsync(async (req, res) => {
  const invoice = await deleteOwned('invoices', req.params.id, String(req.user._id));
  if (!invoice) throw new NotFoundError('Invoice not found');
  res.json({ success: true, message: 'Invoice deleted' });
});

exports.downloadInvoice = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const invoice = await getOwned('invoices', req.params.id, userId);
  if (!invoice) throw new NotFoundError('Invoice not found');
  const client = await getOwned('clients', invoice.clientId, userId);
  if (!client) throw new NotFoundError('Client not found for this invoice');
  const project = invoice.projectId ? await getOwned('projects', invoice.projectId, userId) : null;

  const filePath = await generateInvoicePDF(withDerivedFields(invoice), client, project);
  res.download(filePath, `invoice-${invoice.invoiceNumber || invoice._id}.pdf`, (error) => {
    fs.unlink(filePath, () => {});
    if (error && !res.headersSent) {
      res.status(500).json({ success: false, error: 'Failed to generate invoice PDF' });
    }
  });
});

exports.getInvoiceStats = catchAsync(async (req, res) => {
  const invoices = await listOwned('invoices', String(req.user._id));
  const result = {
    total: 0, draft: 0, sent: 0, viewed: 0, partial: 0, paid: 0, overdue: 0, cancelled: 0, urgent: 0,
  };
  invoices.forEach((invoice) => {
    if (result[invoice.status] !== undefined) result[invoice.status] += 1;
    result.total += 1;
  });
  result.urgent = result.overdue + result.partial;
  res.json({ success: true, data: result });
});
