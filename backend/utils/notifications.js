/**
 * Notification Utilities
 * Real-time notification delivery via Socket.IO
 * Validates: Requirements 10.4, 10.7, 13.2, 13.3, 13.4, 13.5, 13.6
 */

import Notification from '../models/notification.js';

// Socket.IO instance will be set by server.js
let io = null;

/**
 * Initialize Socket.IO instance
 * Called by server.js during startup
 * @param {Object} socketIoInstance - The Socket.IO server instance
 */
export const initializeSocketIO = (socketIoInstance) => {
  io = socketIoInstance;
};

/**
 * Send a notification to a user
 * Creates a database record and emits via Socket.IO for real-time delivery
 * @param {string} userId - The ID of the user to notify
 * @param {Object} payload - Notification payload
 * @param {string} payload.type - Notification type (e.g., 'grade', 'announcement', 'message')
 * @param {string} payload.title - Notification title
 * @param {string} payload.body - Notification body text
 * @param {string} [payload.link] - Optional link to related resource
 * @returns {Promise<Object>} The created notification document
 */
export const sendNotification = async (userId, payload) => {
  try {
    // Validate required fields
    if (!payload.type || !payload.title || !payload.body) {
      throw new Error('Notification payload must include type, title, and body');
    }

    // Create notification record in database
    const notification = await Notification.create({
      recipient: userId,
      type: payload.type,
      title: payload.title,
      body: payload.body,
      link: payload.link || null,
    });

    // Emit to Socket.IO room if Socket.IO is initialized
    if (io) {
      io.to(String(userId)).emit('notification', {
        _id: notification._id,
        type: notification.type,
        title: notification.title,
        body: notification.body,
        link: notification.link,
        read: notification.read,
        createdAt: notification.createdAt,
      });
    }

    return notification;
  } catch (error) {
    console.error(`Error sending notification to user ${userId}:`, error);
    throw error;
  }
};
