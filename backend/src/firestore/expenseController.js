const { catchAsync } = require('../middleware/errorMiddleware');
const { NotFoundError, ValidationError } = require('../utils/errors');
const { createOwned, deleteOwned, getOwned, listOwned, updateOwned } = require('./store');

const validCategories = new Set([
  'Software & Tools', 'Hardware & Equipment', 'Marketing & Advertising', 'Office Supplies',
  'Travel & Transportation', 'Meals & Entertainment', 'Professional Services',
  'Utilities & Internet', 'Training & Education', 'Subscriptions', 'Taxes & Fees', 'Other',
]);
const writableFields = ['clientId', 'projectId', 'category', 'description', 'amount', 'date',
  'paymentMethod', 'taxDeductible', 'notes', 'receiptUrl', 'status'];
const pickWritable = (body) => Object.fromEntries(writableFields
  .filter((field) => body[field] !== undefined)
  .map((field) => [field, body[field]]));

const validateExpense = async (data, userId, creating = false) => {
  if (creating || data.category !== undefined) {
    if (!validCategories.has(data.category)) throw new ValidationError('Invalid expense category');
  }
  if (creating || data.description !== undefined) {
    if (!String(data.description || '').trim()) throw new ValidationError('Description is required');
  }
  if (creating || data.amount !== undefined) {
    if (!(Number(data.amount) >= 0)) throw new ValidationError('Amount must be non-negative');
  }
  if (data.clientId && !(await getOwned('clients', data.clientId, userId))) {
    throw new NotFoundError('Client not found');
  }
  if (data.projectId && !(await getOwned('projects', data.projectId, userId))) {
    throw new NotFoundError('Project not found');
  }
  if (data.date !== undefined) {
    data.date = new Date(data.date);
    if (Number.isNaN(data.date.getTime())) throw new ValidationError('Invalid expense date');
  }
};

const populate = (expense, clients, projects) => ({
  ...expense,
  clientId: clients.find((client) => client._id === expense.clientId) || expense.clientId,
  projectId: projects.find((project) => project._id === expense.projectId) || expense.projectId,
});

exports.createExpense = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const data = pickWritable(req.body);
  await validateExpense(data, userId, true);
  const expense = await createOwned('expenses', userId, {
    paymentMethod: 'Other', taxDeductible: true, status: 'approved', date: new Date(), ...data,
  });
  const [clients, projects] = await Promise.all([
    listOwned('clients', userId), listOwned('projects', userId),
  ]);
  res.status(201).json({ success: true, data: populate(expense, clients, projects) });
});

exports.getExpenses = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const [expenses, clients, projects] = await Promise.all([
    listOwned('expenses', userId), listOwned('clients', userId), listOwned('projects', userId),
  ]);
  const { category, clientId, projectId, startDate, endDate, taxDeductible } = req.query;
  const filtered = expenses.filter((expense) => (
    (!category || expense.category === category)
    && (!clientId || expense.clientId === clientId)
    && (!projectId || expense.projectId === projectId)
    && (taxDeductible === undefined || expense.taxDeductible === (taxDeductible === 'true'))
    && (!startDate || new Date(expense.date) >= new Date(startDate))
    && (!endDate || new Date(expense.date) <= new Date(endDate))
  )).sort((a, b) => new Date(b.date) - new Date(a.date));
  res.json({ success: true, data: filtered.map((expense) => populate(expense, clients, projects)) });
});

exports.getExpenseById = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const expense = await getOwned('expenses', req.params.id, userId);
  if (!expense) throw new NotFoundError('Expense not found');
  const [clients, projects] = await Promise.all([
    listOwned('clients', userId), listOwned('projects', userId),
  ]);
  res.json({ success: true, data: populate(expense, clients, projects) });
});

exports.updateExpense = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const data = pickWritable(req.body);
  await validateExpense(data, userId);
  const expense = await updateOwned('expenses', req.params.id, userId, data);
  if (!expense) throw new NotFoundError('Expense not found');
  const [clients, projects] = await Promise.all([
    listOwned('clients', userId), listOwned('projects', userId),
  ]);
  res.json({ success: true, data: populate(expense, clients, projects) });
});

exports.deleteExpense = catchAsync(async (req, res) => {
  const expense = await deleteOwned('expenses', req.params.id, String(req.user._id));
  if (!expense) throw new NotFoundError('Expense not found');
  res.json({ success: true, message: 'Expense deleted successfully' });
});

exports.getExpenseStats = catchAsync(async (req, res) => {
  const expenses = await listOwned('expenses', String(req.user._id));
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  const total = (rows) => rows.reduce((value, row) => value + Number(row.amount || 0), 0);
  const categories = new Map();
  const months = new Map();
  for (const expense of expenses) {
    const category = categories.get(expense.category) || { _id: expense.category, total: 0, count: 0 };
    category.total += Number(expense.amount || 0);
    category.count += 1;
    categories.set(expense.category, category);
    const date = new Date(expense.date);
    if (date >= sixMonthsAgo) {
      const key = `${date.getFullYear()}-${date.getMonth()}`;
      const month = months.get(key) || { date, expenses: 0, count: 0 };
      month.expenses += Number(expense.amount || 0);
      month.count += 1;
      months.set(key, month);
    }
  }
  res.json({ success: true, data: {
    totalExpenses: total(expenses),
    thisMonth: total(expenses.filter((expense) => new Date(expense.date) >= startOfMonth)),
    taxDeductible: total(expenses.filter((expense) => expense.taxDeductible)),
    byCategory: [...categories.values()].sort((a, b) => b.total - a.total),
    monthlyTrend: [...months.values()].sort((a, b) => a.date - b.date)
      .map((item) => ({ month: item.date.toLocaleString('en', { month: 'short' }),
        expenses: item.expenses, count: item.count })),
  } });
});
