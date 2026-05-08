/**
 * Unit Tests for Attendance Utilities
 * Validates: Requirement 9.5
 */

import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { checkConsecutiveAbsences } from '../../utils/attendance.js';
import AttendanceRecord from '../../models/attendanceRecord.js';
import User from '../../models/user.js';
import Class from '../../models/class.js';

// Load environment variables
dotenv.config();

describe('Attendance Utilities - checkConsecutiveAbsences', () => {
	let testClass;
	let testStudent;
	let testTeacher;
	let testAdmin;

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

		// Create test teacher (homeroom)
		testTeacher = await User.create({
			name: 'Test',
			lastname: 'Teacher',
			email: 'teacher@test.com',
			password: 'password123',
			role: 'Homeroom_Teacher',
		});

		// Create test admin
		testAdmin = await User.create({
			name: 'Test',
			lastname: 'Admin',
			email: 'admin@test.com',
			password: 'password123',
			role: 'Admin',
		});

		// Create test class with homeroom teacher
		testClass = await Class.create({
			grade: 10,
			section: 'A',
			academicYear: '2024',
			students: [testStudent._id],
			homeroomTeacher: testTeacher._id,
		});
	});

	it('should not trigger alert with 0 absences', async () => {
		const result = await checkConsecutiveAbsences(
			testStudent._id.toString(),
			testClass._id.toString()
		);

		expect(result.alertTriggered).toBe(false);
		expect(result.consecutiveAbsences).toBe(0);
	});

	it('should not trigger alert with 1 consecutive absence', async () => {
		// Create 1 absence
		await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-15'),
			status: 'Absent',
			recordedBy: testTeacher._id,
		});

		const result = await checkConsecutiveAbsences(
			testStudent._id.toString(),
			testClass._id.toString()
		);

		expect(result.alertTriggered).toBe(false);
		expect(result.consecutiveAbsences).toBe(1);
	});

	it('should not trigger alert with 2 consecutive absences', async () => {
		// Create 2 consecutive absences
		await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-14'),
			status: 'Absent',
			recordedBy: testTeacher._id,
		});

		await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-15'),
			status: 'Absent',
			recordedBy: testTeacher._id,
		});

		const result = await checkConsecutiveAbsences(
			testStudent._id.toString(),
			testClass._id.toString()
		);

		expect(result.alertTriggered).toBe(false);
		expect(result.consecutiveAbsences).toBe(2);
	});

	it('should trigger alert with exactly 3 consecutive absences', async () => {
		// Create 3 consecutive absences
		await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-13'),
			status: 'Absent',
			recordedBy: testTeacher._id,
		});

		await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-14'),
			status: 'Absent',
			recordedBy: testTeacher._id,
		});

		await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-15'),
			status: 'Absent',
			recordedBy: testTeacher._id,
		});

		const result = await checkConsecutiveAbsences(
			testStudent._id.toString(),
			testClass._id.toString()
		);

		expect(result.alertTriggered).toBe(true);
		expect(result.consecutiveAbsences).toBe(3);
		expect(result.notifiedUsers).toBeDefined();
		expect(result.notifiedUsers.length).toBeGreaterThanOrEqual(2);
	});

	it('should trigger alert with more than 3 consecutive absences', async () => {
		// Create 5 consecutive absences
		for (let i = 0; i < 5; i++) {
			await AttendanceRecord.create({
				class: testClass._id,
				student: testStudent._id,
				date: new Date(`2024-01-${11 + i}`),
				status: 'Absent',
				recordedBy: testTeacher._id,
			});
		}

		const result = await checkConsecutiveAbsences(
			testStudent._id.toString(),
			testClass._id.toString()
		);

		expect(result.alertTriggered).toBe(true);
		expect(result.consecutiveAbsences).toBe(5);
		expect(result.notifiedUsers).toBeDefined();
		expect(result.notifiedUsers.length).toBeGreaterThanOrEqual(2);
	});

	it('should not count non-consecutive absences', async () => {
		// Create absences with a Present day in between
		await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-13'),
			status: 'Absent',
			recordedBy: testTeacher._id,
		});

		await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-14'),
			status: 'Present',
			recordedBy: testTeacher._id,
		});

		await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-15'),
			status: 'Absent',
			recordedBy: testTeacher._id,
		});

		const result = await checkConsecutiveAbsences(
			testStudent._id.toString(),
			testClass._id.toString()
		);

		expect(result.alertTriggered).toBe(false);
		expect(result.consecutiveAbsences).toBe(1);
	});

	it('should break consecutive count on Late status', async () => {
		// Create absences with a Late day in between
		await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-13'),
			status: 'Absent',
			recordedBy: testTeacher._id,
		});

		await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-14'),
			status: 'Late',
			recordedBy: testTeacher._id,
		});

		await AttendanceRecord.create({
			class: testClass._id,
			student: testStudent._id,
			date: new Date('2024-01-15'),
			status: 'Absent',
			recordedBy: testTeacher._id,
		});

		const result = await checkConsecutiveAbsences(
			testStudent._id.toString(),
			testClass._id.toString()
		);

		expect(result.alertTriggered).toBe(false);
		expect(result.consecutiveAbsences).toBe(1);
	});

	it('should include homeroom teacher and admin in notified users', async () => {
		// Create 3 consecutive absences
		for (let i = 0; i < 3; i++) {
			await AttendanceRecord.create({
				class: testClass._id,
				student: testStudent._id,
				date: new Date(`2024-01-${13 + i}`),
				status: 'Absent',
				recordedBy: testTeacher._id,
			});
		}

		const result = await checkConsecutiveAbsences(
			testStudent._id.toString(),
			testClass._id.toString()
		);

		expect(result.alertTriggered).toBe(true);
		expect(result.notifiedUsers).toContainEqual(testTeacher._id);
		expect(result.notifiedUsers).toContainEqual(testAdmin._id);
	});

	it('should work when class has no homeroom teacher', async () => {
		// Create class without homeroom teacher
		const classWithoutHomeroom = await Class.create({
			grade: 11,
			section: 'B',
			stream: 'Science',
			academicYear: '2024',
			students: [testStudent._id],
		});

		// Create 3 consecutive absences
		for (let i = 0; i < 3; i++) {
			await AttendanceRecord.create({
				class: classWithoutHomeroom._id,
				student: testStudent._id,
				date: new Date(`2024-01-${13 + i}`),
				status: 'Absent',
				recordedBy: testTeacher._id,
			});
		}

		const result = await checkConsecutiveAbsences(
			testStudent._id.toString(),
			classWithoutHomeroom._id.toString()
		);

		expect(result.alertTriggered).toBe(true);
		expect(result.notifiedUsers).toContainEqual(testAdmin._id);
	});

	it('should return notified user IDs when alert is triggered', async () => {
		// Create 3 consecutive absences
		for (let i = 0; i < 3; i++) {
			await AttendanceRecord.create({
				class: testClass._id,
				student: testStudent._id,
				date: new Date(`2024-01-${13 + i}`),
				status: 'Absent',
				recordedBy: testTeacher._id,
			});
		}

		const result = await checkConsecutiveAbsences(
			testStudent._id.toString(),
			testClass._id.toString()
		);

		expect(result.notifiedUsers).toBeDefined();
		expect(result.notifiedUsers.length).toBeGreaterThanOrEqual(2);
		expect(result.notifiedUsers).toContainEqual(testTeacher._id);
		expect(result.notifiedUsers).toContainEqual(testAdmin._id);
	});
});
