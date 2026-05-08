/**
 * Unit Tests for AttendanceRecord Model
 * Validates: Requirements 9.1, 9.2
 */

import dotenv from 'dotenv';
import mongoose from 'mongoose';
import AttendanceRecord from '../../models/attendanceRecord.js';
import User from '../../models/user.js';
import Class from '../../models/class.js';

// Load environment variables
dotenv.config();

describe('AttendanceRecord Model', () => {
	let testClass;
	let testStudent;
	let testTeacher;

	beforeAll(async () => {
		// Connect to test database
		await mongoose.connect(process.env.DATABASE_TEST);
	});

	afterAll(async () => {
		// Clean up and disconnect
		await AttendanceRecord.deleteMany({});
		await User.deleteMany({});
		await Class.deleteMany({});
		await mongoose.connection.close();
	});

	beforeEach(async () => {
		// Clear collections before each test
		await AttendanceRecord.deleteMany({});
		await User.deleteMany({});
		await Class.deleteMany({});

		// Create test student
		testStudent = await User.create({
			name: 'Test',
			lastname: 'Student',
			email: 'student@test.com',
			password: 'password123',
			role: 'Student',
			grade: 10,
		});

		// Create test teacher
		testTeacher = await User.create({
			name: 'Test',
			lastname: 'Teacher',
			email: 'teacher@test.com',
			password: 'password123',
			role: 'Teacher',
		});

		// Create test class
		testClass = await Class.create({
			grade: 10,
			section: 'A',
			academicYear: '2024',
			students: [testStudent._id],
		});
	});

	it('should create a valid attendance record', async () => {
		const attendanceData = {
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-15'),
			status: 'Present',
			recordedBy: testTeacher._id,
		};

		const attendance = await AttendanceRecord.create(attendanceData);

		expect(attendance).toBeDefined();
		expect(attendance.class.toString()).toBe(testClass._id.toString());
		expect(attendance.student.toString()).toBe(testStudent._id.toString());
		expect(attendance.status).toBe('Present');
		expect(attendance.recordedBy.toString()).toBe(testTeacher._id.toString());
	});

	it('should require all mandatory fields', async () => {
		const invalidData = {
			class: testClass._id,
			// Missing student, date, status, recordedBy
		};

		await expect(AttendanceRecord.create(invalidData)).rejects.toThrow();
	});

	it('should only accept valid status values', async () => {
		const invalidData = {
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-15'),
			status: 'InvalidStatus',
			recordedBy: testTeacher._id,
		};

		await expect(AttendanceRecord.create(invalidData)).rejects.toThrow();
	});

	it('should accept Present status', async () => {
		const attendanceData = {
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-15'),
			status: 'Present',
			recordedBy: testTeacher._id,
		};

		const attendance = await AttendanceRecord.create(attendanceData);
		expect(attendance.status).toBe('Present');
	});

	it('should accept Absent status', async () => {
		const attendanceData = {
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-15'),
			status: 'Absent',
			recordedBy: testTeacher._id,
		};

		const attendance = await AttendanceRecord.create(attendanceData);
		expect(attendance.status).toBe('Absent');
	});

	it('should accept Late status', async () => {
		const attendanceData = {
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-15'),
			status: 'Late',
			recordedBy: testTeacher._id,
		};

		const attendance = await AttendanceRecord.create(attendanceData);
		expect(attendance.status).toBe('Late');
	});

	it('should prevent duplicate records for same class, student, and date', async () => {
		const attendanceData = {
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-15'),
			status: 'Present',
			recordedBy: testTeacher._id,
		};

		// Create first record
		await AttendanceRecord.create(attendanceData);

		// Try to create duplicate
		await expect(AttendanceRecord.create(attendanceData)).rejects.toThrow();
	});

	it('should allow same student on different dates', async () => {
		const attendance1 = await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-15'),
			status: 'Present',
			recordedBy: testTeacher._id,
		});

		const attendance2 = await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-16'),
			status: 'Absent',
			recordedBy: testTeacher._id,
		});

		expect(attendance1).toBeDefined();
		expect(attendance2).toBeDefined();
		expect(attendance1._id).not.toBe(attendance2._id);
	});

	it('should allow different students on same date', async () => {
		const student2 = await User.create({
			name: 'Another',
			lastname: 'Student',
			email: 'student2@test.com',
			password: 'password123',
			role: 'Student',
			grade: 10,
		});

		const attendance1 = await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-15'),
			status: 'Present',
			recordedBy: testTeacher._id,
		});

		const attendance2 = await AttendanceRecord.create({
			class: testClass._id,
			student: student2._id,
			date: new Date('2024-01-15'),
			status: 'Absent',
			recordedBy: testTeacher._id,
		});

		expect(attendance1).toBeDefined();
		expect(attendance2).toBeDefined();
		expect(attendance1._id).not.toBe(attendance2._id);
	});

	it('should have timestamps', async () => {
		const attendance = await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-15'),
			status: 'Present',
			recordedBy: testTeacher._id,
		});

		expect(attendance.createdAt).toBeDefined();
		expect(attendance.updatedAt).toBeDefined();
	});
});
