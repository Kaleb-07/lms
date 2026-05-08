/**
 * Integration Tests for Notification API
 * Validates: Requirements 10.4, 10.7, 13.2, 13.3, 13.4, 13.5, 13.6
 */

import 'dotenv/config';
import request from 'supertest';
import mongoose from 'mongoose';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import User from '../../models/user.js';
import Notification from '../../models/notification.js';
import notificationRoutes from '../../routes/notifications.js';

// Create test app
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1', notificationRoutes);

describe('Notification API Integration Tests', () => {
  let studentUser;
  let teacherUser;
  let studentToken;
  let teacherToken;

  beforeAll(async () => {
    await mongoose.connect(process.env.DATABASE, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  beforeEach(async () => {
    // Create test users
    studentUser = await User.create({
      name: 'Student',
      lastname: 'Test',
      email: `student-${Date.now()}@example.com`,
      password: 'password123',
      role: 'Student',
      grade: 9,
    });

    teacherUser = await User.create({
      name: 'Teacher',
      lastname: 'Test',
      email: `teacher-${Date.now()}@example.com`,
      password: 'password123',
      role: 'Teacher',
    });

    // Generate tokens
    studentToken = jwt.sign({ _id: studentUser._id }, process.env.JWT_SECRET, {
      expiresIn: '7d',
    });

    teacherToken = jwt.sign({ _id: teacherUser._id }, process.env.JWT_SECRET, {
      expiresIn: '7d',
    });
  });

  afterEach(async () => {
    await Notification.deleteMany({});
    await User.deleteMany({});
  });

  describe('GET /api/v1/notifications', () => {
    test('should get all notifications for authenticated user', async () => {
      // Create notifications for student
      await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'Assignment Graded',
        body: 'Your assignment has been graded',
      });

      await Notification.create({
        recipient: studentUser._id,
        type: 'announcement',
        title: 'New Announcement',
        body: 'Check out the latest announcement',
      });

      // Create notification for teacher (should not be returned)
      await Notification.create({
        recipient: teacherUser._id,
        type: 'message',
        title: 'New Message',
        body: 'You have a new message',
      });

      const response = await request(app)
        .get('/api/v1/notifications')
        .set('Cookie', [`token=${studentToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.count).toBe(2);
      expect(response.body.unreadCount).toBe(2);
      expect(response.body.data.length).toBe(2);
      expect(response.body.data[0].title).toBeDefined();
    });

    test('should filter unread notifications when query param is set', async () => {
      // Create mix of read and unread notifications
      await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'Unread 1',
        body: 'Body 1',
        read: false,
      });

      await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'Read 1',
        body: 'Body 2',
        read: true,
      });

      await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'Unread 2',
        body: 'Body 3',
        read: false,
      });

      const response = await request(app)
        .get('/api/v1/notifications?unread=true')
        .set('Cookie', [`token=${studentToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.count).toBe(2);
      expect(response.body.unreadCount).toBe(2);
      expect(response.body.data.every((n) => n.read === false)).toBe(true);
    });

    test('should return notifications sorted by most recent first', async () => {
      // Create notifications with delays to ensure different timestamps
      const notif1 = await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'First',
        body: 'Body 1',
      });

      await new Promise((resolve) => setTimeout(resolve, 10));

      const notif2 = await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'Second',
        body: 'Body 2',
      });

      await new Promise((resolve) => setTimeout(resolve, 10));

      const notif3 = await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'Third',
        body: 'Body 3',
      });

      const response = await request(app)
        .get('/api/v1/notifications')
        .set('Cookie', [`token=${studentToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.data[0].title).toBe('Third');
      expect(response.body.data[1].title).toBe('Second');
      expect(response.body.data[2].title).toBe('First');
    });

    test('should return 401 if not authenticated', async () => {
      const response = await request(app).get('/api/v1/notifications');

      expect(response.status).toBe(401);
    });

    test('should return empty array if user has no notifications', async () => {
      const response = await request(app)
        .get('/api/v1/notifications')
        .set('Cookie', [`token=${studentToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.count).toBe(0);
      expect(response.body.unreadCount).toBe(0);
      expect(response.body.data).toEqual([]);
    });
  });

  describe('PATCH /api/v1/notifications/:id/read', () => {
    test('should mark notification as read', async () => {
      const notification = await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'Test Notification',
        body: 'Test body',
        read: false,
      });

      const response = await request(app)
        .patch(`/api/v1/notifications/${notification._id}/read`)
        .set('Cookie', [`token=${studentToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.read).toBe(true);
      expect(response.body.unreadCount).toBe(0);

      // Verify in database
      const updated = await Notification.findById(notification._id);
      expect(updated.read).toBe(true);
    });

    test('should update unread count after marking as read', async () => {
      // Create multiple unread notifications
      const notif1 = await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'Notification 1',
        body: 'Body 1',
      });

      await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'Notification 2',
        body: 'Body 2',
      });

      const response = await request(app)
        .patch(`/api/v1/notifications/${notif1._id}/read`)
        .set('Cookie', [`token=${studentToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.unreadCount).toBe(1);
    });

    test('should return 404 if notification not found', async () => {
      const fakeId = new mongoose.Types.ObjectId();

      const response = await request(app)
        .patch(`/api/v1/notifications/${fakeId}/read`)
        .set('Cookie', [`token=${studentToken}`]);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });

    test('should return 404 if user tries to mark another users notification', async () => {
      // Create notification for teacher
      const notification = await Notification.create({
        recipient: teacherUser._id,
        type: 'grade',
        title: 'Teacher Notification',
        body: 'Test body',
      });

      // Try to mark as read using student token
      const response = await request(app)
        .patch(`/api/v1/notifications/${notification._id}/read`)
        .set('Cookie', [`token=${studentToken}`]);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });

    test('should return 401 if not authenticated', async () => {
      const notification = await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'Test',
        body: 'Test body',
      });

      const response = await request(app).patch(
        `/api/v1/notifications/${notification._id}/read`
      );

      expect(response.status).toBe(401);
    });
  });

  describe('PATCH /api/v1/notifications/read-all', () => {
    test('should mark all notifications as read', async () => {
      // Create multiple unread notifications
      await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'Notification 1',
        body: 'Body 1',
      });

      await Notification.create({
        recipient: studentUser._id,
        type: 'announcement',
        title: 'Notification 2',
        body: 'Body 2',
      });

      await Notification.create({
        recipient: studentUser._id,
        type: 'message',
        title: 'Notification 3',
        body: 'Body 3',
      });

      const response = await request(app)
        .patch('/api/v1/notifications/read-all')
        .set('Cookie', [`token=${studentToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.unreadCount).toBe(0);
      expect(response.body.message).toContain('3');

      // Verify in database
      const unreadCount = await Notification.countDocuments({
        recipient: studentUser._id,
        read: false,
      });
      expect(unreadCount).toBe(0);
    });

    test('should only mark current users notifications as read', async () => {
      // Create notifications for both users
      await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'Student Notification',
        body: 'Body',
      });

      await Notification.create({
        recipient: teacherUser._id,
        type: 'grade',
        title: 'Teacher Notification',
        body: 'Body',
      });

      const response = await request(app)
        .patch('/api/v1/notifications/read-all')
        .set('Cookie', [`token=${studentToken}`]);

      expect(response.status).toBe(200);

      // Verify student's notification is read
      const studentNotif = await Notification.findOne({
        recipient: studentUser._id,
      });
      expect(studentNotif.read).toBe(true);

      // Verify teacher's notification is still unread
      const teacherNotif = await Notification.findOne({
        recipient: teacherUser._id,
      });
      expect(teacherNotif.read).toBe(false);
    });

    test('should return 401 if not authenticated', async () => {
      const response = await request(app).patch('/api/v1/notifications/read-all');

      expect(response.status).toBe(401);
    });

    test('should handle case when user has no notifications', async () => {
      const response = await request(app)
        .patch('/api/v1/notifications/read-all')
        .set('Cookie', [`token=${studentToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.unreadCount).toBe(0);
    });
  });

  describe('Unread Count Validation - Property 23', () => {
    test('unread count should always equal count of unread records', async () => {
      // Create various notifications
      await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'Unread 1',
        body: 'Body 1',
        read: false,
      });

      await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'Read 1',
        body: 'Body 2',
        read: true,
      });

      await Notification.create({
        recipient: studentUser._id,
        type: 'grade',
        title: 'Unread 2',
        body: 'Body 3',
        read: false,
      });

      // Get notifications
      const response = await request(app)
        .get('/api/v1/notifications')
        .set('Cookie', [`token=${studentToken}`]);

      // Count unread in database
      const dbUnreadCount = await Notification.countDocuments({
        recipient: studentUser._id,
        read: false,
      });

      // Validate Property 23: Unread count equals count of unread records
      expect(response.body.unreadCount).toBe(dbUnreadCount);
      expect(response.body.unreadCount).toBe(2);
    });
  });
});
