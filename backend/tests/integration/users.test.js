/**
 * User CRUD API Integration Tests
 * Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7
 */

import 'dotenv/config';
import mongoose from 'mongoose';
import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import User from '../../models/user.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { uploadFile } from '../../middleware/upload.js';
import {
	createUser,
	getUsers,
	getUserById,
	updateUser,
	deactivateUser,
} from '../../controllers/users.js';
import { importStudents } from '../../controllers/bulkImport.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Setup test app
const app = express();
app.use(express.json());
app.use(cookieParser());

// Setup routes
app.post('/api/v1/users', requireAuth, requireRole('Admin'), createUser);
app.get('/api/v1/users', requireAuth, requireRole('Admin'), getUsers);
app.get('/api/v1/users/:id', requireAuth, requireRole('Admin'), getUserById);
app.put('/api/v1/users/:id', requireAuth, requireRole('Admin'), updateUser);
app.patch('/api/v1/users/:id/deactivate', requireAuth, requireRole('Admin'), deactivateUser);
app.post('/api/v1/users/import', requireAuth, requireRole('Admin'), uploadFile.single('file'), importStudents);

describe('User CRUD API', () => {
	let adminUser;
	let adminToken;
	let studentUser;
	let teacherUser;

	beforeAll(async () => {
		// Connect to test database
		await mongoose.connect(process.env.DATABASE_TEST || 'mongodb://localhost:27017/lms-test', {
			useNewUrlParser: true,
			useUnifiedTopology: true,
		});
	});

	afterAll(async () => {
		await mongoose.connection.close();
	});

	beforeEach(async () => {
		// Clear users collection
		await User.deleteMany({});

		// Create admin user
		adminUser = await User.create({
			name: 'Admin',
			lastname: 'User',
			email: 'admin@test.com',
			password: 'hashedpassword',
			role: 'Admin',
			isActive: true,
		});

		// Generate admin token
		adminToken = jwt.sign({ _id: adminUser._id }, process.env.JWT_SECRET, {
			expiresIn: '7d',
		});
	});

	describe('POST /api/v1/users - Create User', () => {
		it('should create a Student user with all required fields', async () => {
			const studentData = {
				name: 'John',
				lastname: 'Doe',
				email: 'john.doe@test.com',
				password: 'password123',
				role: 'Student',
				grade: 9,
			};

			const response = await request(app)
				.post('/api/v1/users')
				.set('Cookie', [`token=${adminToken}`])
				.send(studentData)
				.expect(201);

			expect(response.body.success).toBe(true);
			expect(response.body.data.name).toBe('John');
			expect(response.body.data.lastname).toBe('Doe');
			expect(response.body.data.email).toBe('john.doe@test.com');
			expect(response.body.data.role).toBe('Student');
			expect(response.body.data.grade).toBe(9);
			expect(response.body.data.password).toBeUndefined(); // Password should not be returned
			expect(response.body.data.isActive).toBe(true);
		});

		it('should create a Teacher user with assigned subjects', async () => {
			const subjectId = new mongoose.Types.ObjectId();
			const teacherData = {
				name: 'Jane',
				lastname: 'Smith',
				email: 'jane.smith@test.com',
				password: 'password123',
				role: 'Teacher',
				assignedSubjects: [subjectId],
			};

			const response = await request(app)
				.post('/api/v1/users')
				.set('Cookie', [`token=${adminToken}`])
				.send(teacherData)
				.expect(201);

			expect(response.body.success).toBe(true);
			expect(response.body.data.role).toBe('Teacher');
			expect(response.body.data.assignedSubjects).toHaveLength(1);
			expect(response.body.data.assignedSubjects[0].toString()).toBe(subjectId.toString());
		});

		it('should reject user creation with missing required fields', async () => {
			const invalidData = {
				name: 'Test',
				email: 'test@test.com',
				// Missing lastname, password, role
			};

			const response = await request(app)
				.post('/api/v1/users')
				.set('Cookie', [`token=${adminToken}`])
				.send(invalidData)
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('required');
		});

		it('should reject user creation with password less than 6 characters', async () => {
			const invalidData = {
				name: 'Test',
				lastname: 'User',
				email: 'test@test.com',
				password: '12345', // Too short
				role: 'Student',
			};

			const response = await request(app)
				.post('/api/v1/users')
				.set('Cookie', [`token=${adminToken}`])
				.send(invalidData)
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('6 characters');
		});

		it('should reject user creation with duplicate email', async () => {
			const userData = {
				name: 'Test',
				lastname: 'User',
				email: 'duplicate@test.com',
				password: 'password123',
				role: 'Student',
			};

			// Create first user
			await request(app)
				.post('/api/v1/users')
				.set('Cookie', [`token=${adminToken}`])
				.send(userData)
				.expect(201);

			// Try to create second user with same email
			const response = await request(app)
				.post('/api/v1/users')
				.set('Cookie', [`token=${adminToken}`])
				.send(userData)
				.expect(409);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('Email already exists');
		});

		it('should reject user creation with invalid role', async () => {
			const invalidData = {
				name: 'Test',
				lastname: 'User',
				email: 'test@test.com',
				password: 'password123',
				role: 'InvalidRole',
			};

			const response = await request(app)
				.post('/api/v1/users')
				.set('Cookie', [`token=${adminToken}`])
				.send(invalidData)
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('Role must be one of');
		});
	});

	describe('GET /api/v1/users - Get All Users', () => {
		beforeEach(async () => {
			// Create test users
			studentUser = await User.create({
				name: 'Student',
				lastname: 'One',
				email: 'student@test.com',
				password: 'hashedpassword',
				role: 'Student',
				grade: 10,
			});

			teacherUser = await User.create({
				name: 'Teacher',
				lastname: 'One',
				email: 'teacher@test.com',
				password: 'hashedpassword',
				role: 'Teacher',
			});
		});

		it('should return all users', async () => {
			const response = await request(app)
				.get('/api/v1/users')
				.set('Cookie', [`token=${adminToken}`])
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.count).toBe(3); // admin + student + teacher
			expect(response.body.data).toHaveLength(3);
		});

		it('should filter users by role', async () => {
			const response = await request(app)
				.get('/api/v1/users?role=Student')
				.set('Cookie', [`token=${adminToken}`])
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.count).toBe(1);
			expect(response.body.data[0].role).toBe('Student');
		});

		it('should not return passwords', async () => {
			const response = await request(app)
				.get('/api/v1/users')
				.set('Cookie', [`token=${adminToken}`])
				.expect(200);

			response.body.data.forEach((user) => {
				expect(user.password).toBeUndefined();
			});
		});
	});

	describe('GET /api/v1/users/:id - Get User By ID', () => {
		beforeEach(async () => {
			studentUser = await User.create({
				name: 'Student',
				lastname: 'One',
				email: 'student@test.com',
				password: 'hashedpassword',
				role: 'Student',
				grade: 10,
			});
		});

		it('should return a user by ID', async () => {
			const response = await request(app)
				.get(`/api/v1/users/${studentUser._id}`)
				.set('Cookie', [`token=${adminToken}`])
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.data._id.toString()).toBe(studentUser._id.toString());
			expect(response.body.data.name).toBe('Student');
			expect(response.body.data.password).toBeUndefined();
		});

		it('should return 404 for non-existent user', async () => {
			const fakeId = new mongoose.Types.ObjectId();
			const response = await request(app)
				.get(`/api/v1/users/${fakeId}`)
				.set('Cookie', [`token=${adminToken}`])
				.expect(404);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('not found');
		});
	});

	describe('PUT /api/v1/users/:id - Update User', () => {
		beforeEach(async () => {
			studentUser = await User.create({
				name: 'Student',
				lastname: 'One',
				email: 'student@test.com',
				password: 'hashedpassword',
				role: 'Student',
				grade: 10,
			});
		});

		it('should update user profile fields', async () => {
			const updateData = {
				name: 'Updated',
				lastname: 'Name',
				grade: 11,
			};

			const response = await request(app)
				.put(`/api/v1/users/${studentUser._id}`)
				.set('Cookie', [`token=${adminToken}`])
				.send(updateData)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.data.name).toBe('Updated');
			expect(response.body.data.lastname).toBe('Name');
			expect(response.body.data.grade).toBe(11);
		});

		it('should update email if not duplicate', async () => {
			const updateData = {
				email: 'newemail@test.com',
			};

			const response = await request(app)
				.put(`/api/v1/users/${studentUser._id}`)
				.set('Cookie', [`token=${adminToken}`])
				.send(updateData)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.data.email).toBe('newemail@test.com');
		});

		it('should reject email update if duplicate', async () => {
			// Create another user
			await User.create({
				name: 'Another',
				lastname: 'User',
				email: 'existing@test.com',
				password: 'hashedpassword',
				role: 'Student',
			});

			const updateData = {
				email: 'existing@test.com',
			};

			const response = await request(app)
				.put(`/api/v1/users/${studentUser._id}`)
				.set('Cookie', [`token=${adminToken}`])
				.send(updateData)
				.expect(409);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('Email already exists');
		});

		it('should return 404 for non-existent user', async () => {
			const fakeId = new mongoose.Types.ObjectId();
			const response = await request(app)
				.put(`/api/v1/users/${fakeId}`)
				.set('Cookie', [`token=${adminToken}`])
				.send({ name: 'Test' })
				.expect(404);

			expect(response.body.success).toBe(false);
		});
	});

	describe('PATCH /api/v1/users/:id/deactivate - Deactivate User', () => {
		beforeEach(async () => {
			studentUser = await User.create({
				name: 'Student',
				lastname: 'One',
				email: 'student@test.com',
				password: 'hashedpassword',
				role: 'Student',
				grade: 10,
				isActive: true,
			});
		});

		it('should deactivate a user account', async () => {
			const response = await request(app)
				.patch(`/api/v1/users/${studentUser._id}/deactivate`)
				.set('Cookie', [`token=${adminToken}`])
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.data.isActive).toBe(false);
			expect(response.body.message).toContain('deactivated');

			// Verify in database
			const updatedUser = await User.findById(studentUser._id);
			expect(updatedUser.isActive).toBe(false);
		});

		it('should preserve user data when deactivating', async () => {
			const response = await request(app)
				.patch(`/api/v1/users/${studentUser._id}/deactivate`)
				.set('Cookie', [`token=${adminToken}`])
				.expect(200);

			expect(response.body.data.name).toBe('Student');
			expect(response.body.data.email).toBe('student@test.com');
			expect(response.body.data.role).toBe('Student');
			expect(response.body.data.grade).toBe(10);
		});

		it('should return 404 for non-existent user', async () => {
			const fakeId = new mongoose.Types.ObjectId();
			const response = await request(app)
				.patch(`/api/v1/users/${fakeId}/deactivate`)
				.set('Cookie', [`token=${adminToken}`])
				.expect(404);

			expect(response.body.success).toBe(false);
		});
	});

	describe('Authentication and Authorization', () => {
		it('should reject requests without token', async () => {
			const response = await request(app).get('/api/v1/users').expect(401);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('Authentication required');
		});

		it('should reject requests from non-Admin users', async () => {
			// Create a student user
			const student = await User.create({
				name: 'Student',
				lastname: 'User',
				email: 'student@test.com',
				password: 'hashedpassword',
				role: 'Student',
				isActive: true,
			});

			const studentToken = jwt.sign({ _id: student._id }, process.env.JWT_SECRET, {
				expiresIn: '7d',
			});

			const response = await request(app)
				.get('/api/v1/users')
				.set('Cookie', [`token=${studentToken}`])
				.expect(403);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('Access denied');
		});

		it('should reject requests from deactivated users', async () => {
			// Deactivate admin user
			adminUser.isActive = false;
			await adminUser.save();

			const response = await request(app)
				.get('/api/v1/users')
				.set('Cookie', [`token=${adminToken}`])
				.expect(403);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('deactivated');
		});
	});

	describe('POST /api/v1/users/import - Bulk Import Students', () => {
		const testFilesDir = path.join(__dirname, '../test-files');

		// Helper function to create Excel file
		const createExcelFile = async (filename, rows) => {
			if (!fs.existsSync(testFilesDir)) {
				fs.mkdirSync(testFilesDir, { recursive: true });
			}

			const workbook = new ExcelJS.Workbook();
			const worksheet = workbook.addWorksheet('Students');

			// Add header row
			worksheet.addRow(['name', 'lastname', 'email', 'grade', 'classSection']);

			// Add data rows
			rows.forEach((row) => worksheet.addRow(row));

			const filePath = path.join(testFilesDir, filename);
			await workbook.xlsx.writeFile(filePath);
			return filePath;
		};

		// Clean up test files after each test
		afterEach(() => {
			if (fs.existsSync(testFilesDir)) {
				const files = fs.readdirSync(testFilesDir);
				files.forEach((file) => {
					fs.unlinkSync(path.join(testFilesDir, file));
				});
				fs.rmdirSync(testFilesDir);
			}
		});

		it('should successfully import valid student records', async () => {
			const filePath = await createExcelFile('valid-students.xlsx', [
				['John', 'Doe', 'john.doe@test.com', 9, null],
				['Jane', 'Smith', 'jane.smith@test.com', 10, null],
				['Bob', 'Johnson', 'bob.johnson@test.com', 11, null],
			]);

			const response = await request(app)
				.post('/api/v1/users/import')
				.set('Cookie', [`token=${adminToken}`])
				.attach('file', filePath)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.created).toBe(3);
			expect(response.body.errors).toHaveLength(0);

			// Verify users were created in database
			const users = await User.find({ role: 'Student' });
			expect(users).toHaveLength(3);
			expect(users.map((u) => u.email)).toContain('john.doe@test.com');
			expect(users.map((u) => u.email)).toContain('jane.smith@test.com');
			expect(users.map((u) => u.email)).toContain('bob.johnson@test.com');
		});

		it('should skip duplicate emails and report errors (Requirement 2.7)', async () => {
			// Create an existing user
			await User.create({
				name: 'Existing',
				lastname: 'User',
				email: 'existing@test.com',
				password: 'hashedpassword',
				role: 'Student',
			});

			const filePath = await createExcelFile('with-duplicates.xlsx', [
				['John', 'Doe', 'john.doe@test.com', 9, null],
				['Existing', 'User', 'existing@test.com', 10, null], // Duplicate
				['Jane', 'Smith', 'jane.smith@test.com', 11, null],
			]);

			const response = await request(app)
				.post('/api/v1/users/import')
				.set('Cookie', [`token=${adminToken}`])
				.attach('file', filePath)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.created).toBe(2); // Only 2 created
			expect(response.body.errors).toHaveLength(1);
			expect(response.body.errors[0].email).toBe('existing@test.com');
			expect(response.body.errors[0].reason).toContain('Duplicate email');
		});

		it('should reject rows with missing required fields', async () => {
			const filePath = await createExcelFile('missing-fields.xlsx', [
				['John', 'Doe', 'john.doe@test.com', 9, null], // Valid
				['Jane', '', 'jane.smith@test.com', 10, null], // Missing lastname
				['', 'Johnson', 'bob.johnson@test.com', 11, null], // Missing name
				['Alice', 'Brown', '', 12, null], // Missing email
			]);

			const response = await request(app)
				.post('/api/v1/users/import')
				.set('Cookie', [`token=${adminToken}`])
				.attach('file', filePath)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.created).toBe(1); // Only first row is valid
			expect(response.body.errors).toHaveLength(3);
			expect(response.body.errors.every((e) => e.reason.includes('Missing required fields'))).toBe(true);
		});

		it('should reject rows with invalid email format', async () => {
			const filePath = await createExcelFile('invalid-emails.xlsx', [
				['John', 'Doe', 'john.doe@test.com', 9, null], // Valid
				['Jane', 'Smith', 'invalid-email', 10, null], // Invalid email
				['Bob', 'Johnson', 'another@invalid', 11, null], // Invalid email
			]);

			const response = await request(app)
				.post('/api/v1/users/import')
				.set('Cookie', [`token=${adminToken}`])
				.attach('file', filePath)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.created).toBe(1);
			expect(response.body.errors).toHaveLength(2);
			expect(response.body.errors.every((e) => e.reason.includes('Invalid email format'))).toBe(true);
		});

		it('should reject rows with invalid grade values', async () => {
			const filePath = await createExcelFile('invalid-grades.xlsx', [
				['John', 'Doe', 'john.doe@test.com', 9, null], // Valid
				['Jane', 'Smith', 'jane.smith@test.com', 8, null], // Invalid grade
				['Bob', 'Johnson', 'bob.johnson@test.com', 13, null], // Invalid grade
			]);

			const response = await request(app)
				.post('/api/v1/users/import')
				.set('Cookie', [`token=${adminToken}`])
				.attach('file', filePath)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.created).toBe(1);
			expect(response.body.errors).toHaveLength(2);
			expect(response.body.errors.every((e) => e.reason.includes('Invalid grade'))).toBe(true);
		});

		it('should return 400 if no file is uploaded', async () => {
			const response = await request(app)
				.post('/api/v1/users/import')
				.set('Cookie', [`token=${adminToken}`])
				.expect(400);

			expect(response.body.success).toBe(false);
			expect(response.body.message).toContain('No file uploaded');
		});

		it('should handle empty Excel files gracefully', async () => {
			const workbook = new ExcelJS.Workbook();
			const worksheet = workbook.addWorksheet('Students');
			// Only header, no data rows
			worksheet.addRow(['name', 'lastname', 'email', 'grade', 'classSection']);

			const filePath = path.join(testFilesDir, 'empty.xlsx');
			if (!fs.existsSync(testFilesDir)) {
				fs.mkdirSync(testFilesDir, { recursive: true });
			}
			await workbook.xlsx.writeFile(filePath);

			const response = await request(app)
				.post('/api/v1/users/import')
				.set('Cookie', [`token=${adminToken}`])
				.attach('file', filePath)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.created).toBe(0);
			expect(response.body.errors).toHaveLength(0);
		});

		it('should create students with all fields including grade and classSection', async () => {
			const classId = new mongoose.Types.ObjectId();
			const filePath = await createExcelFile('complete-students.xlsx', [
				['John', 'Doe', 'john.doe@test.com', 9, classId.toString()],
				['Jane', 'Smith', 'jane.smith@test.com', 10, classId.toString()],
			]);

			const response = await request(app)
				.post('/api/v1/users/import')
				.set('Cookie', [`token=${adminToken}`])
				.attach('file', filePath)
				.expect(200);

			expect(response.body.success).toBe(true);
			expect(response.body.created).toBe(2);

			// Verify users have grade and classSection
			const users = await User.find({ email: { $in: ['john.doe@test.com', 'jane.smith@test.com'] } });
			expect(users).toHaveLength(2);
			users.forEach((user) => {
				expect(user.grade).toBeDefined();
				expect(user.classSection).toBeDefined();
			});
		});
	});
});
