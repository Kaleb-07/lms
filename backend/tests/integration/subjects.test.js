/**
 * Subject API Integration Tests
 * Tests the Subject CRUD endpoints
 * Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5
 */

import 'dotenv/config';
import mongoose from 'mongoose';
import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import Subject from '../../models/subject.js';
import User from '../../models/user.js';
import Class from '../../models/class.js';
import ClassSubject from '../../models/classSubject.js';
import subjectRoutes from '../../routes/subjects.js';

// Create Express app for testing
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1', subjectRoutes);

describe('Subject API Endpoints', () => {
	let adminToken;
	let adminUser;
	let teacherToken;
	let subjectId;

	// Connect to test database
	beforeAll(async () => {
		const mongoUri = process.env.DATABASE_TEST || 'mongodb://localhost:27017/high-school-lms-test';
		await mongoose.connect(mongoUri, {
			useNewUrlParser: true,
			useUnifiedTopology: true,
		});

		// Clean up any existing data first
		await User.deleteMany({});
		await Subject.deleteMany({});
		await Class.deleteMany({});
		await ClassSubject.deleteMany({});

		// Create admin user
		adminUser = await User.create({
			name: 'Admin',
			lastname: 'User',
			email: 'admin@test.com',
			password: 'password123',
			role: 'Admin',
			isActive: true,
		});
		adminToken = jwt.sign({ _id: adminUser._id }, process.env.JWT_SECRET, {
			expiresIn: '7d',
		});

		// Create teacher user for authorization tests
		const teacherUser = await User.create({
			name: 'Teacher',
			lastname: 'User',
			email: 'teacher@test.com',
			password: 'password123',
			role: 'Teacher',
			isActive: true,
		});
		teacherToken = jwt.sign({ _id: teacherUser._id }, process.env.JWT_SECRET, {
			expiresIn: '7d',
		});
	});

	// Clear subjects before each test
	beforeEach(async () => {
		await Subject.deleteMany({});
	});

	// Cleanup after all tests
	afterAll(async () => {
		await User.deleteMany({});
		await Subject.deleteMany({});
		await Class.deleteMany({});
		await ClassSubject.deleteMany({});
		await mongoose.connection.close();
	});

	describe('POST /api/v1/subjects - Create Subject', () => {
		it('should create a new subject with valid data', async () => {
			const subjectData = {
				name: 'Mathematics',
				grades: [9, 10, 11, 12],
			};

			const response = await request(app)
				.post('/api/v1/subjects')
				.set('Cookie', `token=${adminToken}`)
				.send(subjectData)
				.expect(201);

			expect(response.body.success).toBe(true);
			expect(response.body.data.name).toBe('Mathematics');
			expect(response.body.data.grades).toEqual([9, 10, 11, 12]);
			expect(response.body.data._id).toBeDefined();
		});

		it('should create subject for specific grades only', async () => {
			const subjectData = {
				name: 'Advanced Physics',
				grades: [11, 12],
			};

			const response = await request(app)
				.post('/api/v1/subjects')
				.set('Cookie', `token=${adminToken}`)
				.send(subjectData)
				.expect(201);

			expect(response.body.data.grades).toEqual([11, 12]);
		});

		it('should fail when name is missing', async () => {
			const subjectData = {
				grades: [9, 10],
			};

			const response = await request(app)
				.post('/api/v1/subjects')
				.set('Cookie', `token=${adminToken}`)
				.send(subjectData)
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('required');
		});

		it('should fail when grades is missing', async () => {
			const subjectData = {
				name: 'Chemistry',
			};

			const response = await request(app)
				.post('/api/v1/subjects')
				.set('Cookie', `token=${adminToken}`)
				.send(subjectData)
				.expect(400);

			expect(response.body.success).toBe(false);
		});

		it('should fail when subject name already exists', async () => {
			// Create first subject
			await Subject.create({
				name: 'Biology',
				grades: [9, 10],
			});

			// Try to create duplicate
			const response = await request(app)
				.post('/api/v1/subjects')
				.set('Cookie', `token=${adminToken}`)
				.send({
					name: 'Biology',
					grades: [11, 12],
				})
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('already exists');
		});

		it('should fail when grades contains invalid values', async () => {
			const subjectData = {
				name: 'History',
				grades: [9, 13], // 13 is invalid
			};

			const response = await request(app)
				.post('/api/v1/subjects')
				.set('Cookie', `token=${adminToken}`)
				.send(subjectData);

			// Should fail with validation error (400 or 500)
			expect([400, 500]).toContain(response.status);
			expect(response.body.success).toBeFalsy();
		});

		it('should fail when user is not authenticated', async () => {
			const response = await request(app)
				.post('/api/v1/subjects')
				.send({
					name: 'English',
					grades: [9, 10],
				})
				.expect(401);

			expect(response.body.success).toBe(false);
		});

		it('should fail when user is not Admin', async () => {
			const response = await request(app)
				.post('/api/v1/subjects')
				.set('Cookie', `token=${teacherToken}`)
				.send({
					name: 'English',
					grades: [9, 10],
				})
				.expect(403);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('Access denied');
		});
	});

	describe('GET /api/v1/subjects - Get All Subjects', () => {
		beforeEach(async () => {
			// Create test subjects
			await Subject.create([
				{ name: 'Mathematics', grades: [9, 10, 11, 12] },
				{ name: 'Physics', grades: [11, 12] },
				{ name: 'English', grades: [9, 10] },
			]);
		});

		it('should get all subjects', async () => {
			const response = await request(app)
				.get('/api/v1/subjects')
				.set('Cookie', `token=${adminToken}`)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.count).toBe(3);
			expect(response.body.data).toHaveLength(3);
		});

		it('should filter subjects by grade', async () => {
			const response = await request(app)
				.get('/api/v1/subjects?grade=11')
				.set('Cookie', `token=${adminToken}`)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.count).toBe(2); // Mathematics and Physics
			expect(response.body.data.every(s => s.grades.includes(11))).toBe(true);
		});

		it('should return empty array when no subjects match filter', async () => {
			await Subject.deleteMany({});

			const response = await request(app)
				.get('/api/v1/subjects')
				.set('Cookie', `token=${adminToken}`)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.count).toBe(0);
			expect(response.body.data).toEqual([]);
		});

		it('should fail with invalid grade filter', async () => {
			const response = await request(app)
				.get('/api/v1/subjects?grade=13')
				.set('Cookie', `token=${adminToken}`)
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('Invalid grade');
		});

		it('should fail when user is not authenticated', async () => {
			const response = await request(app)
				.get('/api/v1/subjects')
				.expect(401);

			expect(response.body.success).toBe(false);
		});
	});

	describe('GET /api/v1/subjects/:id - Get Subject By ID', () => {
		beforeEach(async () => {
			const subject = await Subject.create({
				name: 'Chemistry',
				grades: [10, 11, 12],
			});
			subjectId = subject._id;
		});

		it('should get subject by ID', async () => {
			const response = await request(app)
				.get(`/api/v1/subjects/${subjectId}`)
				.set('Cookie', `token=${adminToken}`)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.data.name).toBe('Chemistry');
			expect(response.body.data.grades).toEqual([10, 11, 12]);
		});

		it('should return 404 for non-existent subject', async () => {
			const fakeId = new mongoose.Types.ObjectId();

			const response = await request(app)
				.get(`/api/v1/subjects/${fakeId}`)
				.set('Cookie', `token=${adminToken}`)
				.expect(404);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('not found');
		});

		it('should fail with invalid ID format', async () => {
			const response = await request(app)
				.get('/api/v1/subjects/invalid-id')
				.set('Cookie', `token=${adminToken}`);

			// Should fail with error (400 or 500)
			expect([400, 500]).toContain(response.status);
			expect(response.body.success).toBeFalsy();
		});
	});

	describe('PUT /api/v1/subjects/:id - Update Subject', () => {
		beforeEach(async () => {
			const subject = await Subject.create({
				name: 'Biology',
				grades: [9, 10],
			});
			subjectId = subject._id;
		});

		it('should update subject name', async () => {
			const response = await request(app)
				.put(`/api/v1/subjects/${subjectId}`)
				.set('Cookie', `token=${adminToken}`)
				.send({ name: 'Advanced Biology' })
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.data.name).toBe('Advanced Biology');
			expect(response.body.data.grades).toEqual([9, 10]); // Unchanged
		});

		it('should update subject grades', async () => {
			const response = await request(app)
				.put(`/api/v1/subjects/${subjectId}`)
				.set('Cookie', `token=${adminToken}`)
				.send({ grades: [11, 12] })
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.data.grades).toEqual([11, 12]);
			expect(response.body.data.name).toBe('Biology'); // Unchanged
		});

		it('should update both name and grades', async () => {
			const response = await request(app)
				.put(`/api/v1/subjects/${subjectId}`)
				.set('Cookie', `token=${adminToken}`)
				.send({
					name: 'Life Sciences',
					grades: [10, 11, 12],
				})
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.data.name).toBe('Life Sciences');
			expect(response.body.data.grades).toEqual([10, 11, 12]);
		});

		it('should fail when updating to existing subject name', async () => {
			// Create another subject
			await Subject.create({
				name: 'Chemistry',
				grades: [11, 12],
			});

			const response = await request(app)
				.put(`/api/v1/subjects/${subjectId}`)
				.set('Cookie', `token=${adminToken}`)
				.send({ name: 'Chemistry' })
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('already exists');
		});

		it('should return 404 for non-existent subject', async () => {
			const fakeId = new mongoose.Types.ObjectId();

			const response = await request(app)
				.put(`/api/v1/subjects/${fakeId}`)
				.set('Cookie', `token=${adminToken}`)
				.send({ name: 'Updated Name' })
				.expect(404);

			expect(response.body.success).toBe(false);
		});
	});

	describe('DELETE /api/v1/subjects/:id - Delete Subject', () => {
		beforeEach(async () => {
			const subject = await Subject.create({
				name: 'History',
				grades: [9, 10, 11, 12],
			});
			subjectId = subject._id;
		});

		it('should delete subject', async () => {
			const response = await request(app)
				.delete(`/api/v1/subjects/${subjectId}`)
				.set('Cookie', `token=${adminToken}`)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.message).toContain('deleted successfully');

			// Verify subject is deleted
			const deletedSubject = await Subject.findById(subjectId);
			expect(deletedSubject).toBeNull();
		});

		it('should return 404 for non-existent subject', async () => {
			const fakeId = new mongoose.Types.ObjectId();

			const response = await request(app)
				.delete(`/api/v1/subjects/${fakeId}`)
				.set('Cookie', `token=${adminToken}`)
				.expect(404);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('not found');
		});

		it('should fail when user is not Admin', async () => {
			const response = await request(app)
				.delete(`/api/v1/subjects/${subjectId}`)
				.set('Cookie', `token=${teacherToken}`)
				.expect(403);

			expect(response.body.success).toBe(false);

			// Verify subject still exists
			const subject = await Subject.findById(subjectId);
			expect(subject).not.toBeNull();
		});
	});

	describe('POST /api/v1/subjects/assign-teacher - Assign Teacher to Subject in Class', () => {
		let testClass, testSubject, testTeacher;

		beforeEach(async () => {
			// Clear any existing test data first
			await ClassSubject.deleteMany({});
			
			// Create test class
			testClass = await Class.create({
				grade: 10,
				section: 'A',
				academicYear: '2024',
			});

			// Create test subject
			testSubject = await Subject.create({
				name: 'Mathematics',
				grades: [10, 11, 12],
			});

			// Create test teacher
			testTeacher = await User.create({
				name: 'John',
				lastname: 'Teacher',
				email: 'john.teacher@test.com',
				password: 'password123',
				role: 'Teacher',
				isActive: true,
			});
		});

		afterEach(async () => {
			await Class.deleteMany({ _id: testClass._id });
			await Subject.deleteMany({ _id: testSubject._id });
			await User.deleteMany({ _id: testTeacher._id });
			await ClassSubject.deleteMany({});
		});

		it('should assign teacher to subject in class', async () => {
			const response = await request(app)
				.post('/api/v1/subjects/assign-teacher')
				.set('Cookie', `token=${adminToken}`)
				.send({
					classId: testClass._id.toString(),
					subjectId: testSubject._id.toString(),
					teacherId: testTeacher._id.toString(),
				})
				.expect(201);

			expect(response.body.success).toBe(true);
			expect(response.body.data).toBeDefined();
			expect(response.body.data.class._id).toBe(testClass._id.toString());
			expect(response.body.data.subject._id).toBe(testSubject._id.toString());
			expect(response.body.data.teacher._id).toBe(testTeacher._id.toString());
		});

		it('should return 409 when teacher already assigned to same class-subject pair', async () => {
			// First assignment
			await ClassSubject.create({
				class: testClass._id,
				subject: testSubject._id,
				teacher: testTeacher._id,
			});

			// Try to assign again (even with different teacher)
			const anotherTeacher = await User.create({
				name: 'Jane',
				lastname: 'Teacher',
				email: 'jane.teacher@test.com',
				password: 'password123',
				role: 'Teacher',
				isActive: true,
			});

			const response = await request(app)
				.post('/api/v1/subjects/assign-teacher')
				.set('Cookie', `token=${adminToken}`)
				.send({
					classId: testClass._id.toString(),
					subjectId: testSubject._id.toString(),
					teacherId: anotherTeacher._id.toString(),
				})
				.expect(409);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('already assigned');

			// Clean up
			await User.deleteOne({ _id: anotherTeacher._id });
		});

		it('should fail when classId is missing', async () => {
			const response = await request(app)
				.post('/api/v1/subjects/assign-teacher')
				.set('Cookie', `token=${adminToken}`)
				.send({
					subjectId: testSubject._id.toString(),
					teacherId: testTeacher._id.toString(),
				})
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('required');
		});

		it('should fail when subjectId is missing', async () => {
			const response = await request(app)
				.post('/api/v1/subjects/assign-teacher')
				.set('Cookie', `token=${adminToken}`)
				.send({
					classId: testClass._id.toString(),
					teacherId: testTeacher._id.toString(),
				})
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('required');
		});

		it('should fail when teacherId is missing', async () => {
			const response = await request(app)
				.post('/api/v1/subjects/assign-teacher')
				.set('Cookie', `token=${adminToken}`)
				.send({
					classId: testClass._id.toString(),
					subjectId: testSubject._id.toString(),
				})
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('required');
		});

		it('should return 404 when class does not exist', async () => {
			const fakeId = new mongoose.Types.ObjectId();

			const response = await request(app)
				.post('/api/v1/subjects/assign-teacher')
				.set('Cookie', `token=${adminToken}`)
				.send({
					classId: fakeId.toString(),
					subjectId: testSubject._id.toString(),
					teacherId: testTeacher._id.toString(),
				})
				.expect(404);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('Class not found');
		});

		it('should return 404 when subject does not exist', async () => {
			const fakeId = new mongoose.Types.ObjectId();

			const response = await request(app)
				.post('/api/v1/subjects/assign-teacher')
				.set('Cookie', `token=${adminToken}`)
				.send({
					classId: testClass._id.toString(),
					subjectId: fakeId.toString(),
					teacherId: testTeacher._id.toString(),
				})
				.expect(404);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('Subject not found');
		});

		it('should return 404 when teacher does not exist', async () => {
			const fakeId = new mongoose.Types.ObjectId();

			const response = await request(app)
				.post('/api/v1/subjects/assign-teacher')
				.set('Cookie', `token=${adminToken}`)
				.send({
					classId: testClass._id.toString(),
					subjectId: testSubject._id.toString(),
					teacherId: fakeId.toString(),
				})
				.expect(404);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('Teacher not found');
		});

		it('should fail when user is not a Teacher or Homeroom_Teacher', async () => {
			const studentUser = await User.create({
				name: 'Student',
				lastname: 'User',
				email: 'student@test.com',
				password: 'password123',
				role: 'Student',
				grade: 10,
				isActive: true,
			});

			const response = await request(app)
				.post('/api/v1/subjects/assign-teacher')
				.set('Cookie', `token=${adminToken}`)
				.send({
					classId: testClass._id.toString(),
					subjectId: testSubject._id.toString(),
					teacherId: studentUser._id.toString(),
				})
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('Teacher or Homeroom_Teacher role');

			// Clean up
			await User.deleteOne({ _id: studentUser._id });
		});

		it('should allow Homeroom_Teacher to be assigned', async () => {
			const homeroomTeacher = await User.create({
				name: 'Homeroom',
				lastname: 'Teacher',
				email: 'homeroom@test.com',
				password: 'password123',
				role: 'Homeroom_Teacher',
				isActive: true,
			});

			const response = await request(app)
				.post('/api/v1/subjects/assign-teacher')
				.set('Cookie', `token=${adminToken}`)
				.send({
					classId: testClass._id.toString(),
					subjectId: testSubject._id.toString(),
					teacherId: homeroomTeacher._id.toString(),
				})
				.expect(201);

			expect(response.body.success).toBe(true);
			expect(response.body.data.teacher._id).toBe(homeroomTeacher._id.toString());

			// Clean up
			await User.deleteOne({ _id: homeroomTeacher._id });
		});

		it('should fail when user is not authenticated', async () => {
			const response = await request(app)
				.post('/api/v1/subjects/assign-teacher')
				.send({
					classId: testClass._id.toString(),
					subjectId: testSubject._id.toString(),
					teacherId: testTeacher._id.toString(),
				})
				.expect(401);

			expect(response.body.success).toBe(false);
		});

		it('should fail when user is not Admin', async () => {
			const response = await request(app)
				.post('/api/v1/subjects/assign-teacher')
				.set('Cookie', `token=${teacherToken}`)
				.send({
					classId: testClass._id.toString(),
					subjectId: testSubject._id.toString(),
					teacherId: testTeacher._id.toString(),
				})
				.expect(403);

			expect(response.body.success).toBe(false);
		});
	});

	describe('DELETE /api/v1/subjects/remove-from-class - Remove Subject from Class', () => {
		let testClass, testSubject, testTeacher, classSubjectId;

		beforeEach(async () => {
			// Create test class
			testClass = await Class.create({
				grade: 11,
				section: 'B',
				stream: 'Science',
				academicYear: '2024',
			});

			// Create test subject
			testSubject = await Subject.create({
				name: 'Physics',
				grades: [11, 12],
			});

			// Create test teacher
			testTeacher = await User.create({
				name: 'Physics',
				lastname: 'Teacher',
				email: 'physics.teacher@test.com',
				password: 'password123',
				role: 'Teacher',
				isActive: true,
			});

			// Create ClassSubject assignment
			const classSubject = await ClassSubject.create({
				class: testClass._id,
				subject: testSubject._id,
				teacher: testTeacher._id,
			});
			classSubjectId = classSubject._id;
		});

		afterEach(async () => {
			await Class.deleteMany({ _id: testClass._id });
			await Subject.deleteMany({ _id: testSubject._id });
			await User.deleteMany({ _id: testTeacher._id });
			await ClassSubject.deleteMany({});
		});

		it('should remove subject from class', async () => {
			const response = await request(app)
				.delete(`/api/v1/subjects/remove-from-class?classId=${testClass._id.toString()}&subjectId=${testSubject._id.toString()}`)
				.set('Cookie', `token=${adminToken}`)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.message).toContain('removed from class successfully');

			// Verify ClassSubject is deleted
			const deletedClassSubject = await ClassSubject.findById(classSubjectId);
			expect(deletedClassSubject).toBeNull();
		});

		it('should return 404 when ClassSubject does not exist', async () => {
			const anotherClass = await Class.create({
				grade: 12,
				section: 'C',
				stream: 'Commerce',
				academicYear: '2024',
			});

			const response = await request(app)
				.delete(`/api/v1/subjects/remove-from-class?classId=${anotherClass._id.toString()}&subjectId=${testSubject._id.toString()}`)
				.set('Cookie', `token=${adminToken}`)
				.expect(404);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('not found');

			// Clean up
			await Class.deleteOne({ _id: anotherClass._id });
		});

		it('should fail when classId is missing', async () => {
			const response = await request(app)
				.delete(`/api/v1/subjects/remove-from-class?subjectId=${testSubject._id.toString()}`)
				.set('Cookie', `token=${adminToken}`)
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('required');
		});

		it('should fail when subjectId is missing', async () => {
			const response = await request(app)
				.delete(`/api/v1/subjects/remove-from-class?classId=${testClass._id.toString()}`)
				.set('Cookie', `token=${adminToken}`)
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('required');
		});

		it('should fail when user is not authenticated', async () => {
			const response = await request(app)
				.delete(`/api/v1/subjects/remove-from-class?classId=${testClass._id.toString()}&subjectId=${testSubject._id.toString()}`)
				.expect(401);

			expect(response.body.success).toBe(false);
		});

		it('should fail when user is not Admin', async () => {
			const response = await request(app)
				.delete(`/api/v1/subjects/remove-from-class?classId=${testClass._id.toString()}&subjectId=${testSubject._id.toString()}`)
				.set('Cookie', `token=${teacherToken}`)
				.expect(403);

			expect(response.body.success).toBe(false);
		});
	});
});
