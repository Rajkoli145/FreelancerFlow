const { catchAsync } = require('../middleware/errorMiddleware');
const { NotFoundError } = require('../utils/errors');
const { createOwned, listOwned, updateOwned } = require('./store');

exports.getNotifications = catchAsync(async (req, res) => {
  const notifications = await listOwned('notifications', String(req.user._id));
  const unreadCount = notifications.filter((notification) => !notification.isRead).length;
  const filtered = req.query.unreadOnly === 'true'
    ? notifications.filter((notification) => !notification.isRead) : notifications;
  filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ success: true, data: filtered.slice(0, 100), unreadCount });
});

exports.markAsRead = catchAsync(async (req, res) => {
  const notification = await updateOwned('notifications', req.params.id, String(req.user._id), {
    isRead: true,
  });
  if (!notification) throw new NotFoundError('Notification not found');
  res.json({ success: true, data: notification });
});

exports.markAllAsRead = catchAsync(async (req, res) => {
  const userId = String(req.user._id);
  const notifications = await listOwned('notifications', userId);
  await Promise.all(notifications.filter((notification) => !notification.isRead)
    .map((notification) => updateOwned('notifications', notification._id, userId, { isRead: true })));
  res.json({ success: true, message: 'All notifications marked as read' });
});

exports.createNotification = (userId, type, title, description,
  relatedEntityType = null, relatedEntityId = null) => createOwned('notifications', String(userId), {
  type, title, description, relatedEntityType, relatedEntityId, isRead: false,
});
