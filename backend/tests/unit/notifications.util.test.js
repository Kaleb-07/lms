/**
 * Unit Tests for Notification Utilities
 * Validates: Requirements 10.4, 10.7, 13.2, 13.3, 13.4
 */

import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../../models/user.js';
import Notification from '../../models/notification.js';
import { sendNotification, initializeSocketIO } from '../../utils/notifications.js';

describe('Notification Utilities', () => {
  let testUser;
  let mockIo;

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
    // Create test user
    testUser = await User.create({
      name: 'Test',
      lastname: 'User',
      email: `test-${Date.now()}@example.com`,
      password: 'password123',
      role: 'Student',
      grade: 9,
    });

    // Create mock Socket.IO instance
    const emitCalls = [];
    const toCalls = [];
    
    mockIo = {
      to: function(room) {
        toCalls.push(room);
        return this;
      },
      emit: function(event, data) {
        emitCalls.push({ event, data });
      },
      _getEmitCalls: () => emitCalls,
      _getToCalls: () => toCalls,
      _clearCalls: () => {
        emitCalls.length = 0;
        toCalls.length = 0;
      }
    };

    // Initialize Socket.IO
    initializeSocketIO(mockIo);
  });

  afterEach(async () => {
    await Notification.deleteMany({});
    await User.deleteMany({});
    mockIo._clearCalls();
  });

  describe('sendNotification', () => {
    test('should create notification in database', async () => {
      const payload = {
        type: 'grade',
        title: 'Assignment Graded',
        body: 'Your assignment has been graded',
        link: '/assignments/123',
      };

      const notification = await sendNotification(testUser._id.toString(), payload);

      expect(notification).toBeDefined();
      expect(notification.recipient.toString()).toBe(testUser._id.toString());
      expect(notification.type).toBe('grade');
      expect(notification.title).toBe('Assignment Graded');
      expect(notification.body).toBe('Your assignment has been graded');
      expect(notification.link).toBe('/assignments/123');
      expect(notification.read).toBe(false);

      // Verify in database
      const dbNotification = await Notification.findById(notification._id);
      expect(dbNotification).toBeDefined();
    });

    test('should emit notification via Socket.IO', async () => {
      const payload = {
        type: 'announcement',
        title: 'New Announcement',
        body: 'Check out the latest announcement',
        link: '/announcements/456',
      };

      await sendNotification(testUser._id.toString(), payload);

      // Verify Socket.IO was called
      const toCalls = mockIo._getToCalls();
      const emitCalls = mockIo._getEmitCalls();
      
      expect(toCalls).toContain(testUser._id.toString());
      expect(emitCalls.length).toBe(1);
      expect(emitCalls[0].event).toBe('notification');
      expect(emitCalls[0].data.type).toBe('announcement');
      expect(emitCalls[0].data.title).toBe('New Announcement');
      expect(emitCalls[0].data.body).toBe('Check out the latest announcement');
      expect(emitCalls[0].data.link).toBe('/announcements/456');
      expect(emitCalls[0].data.read).toBe(false);
    });

    test('should create notification without link field', async () => {
      const payload = {
        type: 'message',
        title: 'New Message',
        body: 'You have a new message',
      };

      const notification = await sendNotification(testUser._id.toString(), payload);

      expect(notification.link).toBeNull();
    });

    test('should throw error if type is missing', async () => {
      const payload = {
        title: 'Test',
        body: 'Test body',
      };

      await expect(
        sendNotification(testUser._id.toString(), payload)
      ).rejects.toThrow();
    });

    test('should throw error if title is missing', async () => {
      const payload = {
        type: 'grade',
        body: 'Test body',
      };

      await expect(
        sendNotification(testUser._id.toString(), payload)
      ).rejects.toThrow();
    });

    test('should throw error if body is missing', async () => {
      const payload = {
        type: 'grade',
        title: 'Test',
      };

      await expect(
        sendNotification(testUser._id.toString(), payload)
      ).rejects.toThrow();
    });

    test('should handle multiple notifications to same user', async () => {
      const payload1 = {
        type: 'grade',
        title: 'Notification 1',
        body: 'Body 1',
      };

      const payload2 = {
        type: 'announcement',
        title: 'Notification 2',
        body: 'Body 2',
      };

      await sendNotification(testUser._id.toString(), payload1);
      await sendNotification(testUser._id.toString(), payload2);

      const notifications = await Notification.find({ recipient: testUser._id });
      expect(notifications.length).toBe(2);
    });

    test('should work without Socket.IO initialized', async () => {
      // Reset Socket.IO to null
      initializeSocketIO(null);

      const payload = {
        type: 'grade',
        title: 'Test',
        body: 'Test body',
      };

      // Should still create notification in database
      const notification = await sendNotification(testUser._id.toString(), payload);

      expect(notification).toBeDefined();
      expect(notification.recipient.toString()).toBe(testUser._id.toString());

      // Verify in database
      const dbNotification = await Notification.findById(notification._id);
      expect(dbNotification).toBeDefined();
    });

    test('should handle all notification types', async () => {
      const types = ['grade', 'announcement', 'deadline', 'attendance_alert', 'message'];

      for (const type of types) {
        const payload = {
          type,
          title: `Test ${type}`,
          body: `Test body for ${type}`,
        };

        const notification = await sendNotification(testUser._id.toString(), payload);
        expect(notification.type).toBe(type);
      }

      const notifications = await Notification.find({ recipient: testUser._id });
      expect(notifications.length).toBe(5);
    });
  });

  describe('Socket.IO Integration', () => {
    test('should emit to correct user room', async () => {
      const user2 = await User.create({
        name: 'User',
        lastname: 'Two',
        email: `user2-${Date.now()}@example.com`,
        password: 'password123',
        role: 'Teacher',
      });

      const payload = {
        type: 'message',
        title: 'Test',
        body: 'Test body',
      };

      await sendNotification(user2._id.toString(), payload);

      // Verify Socket.IO was called with correct room
      const toCalls = mockIo._getToCalls();
      expect(toCalls).toContain(user2._id.toString());

      await User.findByIdAndDelete(user2._id);
    });

    test('should include all notification fields in Socket.IO emit', async () => {
      const payload = {
        type: 'deadline',
        title: 'Assignment Due Soon',
        body: 'Your assignment is due in 24 hours',
        link: '/assignments/789',
      };

      await sendNotification(testUser._id.toString(), payload);

      const emitCalls = mockIo._getEmitCalls();
      expect(emitCalls.length).toBe(1);
      expect(emitCalls[0].event).toBe('notification');
      expect(emitCalls[0].data._id).toBeDefined();
      expect(emitCalls[0].data.type).toBe('deadline');
      expect(emitCalls[0].data.title).toBe('Assignment Due Soon');
      expect(emitCalls[0].data.body).toBe('Your assignment is due in 24 hours');
      expect(emitCalls[0].data.link).toBe('/assignments/789');
      expect(emitCalls[0].data.read).toBe(false);
      expect(emitCalls[0].data.createdAt).toBeDefined();
    });
  });
});
