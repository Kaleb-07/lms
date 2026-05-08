/**
 * Unit Tests for Deadline Reminder Job
 * Validates: Requirements 13.1
 */

import 'dotenv/config';
import mongoose from 'mongoose';
import { checkDeadlines } from '../../jobs/deadlineReminder.js';
import Assignment from '../../models/assignment.js';
import Submission from '../../models/submission.js';
import ClassSubject from '../../models/classSubject.js';
import Class from '../../models/class.js';
import User from '../../models/user.js';
import Subject from '../../models/subject.js';
import Notification from '../../models/notification.js';
import { initializeSocketIO } from '../../utils/notifications.js';

describe('Deadline Reminder Job', () => {
  let testClass;
  let testSubject;
  let testClassSubject;
  let testTeacher;
  let testStudent1;
  let testStudent2;
  let testStudent3;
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

    // Create test teacher
    testTeacher = await User.create({
      name: 'Test',
      lastname: 'Teacher',
      email: `teacher-${Date.now()}@example.com`,
      password: 'password123',
      role: 'Teacher',
    });

    // Create test students
    testStudent1 = await User.create({
      name: 'Student',
      lastname: 'One',
      email: `student1-${Date.now()}@example.com`,
      password: 'password123',
      role: 'Student',
      grade: 9,
    });

    testStudent2 = await User.create({
      name: 'Student',
      lastname: 'Two',
      email: `student2-${Date.now()}@example.com`,
      password: 'password123',
      role: 'Student',
      grade: 9,
    });

    testStudent3 = await User.create({
      name: 'Student',
      lastname: 'Three',
      email: `student3-${Date.now()}@example.com`,
      password: 'password123',
      role: 'Student',
      grade: 9,
    });

    // Create test class
    testClass = await Class.create({
      grade: 9,
      section: 'A',
      academicYear: '2024-2025',
      students: [testStudent1._id, testStudent2._id, testStudent3._id],
    });

    // Create test subject
    testSubject = await Subject.create({
      name: 'Mathematics',
      grades: [9],
    });

    // Create test class-subject relationship
    testClassSubject = await ClassSubject.create({
      class: testClass._id,
      subject: testSubject._id,
      teacher: testTeacher._id,
    });
  });

  afterEach(async () => {
    await Assignment.deleteMany({});
    await Submission.deleteMany({});
    await Notification.deleteMany({});
    await ClassSubject.deleteMany({});
    await Class.deleteMany({});
    await Subject.deleteMany({});
    await User.deleteMany({});
    mockIo._clearCalls();
  });

  describe('checkDeadlines', () => {
    test('should notify only students who have not submitted', async () => {
      // Create assignment with deadline in 12 hours
      const assignment = await Assignment.create({
        classSubject: testClassSubject._id,
        title: 'Test Assignment',
        description: 'Test description',
        deadline: new Date(Date.now() + 12 * 60 * 60 * 1000),
        createdBy: testTeacher._id,
      });

      // Student1 submits
      await Submission.create({
        assignment: assignment._id,
        student: testStudent1._id,
        text: 'My submission',
        submittedAt: new Date(),
      });

      // Run the job
      await checkDeadlines();

      // Check notifications
      const notifications = await Notification.find({ type: 'deadline' });

      // Should notify student2 and student3 (who haven't submitted)
      expect(notifications.length).toBe(2);
      
      const notifiedStudentIds = notifications.map(n => n.recipient.toString());
      expect(notifiedStudentIds).toContain(testStudent2._id.toString());
      expect(notifiedStudentIds).toContain(testStudent3._id.toString());
      expect(notifiedStudentIds).not.toContain(testStudent1._id.toString());

      // Verify notification content
      const notification = notifications[0];
      expect(notification.type).toBe('deadline');
      expect(notification.title).toBe('Assignment Deadline Reminder');
      expect(notification.body).toContain('Test Assignment');
      expect(notification.link).toBe(`/assignments/${assignment._id}`);
    });

    test('should not notify students who have already submitted', async () => {
      // Create assignment with deadline in 12 hours
      const assignment = await Assignment.create({
        classSubject: testClassSubject._id,
        title: 'Test Assignment',
        description: 'Test description',
        deadline: new Date(Date.now() + 12 * 60 * 60 * 1000),
        createdBy: testTeacher._id,
      });

      // All students submit
      await Submission.create({
        assignment: assignment._id,
        student: testStudent1._id,
        text: 'Submission 1',
      });

      await Submission.create({
        assignment: assignment._id,
        student: testStudent2._id,
        text: 'Submission 2',
      });

      await Submission.create({
        assignment: assignment._id,
        student: testStudent3._id,
        text: 'Submission 3',
      });

      // Run the job
      await checkDeadlines();

      // Check notifications
      const notifications = await Notification.find({ type: 'deadline' });

      // Should not notify anyone
      expect(notifications.length).toBe(0);
    });

    test('should not notify for assignments with deadline beyond 24 hours', async () => {
      // Create assignment with deadline in 30 hours (beyond 24 hour window)
      await Assignment.create({
        classSubject: testClassSubject._id,
        title: 'Future Assignment',
        description: 'Test description',
        deadline: new Date(Date.now() + 30 * 60 * 60 * 1000),
        createdBy: testTeacher._id,
      });

      // Run the job
      await checkDeadlines();

      // Check notifications
      const notifications = await Notification.find({ type: 'deadline' });

      // Should not notify anyone
      expect(notifications.length).toBe(0);
    });

    test('should not notify for assignments with past deadline', async () => {
      // Create assignment with deadline in the past
      await Assignment.create({
        classSubject: testClassSubject._id,
        title: 'Past Assignment',
        description: 'Test description',
        deadline: new Date(Date.now() - 1 * 60 * 60 * 1000), // 1 hour ago
        createdBy: testTeacher._id,
      });

      // Run the job
      await checkDeadlines();

      // Check notifications
      const notifications = await Notification.find({ type: 'deadline' });

      // Should not notify anyone
      expect(notifications.length).toBe(0);
    });

    test('should handle multiple assignments', async () => {
      // Create two assignments with deadlines within 24 hours
      const assignment1 = await Assignment.create({
        classSubject: testClassSubject._id,
        title: 'Assignment 1',
        description: 'Test description',
        deadline: new Date(Date.now() + 12 * 60 * 60 * 1000),
        createdBy: testTeacher._id,
      });

      const assignment2 = await Assignment.create({
        classSubject: testClassSubject._id,
        title: 'Assignment 2',
        description: 'Test description',
        deadline: new Date(Date.now() + 18 * 60 * 60 * 1000),
        createdBy: testTeacher._id,
      });

      // Run the job
      await checkDeadlines();

      // Check notifications
      const notifications = await Notification.find({ type: 'deadline' });

      // Should notify all 3 students for both assignments (6 total)
      expect(notifications.length).toBe(6);

      // Verify each student got 2 notifications
      const student1Notifications = notifications.filter(
        n => n.recipient.toString() === testStudent1._id.toString()
      );
      expect(student1Notifications.length).toBe(2);
    });

    test('should emit notifications via Socket.IO', async () => {
      // Create assignment with deadline in 12 hours
      await Assignment.create({
        classSubject: testClassSubject._id,
        title: 'Test Assignment',
        description: 'Test description',
        deadline: new Date(Date.now() + 12 * 60 * 60 * 1000),
        createdBy: testTeacher._id,
      });

      // Run the job
      await checkDeadlines();

      // Verify Socket.IO was called
      const emitCalls = mockIo._getEmitCalls();
      expect(emitCalls.length).toBe(3); // All 3 students

      // Verify event type
      emitCalls.forEach(call => {
        expect(call.event).toBe('notification');
        expect(call.data.type).toBe('deadline');
      });
    });

    test('should include assignment title and deadline in notification body', async () => {
      const deadline = new Date(Date.now() + 12 * 60 * 60 * 1000);
      
      await Assignment.create({
        classSubject: testClassSubject._id,
        title: 'Important Assignment',
        description: 'Test description',
        deadline: deadline,
        createdBy: testTeacher._id,
      });

      // Run the job
      await checkDeadlines();

      // Check notifications
      const notifications = await Notification.find({ type: 'deadline' });

      expect(notifications.length).toBeGreaterThan(0);
      
      notifications.forEach(notification => {
        expect(notification.body).toContain('Important Assignment');
        expect(notification.body).toContain('less than 24 hours');
      });
    });
  });
});
