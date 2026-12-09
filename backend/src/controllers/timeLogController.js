const TimeLog = require('../models/TimeLog');
const Project = require('../models/Project');
const { catchAsync } = require('../middleware/errorMiddleware');
const { NotFoundError, ValidationError } = require('../utils/errors');

// Fields a client may set on a time log. Ownership (userId), invoicing flags and
// invoice links are managed by the API and must never come from the request body.
const WRITABLE_FIELDS = ['projectId', 'hours', 'description', 'notes', 'date', 'billable'];

const pickWritableFields = (body) => {
  const data = {};
  WRITABLE_FIELDS.forEach((field) => {
    if (body[field] !== undefined) data[field] = body[field];
  });
  return data;
};

const assertProjectOwnership = async (projectId, userId) => {
  if (!projectId) {
    throw new ValidationError('A project is required for a time log');
  }

  const project = await Project.findOne({ _id: projectId, userId });
  if (!project) {
    throw new NotFoundError('Project not found');
  }
};

exports.createTimeLog = catchAsync(async (req, res) => {
  const data = pickWritableFields(req.body);

  // Without this check a user could log time against another user's project.
  await assertProjectOwnership(data.projectId, req.user._id);

  const log = await TimeLog.create({
    ...data,
    userId: req.user._id,
  });

  res.status(201).json({ success: true, data: log });
});

exports.getTimeLogs = catchAsync(async (req, res) => {
  const logs = await TimeLog.find({ userId: req.user._id }).populate('projectId');
  res.json({ success: true, data: logs });
});

exports.getTimeLogById = catchAsync(async (req, res) => {
  const log = await TimeLog.findOne({
    _id: req.params.id,
    userId: req.user._id
  }).populate('projectId');

  if (!log) {
    throw new NotFoundError('Time log not found');
  }

  res.json({ success: true, data: log });
});

exports.updateTimeLog = catchAsync(async (req, res) => {
  const data = pickWritableFields(req.body);

  if (data.projectId) {
    await assertProjectOwnership(data.projectId, req.user._id);
  }

  const log = await TimeLog.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    data,
    { new: true, runValidators: true }
  );

  if (!log) {
    throw new NotFoundError('Time log not found');
  }

  res.json({ success: true, data: log });
});

exports.deleteTimeLog = catchAsync(async (req, res) => {
  const log = await TimeLog.findOneAndDelete({
    _id: req.params.id,
    userId: req.user._id
  });

  if (!log) {
    throw new NotFoundError('Time log not found');
  }

  res.json({ success: true, message: 'Time log deleted' });
});

/**
 * Get unbilled time logs (billable = true, invoiced = false)
 */
exports.getUnbilledTimeLogs = catchAsync(async (req, res) => {
  const { projectId } = req.query;

  const query = {
    userId: req.user._id,
    billable: true,
    invoiced: false
  };

  if (projectId) {
    query.projectId = projectId;
  }

  const logs = await TimeLog.find(query)
    .populate('projectId', 'title hourlyRate clientId')
    .sort({ date: -1 });

  // Calculate total unbilled hours and amount
  const totalHours = logs.reduce((sum, log) => sum + log.hours, 0);
  const totalAmount = logs.reduce((sum, log) => {
    const rate = log.projectId?.hourlyRate || 0;
    return sum + (log.hours * rate);
  }, 0);

  res.json({
    success: true,
    data: logs,
    summary: {
      totalHours,
      totalAmount,
      count: logs.length
    }
  });
});
