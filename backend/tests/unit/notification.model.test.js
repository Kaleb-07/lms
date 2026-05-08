/**
 * Unit Tests for Notification Model
 * Validates: Requirements 13.2, 13.3, 13.4, 13.5, 13.6
 */

import 'dotenv/config';
import mongoose from 'mongoose';
import Notification from '../../models/notification.js';
import User from '../../models/user.js';

describe('Notification Model', () => {
  let testUser;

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
    // Create a test user
    testUser = await User.create({
      name: 'Test',
      lastname: 'User',
      email: `test-${Date.now()}@example.com`,
      password: 'password123',
      role: 'Student',
      grade: 9,
    });
  });

  afterEach(async () => {
    await Notification.deleteMany({});
    await User.deleteMany({});
  });

  describe('Schema Validation', () => {
    test('should create a valid notification with all required fields', async () => {
      const notificationData = {
        recipient: testUser._id,
        type: 'grade',
        title: 'Assignment Graded',
        body: 'Your assignment has been graded',
        link: '/assignments/123',
      };

      const notification = await Notification.create(notificationData);

      expect(notification.recipient.toString()).toBe(testUser._id.toString());
      expect(notification.type).toBe('grade');
      expect(notification.title).toBe('Assignment Graded');
      expect(notification.body).toBe('Your assignment has been graded');
      expect(notification.link).toBe('/assignments/123');
      expect(notification.read).toBe(false); // Default value
      expect(notification.createdAt).toBeDefined();
      expect(notification.updatedAt).toBeDefined();
    });

    test('should create notification without optional link field', async () => {
      const notificationData = {
        recipient: testUser._id,
        type: 'announcement',
        title: 'New Announcement',
        body: 'Check out the latest announcement',
      };

      const notification = await Notification.create(notificationData);

      expect(notification.link).toBeNull();
      expect(notification.read).toBe(false);
    });

    test('should fail validation without recipient', async () => {
      const notificationData = {
        type: 'grade',
        title: 'Test',
        body: 'Test body',
      };

      await expect(Notification.create(notificationData)).rejects.toThrow();
    });

    test('should fail validation without type', async () => {
      const notificationData = {
        recipient: testUser._id,
        title: 'Test',
        body: 'Test body',
      };

      await expect(Notification.create(notificationData)).rejects.toThrow();
    });

    test('should fail validation without title', async () => {
      const notificationData = {
        recipient: testUser._id,
        type: 'grade',
        body: 'Test body',
      };

      await expect(Notification.create(notificationData)).rejects.toThrow();
    });

    test('should fail validation without body', async () => {
      const notificationData = {
        recipient: testUser._id,
        type: 'grade',
        title: 'Test',
      };

      await expect(Notification.create(notificationData)).rejects.toThrow();
    });

    test('should only accept valid notification types', async () => {
      const validTypes = ['grade', 'announcement', 'deadline', 'attendance_alert', 'message'];

      for (const type of validTypes) {
        const notification = await Notification.create({
          recipient: testUser._id,
          type,
          title: 'Test',
          body: 'Test body',
        });
        expect(notification.type).toBe(type);
      }
    });

    test('should reject invalid notification type', async () => {
      const notificationData = {
        recipient: testUser._id,
        type: 'invalid_type',
        title: 'Test',
        body: 'Test body',
      };

      await expect(Notification.create(notificationData)).rejects.toThrow();
    });
  });

  describe('Read Status', () => {
    test('should default read status to false', async () => {
      const notification = await Notification.create({
        recipient: testUser._id,
        type: 'grade',
        title: 'Test',
        body: 'Test body',
      });

      expect(notification.read).toBe(false);
    });

    test('should allow marking notification as read', async () => {
      const notification = await Notification.create({
        recipient: testUser._id,
        type: 'grade',
        title: 'Test',
        body: 'Test body',
      });

      notification.read = true;
      await notification.save();

      const updated = await Notification.findById(notification._id);
      expect(updated.read).toBe(true);
    });
  });

  describe('Queries', () => {
    test('should query notifications by recipient', async () => {
      const user2 = await User.create({
        name: 'User',
        lastname: 'Two',
        email: `user2-${Date.now()}@example.com`,
        password: 'password123',
        role: 'Student',
        grade: 10,
      });

      await Notification.create({
        recipient: testUser._id,
        type: 'grade',
        title: 'Notification 1',
        body: 'Body 1',
      });

      await Notification.create({
        recipient: user2._id,
        type: 'grade',
        title: 'Notification 2',
        body: 'Body 2',
      });

      const notifications = await Notification.find({ recipient: testUser._id });
      expect(notifications.length).toBe(1);
      expect(notifications[0].title).toBe('Notification 1');

      await User.findByIdAndDelete(user2._id);
    });

    test('should query unread notifications', async () => {
      await Notification.create({
        recipient: testUser._id,
        type: 'grade',
        title: 'Unread 1',
        body: 'Body 1',
        read: false,
      });

      await Notification.create({
        recipient: testUser._id,
        type: 'grade',
        title: 'Read 1',
        body: 'Body 2',
        read: true,
      });

      await Notification.create({
        recipient: testUser._id,
        type: 'grade',
        title: 'Unread 2',
        body: 'Body 3',
        read: false,
      });

      const unreadNotifications = await Notification.find({
        recipient: testUser._id,
        read: false,
      });

      expect(unreadNotifications.length).toBe(2);
    });

    test('should count unread notifications correctly', async () => {
      await Notification.create({
        recipient: testUser._id,
        type: 'grade',
        title: 'Unread 1',
        body: 'Body 1',
      });

      await Notification.create({
        recipient: testUser._id,
        type: 'grade',
        title: 'Read 1',
        body: 'Body 2',
        read: true,
      });

      await Notification.create({
        recipient: testUser._id,
        type: 'grade',
        title: 'Unread 2',
        body: 'Body 3',
      });

      const unreadCount = await Notification.countDocuments({
        recipient: testUser._id,
        read: false,
      });

      expect(unreadCount).toBe(2);
    });
  });
});
