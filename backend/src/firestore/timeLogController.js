const { catchAsync } = require('../middleware/errorMiddleware');
const { NotFoundError, ValidationError } = require('../utils/errors');
const { createOwned, deleteOwned, getOwned, listOwned, updateOwned } = require('./store');

const writableFields = ['projectId', 'hours', 'description', 'notes', 'date', 'billable'];
const pickWritable = (body) => Object.fromEntries(writableFields
  .filter((field) => body[field] !== undefined)
  .map((field) => [field, body[field]]));

const assertProject = async (projectId, userId) => {
  if (!projectId) throw new ValidationError('A project is required for a time log');
  const project = await getOwned('projects', projectId, userId);
  if (!project) throw new NotFoundError('Project not found');
  return project;
};

const withProject = (log, projects) => ({
  ...log,
  projectId: projects.find((project) => project._id === log.projectId) || log.projectId,
});

exports.createTimeLog = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const data = pickWritable(req.body);
  await assertProject(data.projectId, userId);
  if (!data.date || !data.description || !(data.hours >= 0.25 && data.hours <= 24)) {
    throw new ValidationError('Date, description, and 0.25–24 hours are required');
  }
  const log = await createOwned('timelogs', userId, {
    billable: true,
    invoiced: false,
    ...data,
    date: new Date(data.date),
  });
  res.status(201).json({ success: true, data: log });
});

exports.getTimeLogs = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const [logs, projects] = await Promise.all([
    listOwned('timelogs', userId), listOwned('projects', userId),
  ]);
  res.json({ success: true, data: logs.map((log) => withProject(log, projects)) });
});

exports.getTimeLogById = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const log = await getOwned('timelogs', req.params.id, userId);
  if (!log) throw new NotFoundError('Time log not found');
  const project = await getOwned('projects', log.projectId, userId);
  res.json({ success: true, data: withProject(log, project ? [project] : []) });
});

exports.updateTimeLog = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const data = pickWritable(req.body);
  if (data.projectId) await assertProject(data.projectId, userId);
  if (data.date) data.date = new Date(data.date);
  if (data.hours !== undefined && !(data.hours >= 0.25 && data.hours <= 24)) {
    throw new ValidationError('Hours must be between 0.25 and 24');
  }
  const log = await updateOwned('timelogs', req.params.id, userId, data);
  if (!log) throw new NotFoundError('Time log not found');
  res.json({ success: true, data: log });
});

exports.deleteTimeLog = catchAsync(async (req, res) => {
  const log = await deleteOwned('timelogs', req.params.id, String(req.user._id));
  if (!log) throw new NotFoundError('Time log not found');
  res.json({ success: true, message: 'Time log deleted' });
});

exports.getUnbilledTimeLogs = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const [logs, projects] = await Promise.all([
    listOwned('timelogs', userId), listOwned('projects', userId),
  ]);
  const filtered = logs.filter((log) => log.billable && !log.invoiced
    && (!req.query.projectId || log.projectId === req.query.projectId));
  filtered.sort((a, b) => new Date(b.date) - new Date(a.date));
  const data = filtered.map((log) => withProject(log, projects));
  res.json({ success: true, data, summary: {
    totalHours: filtered.reduce((total, log) => total + Number(log.hours || 0), 0),
    totalAmount: data.reduce((total, log) => total
      + Number(log.hours || 0) * Number(log.projectId?.hourlyRate || 0), 0),
    count: data.length,
  } });
});
