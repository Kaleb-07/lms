/**
 * Notification Management Controller
 * Handles retrieval and marking notifications as read
 * Validates: Requirements 13.5, 13.6
 */

import Notification from '../models/notification.js';
import { catchAsync } from '../middleware/catchAsync.js';

/**
 * Get notifications for the current user
 * GET /api/v1/notifications
 * Query params: ?unread=true (optional) - filter for unread only
 * Validates: Requirements 13.5, 13.6
 */
export const getNotifications = catchAsync(async (req, res) => {
  const userId = req.user._id;
  const { unread } = req.query;

  // Build query
  const query = { recipient: userId };
  if (unread === 'true') {
    query.read = false;
  }

  // Fetch notifications sorted by most recent first
  const notifications = await Notification.find(query)
    .sort({ createdAt: -1 })
    .limit(50); // Limit to 50 most recent

  // Count unread notifications
  const unreadCount = await Notification.countDocuments({
    recipient: userId,
    read: false,
  });

  res.status(200).json({
    success: true,
    count: notifications.length,
    unreadCount,
    data: notifications,
  });
});

/**
 * Mark a notification as read
 * PATCH /api/v1/notifications/:id/read
 * Validates: Requirements 13.5, 13.6
 */
export const markRead = catchAsync(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;

  // Find notification and verify ownership
  const notification = await Notification.findOne({
    _id: id,
    recipient: userId,
  });

  if (!notification) {
    return res.status(404).json({
      success: false,
      message: 'Notification not found',
    });
  }

  // Mark as read
  notification.read = true;
  await notification.save();

  // Get updated unread count
  const unreadCount = await Notification.countDocuments({
    recipient: userId,
    read: false,
  });

  res.status(200).json({
    success: true,
    data: notification,
    unreadCount,
  });
});

/**
 * Mark all notifications as read
 * PATCH /api/v1/notifications/read-all
 * Validates: Requirements 13.5, 13.6
 */
export const markAllRead = catchAsync(async (req, res) => {
  const userId = req.user._id;

  // Update all unread notifications for this user
  const result = await Notification.updateMany(
    { recipient: userId, read: false },
    { read: true }
  );

  res.status(200).json({
    success: true,
    message: `Marked ${result.modifiedCount} notifications as read`,
    unreadCount: 0,
  });
});
