/**
 * Notification Management Routes
 * Routes protected by requireAuth
 * Validates: Requirements 13.5, 13.6
 */

import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  getNotifications,
  markRead,
  markAllRead,
} from '../controllers/notifications.js';

const router = express.Router();

// Get notifications for current user
router.get('/notifications', requireAuth, getNotifications);

// Mark all notifications as read
router.patch('/notifications/read-all', requireAuth, markAllRead);

// Mark a specific notification as read
router.patch('/notifications/:id/read', requireAuth, markRead);

export default router;
