/**
 * Integration Tests for Class Management API
 * Tests API endpoints and business logic
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6
 */

import 'dotenv/config';
import mongoose from 'mongoose';
import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import classRoutes from '../../routes/classes.js';
import Class from '../../models/class.js';
import User from '../../models/user.js';
import { hashPassword } from '../../utils/auth.js';

// Create test app
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1', classRoutes);

let adminToken;
let adminUser;
let teacherUser;
let studentUser;

// Connect to test database
beforeAll(async () => {
	const mongoUri = process.env.DATABASE_TEST || 'mongodb://localhost:27017/high-school-lms-test';
	await mongoose.connect(mongoUri);

	// Create test users
	const hashedPassword = await hashPassword('password123');

	adminUser = await User.create({
		name: 'Admin',
		lastname: 'User',
		email: 'admin-classes@test.com',
		password: hashedPassword,
		role: 'Admin',
	});

	teacherUser = await User.create({
		name: 'Teacher',
		lastname: 'User',
		email: 'teacher-classes@test.com',
		password: hashedPassword,
		role: 'Homeroom_Teacher',
	});

	studentUser = await User.create({
		name: 'Student',
		lastname: 'User',
		email: 'student-classes@test.com',
		password: hashedPassword,
		role: 'Student',
		grade: 9,
	});

	// Generate admin token
	adminToken = jwt.sign({ _id: adminUser._id }, process.env.JWT_SECRET, {
		expiresIn: '7d',
	});
});

// Clean up after all tests
afterAll(async () => {
	await User.deleteMany({ email: { $regex: '-classes@test.com' } });
	await Class.deleteMany({});
	await mongoose.connection.close();
});

// Clean up before each test
beforeEach(async () => {
	await Class.deleteMany({});
});

describe('Class Management API', () => {
	describe('POST /api/v1/classes - Create Class', () => {
		it('should create a class with required fields', async () => {
			const classData = {
				grade: 9,
				section: 'A',
				academicYear: '2024-2025',
			};

			const response = await request(app)
				.post('/api/v1/classes')
				.set('Cookie', `token=${adminToken}`)
				.send(classData)
				.expect(201);

			expect(response.body.success).toBe(true);
			expect(response.body.data.grade).toBe(9);
			expect(response.body.data.section).toBe('A');
			expect(response.body.data.academicYear).toBe('2024-2025');
		});

		it('should create a grade 11 class with stream', async () => {
			const classData = {
				grade: 11,
				section: 'A',
				stream: 'Science',
				academicYear: '2024-2025',
			};

			const response = await request(app)
				.post('/api/v1/classes')
				.set('Cookie', `token=${adminToken}`)
				.send(classData)
				.expect(201);

			expect(response.body.success).toBe(true);
			expect(response.body.data.stream).toBe('Science');
		});

		it('should reject grade 11 class without stream', async () => {
			const classData = {
				grade: 11,
				section: 'A',
				academicYear: '2024-2025',
			};

			const response = await request(app)
				.post('/api/v1/classes')
				.set('Cookie', `token=${adminToken}`)
				.send(classData)
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('stream');
		});

		it('should reject grade 12 class without stream', async () => {
			const classData = {
				grade: 12,
				section: 'B',
				academicYear: '2024-2025',
			};

			const response = await request(app)
				.post('/api/v1/classes')
				.set('Cookie', `token=${adminToken}`)
				.send(classData)
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('stream');
		});

		it('should reject invalid stream value', async () => {
			const classData = {
				grade: 11,
				section: 'A',
				stream: 'InvalidStream',
				academicYear: '2024-2025',
			};

			const response = await request(app)
				.post('/api/v1/classes')
				.set('Cookie', `token=${adminToken}`)
				.send(classData)
				.expect(400);

			expect(response.body.success).toBe(false);
		});

		it('should reject duplicate class', async () => {
			const classData = {
				grade: 10,
				section: 'A',
				academicYear: '2024-2025',
			};

			await request(app)
				.post('/api/v1/classes')
				.set('Cookie', `token=${adminToken}`)
				.send(classData)
				.expect(201);

			const response = await request(app)
				.post('/api/v1/classes')
				.set('Cookie', `token=${adminToken}`)
				.send(classData)
				.expect(409);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('already exists');
		});

		it('should create class with homeroom teacher', async () => {
			const classData = {
				grade: 9,
				section: 'A',
				academicYear: '2024-2025',
				homeroomTeacher: teacherUser._id.toString(),
			};

			const response = await request(app)
				.post('/api/v1/classes')
				.set('Cookie', `token=${adminToken}`)
				.send(classData)
				.expect(201);

			expect(response.body.success).toBe(true);
			expect(response.body.data.homeroomTeacher._id).toBe(teacherUser._id.toString());
		});

		it('should reject missing required fields', async () => {
			const response = await request(app)
				.post('/api/v1/classes')
				.set('Cookie', `token=${adminToken}`)
				.send({})
				.expect(400);

			expect(response.body.success).toBe(false);
		});
	});

	describe('GET /api/v1/classes - Get All Classes', () => {
		beforeEach(async () => {
			await Class.create([
				{ grade: 9, section: 'A', academicYear: '2024-2025' },
				{ grade: 10, section: 'B', academicYear: '2024-2025' },
				{ grade: 11, section: 'A', stream: 'Science', academicYear: '2024-2025' },
			]);
		});

		it('should get all classes', async () => {
			const response = await request(app)
				.get('/api/v1/classes')
				.set('Cookie', `token=${adminToken}`)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.count).toBe(3);
			expect(response.body.data).toHaveLength(3);
		});

		it('should filter classes by grade', async () => {
			const response = await request(app)
				.get('/api/v1/classes?grade=9')
				.set('Cookie', `token=${adminToken}`)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.count).toBe(1);
			expect(response.body.data[0].grade).toBe(9);
		});

		it('should filter classes by academic year', async () => {
			await Class.create({ grade: 9, section: 'C', academicYear: '2025-2026' });

			const response = await request(app)
				.get('/api/v1/classes?academicYear=2025-2026')
				.set('Cookie', `token=${adminToken}`)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.count).toBe(1);
			expect(response.body.data[0].academicYear).toBe('2025-2026');
		});
	});

	describe('GET /api/v1/classes/:id - Get Class By ID', () => {
		it('should get a class by ID', async () => {
			const classDoc = await Class.create({
				grade: 9,
				section: 'A',
				academicYear: '2024-2025',
			});

			const response = await request(app)
				.get(`/api/v1/classes/${classDoc._id}`)
				.set('Cookie', `token=${adminToken}`)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.data._id).toBe(classDoc._id.toString());
		});

		it('should return 404 for non-existent class', async () => {
			const fakeId = new mongoose.Types.ObjectId();

			const response = await request(app)
				.get(`/api/v1/classes/${fakeId}`)
				.set('Cookie', `token=${adminToken}`)
				.expect(404);

			expect(response.body.success).toBe(false);
		});
	});

	describe('PUT /api/v1/classes/:id - Update Class', () => {
		it('should update class fields', async () => {
			const classDoc = await Class.create({
				grade: 9,
				section: 'A',
				academicYear: '2024-2025',
			});

			const response = await request(app)
				.put(`/api/v1/classes/${classDoc._id}`)
				.set('Cookie', `token=${adminToken}`)
				.send({ section: 'B' })
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.data.section).toBe('B');
		});

		it('should enforce stream requirement when updating to grade 11', async () => {
			const classDoc = await Class.create({
				grade: 9,
				section: 'A',
				academicYear: '2024-2025',
			});

			const response = await request(app)
				.put(`/api/v1/classes/${classDoc._id}`)
				.set('Cookie', `token=${adminToken}`)
				.send({ grade: 11 })
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('stream');
		});

		it('should update grade 11 class with stream', async () => {
			const classDoc = await Class.create({
				grade: 9,
				section: 'A',
				academicYear: '2024-2025',
			});

			const response = await request(app)
				.put(`/api/v1/classes/${classDoc._id}`)
				.set('Cookie', `token=${adminToken}`)
				.send({ grade: 11, stream: 'Commerce' })
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.data.grade).toBe(11);
			expect(response.body.data.stream).toBe('Commerce');
		});

		it('should return 404 for non-existent class', async () => {
			const fakeId = new mongoose.Types.ObjectId();

			const response = await request(app)
				.put(`/api/v1/classes/${fakeId}`)
				.set('Cookie', `token=${adminToken}`)
				.send({ section: 'C' })
				.expect(404);

			expect(response.body.success).toBe(false);
		});
	});

	describe('DELETE /api/v1/classes/:id - Delete Class', () => {
		it('should delete a class', async () => {
			const classDoc = await Class.create({
				grade: 9,
				section: 'A',
				academicYear: '2024-2025',
			});

			const response = await request(app)
				.delete(`/api/v1/classes/${classDoc._id}`)
				.set('Cookie', `token=${adminToken}`)
				.expect(200);

			expect(response.body.success).toBe(true);

			const deletedClass = await Class.findById(classDoc._id);
			expect(deletedClass).toBeNull();
		});

		it('should return 404 for non-existent class', async () => {
			const fakeId = new mongoose.Types.ObjectId();

			const response = await request(app)
				.delete(`/api/v1/classes/${fakeId}`)
				.set('Cookie', `token=${adminToken}`)
				.expect(404);

			expect(response.body.success).toBe(false);
		});
	});

	describe('POST /api/v1/classes/:id/enroll - Enroll Student', () => {
		let classDoc;

		beforeEach(async () => {
			classDoc = await Class.create({
				grade: 9,
				section: 'A',
				academicYear: '2024-2025',
			});
		});

		it('should enroll a student in a class', async () => {
			const response = await request(app)
				.post(`/api/v1/classes/${classDoc._id}/enroll`)
				.set('Cookie', `token=${adminToken}`)
				.send({ studentId: studentUser._id.toString() })
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.data.students).toHaveLength(1);
			expect(response.body.data.students[0]._id).toBe(studentUser._id.toString());

			// Verify student's classSection was updated
			const updatedStudent = await User.findById(studentUser._id);
			expect(updatedStudent.classSection.toString()).toBe(classDoc._id.toString());
		});

		it('should reject duplicate enrollment', async () => {
			await request(app)
				.post(`/api/v1/classes/${classDoc._id}/enroll`)
				.set('Cookie', `token=${adminToken}`)
				.send({ studentId: studentUser._id.toString() })
				.expect(200);

			const response = await request(app)
				.post(`/api/v1/classes/${classDoc._id}/enroll`)
				.set('Cookie', `token=${adminToken}`)
				.send({ studentId: studentUser._id.toString() })
				.expect(409);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('already enrolled');
		});

		it('should reject non-student user', async () => {
			const response = await request(app)
				.post(`/api/v1/classes/${classDoc._id}/enroll`)
				.set('Cookie', `token=${adminToken}`)
				.send({ studentId: teacherUser._id.toString() })
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('Student role');
		});

		it('should reject missing studentId', async () => {
			const response = await request(app)
				.post(`/api/v1/classes/${classDoc._id}/enroll`)
				.set('Cookie', `token=${adminToken}`)
				.send({})
				.expect(400);

			expect(response.body.success).toBe(false);
		});

		it('should return 404 for non-existent student', async () => {
			const fakeId = new mongoose.Types.ObjectId();

			const response = await request(app)
				.post(`/api/v1/classes/${classDoc._id}/enroll`)
				.set('Cookie', `token=${adminToken}`)
				.send({ studentId: fakeId.toString() })
				.expect(404);

			expect(response.body.success).toBe(false);
		});
	});

	describe('POST /api/v1/classes/:id/assign-teacher - Assign Homeroom Teacher', () => {
		let classDoc;

		beforeEach(async () => {
			classDoc = await Class.create({
				grade: 9,
				section: 'A',
				academicYear: '2024-2025',
			});
		});

		it('should assign a homeroom teacher to a class', async () => {
			const response = await request(app)
				.post(`/api/v1/classes/${classDoc._id}/assign-teacher`)
				.set('Cookie', `token=${adminToken}`)
				.send({ teacherId: teacherUser._id.toString() })
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.data.homeroomTeacher._id).toBe(teacherUser._id.toString());
		});

		it('should reject non-teacher user', async () => {
			const response = await request(app)
				.post(`/api/v1/classes/${classDoc._id}/assign-teacher`)
				.set('Cookie', `token=${adminToken}`)
				.send({ teacherId: studentUser._id.toString() })
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('Teacher or Homeroom_Teacher role');
		});

		it('should reject missing teacherId', async () => {
			const response = await request(app)
				.post(`/api/v1/classes/${classDoc._id}/assign-teacher`)
				.set('Cookie', `token=${adminToken}`)
				.send({})
				.expect(400);

			expect(response.body.success).toBe(false);
		});

		it('should return 404 for non-existent teacher', async () => {
			const fakeId = new mongoose.Types.ObjectId();

			const response = await request(app)
				.post(`/api/v1/classes/${classDoc._id}/assign-teacher`)
				.set('Cookie', `token=${adminToken}`)
				.send({ teacherId: fakeId.toString() })
				.expect(404);

			expect(response.body.success).toBe(false);
		});
	});
});

