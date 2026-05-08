/**
 * Subject Model Unit Tests
 * Tests the Subject model validation and schema
 */

import mongoose from 'mongoose';
import Subject from '../../models/subject.js';

describe('Subject Model', () => {
	// Connect to test database before tests
	beforeAll(async () => {
		const mongoUri = process.env.DATABASE || 'mongodb://localhost:27017/high-school-lms-test';
		await mongoose.connect(mongoUri);
	});

	// Clear subjects collection before each test
	beforeEach(async () => {
		await Subject.deleteMany({});
	});

	// Disconnect after all tests
	afterAll(async () => {
		await mongoose.connection.close();
	});

	describe('Schema Validation', () => {
		it('should create a valid subject with name and grades', async () => {
			const subjectData = {
				name: 'Mathematics',
				grades: [9, 10, 11, 12],
			};

			const subject = await Subject.create(subjectData);

			expect(subject.name).toBe('Mathematics');
			expect(subject.grades).toEqual([9, 10, 11, 12]);
			expect(subject._id).toBeDefined();
			expect(subject.createdAt).toBeDefined();
			expect(subject.updatedAt).toBeDefined();
		});

		it('should trim whitespace from name', async () => {
			const subject = await Subject.create({
				name: '  Physics  ',
				grades: [11, 12],
			});

			expect(subject.name).toBe('Physics');
		});

		it('should fail validation when name is missing', async () => {
			const subjectData = {
				grades: [9, 10],
			};

			await expect(Subject.create(subjectData)).rejects.toThrow();
		});

		it('should fail validation when grades is missing', async () => {
			const subjectData = {
				name: 'Chemistry',
			};

			await expect(Subject.create(subjectData)).rejects.toThrow();
		});

		it('should fail validation when grades is empty array', async () => {
			const subjectData = {
				name: 'Biology',
				grades: [],
			};

			await expect(Subject.create(subjectData)).rejects.toThrow();
		});

		it('should fail validation when grades contains invalid values', async () => {
			const subjectData = {
				name: 'History',
				grades: [9, 13], // 13 is invalid
			};

			await expect(Subject.create(subjectData)).rejects.toThrow();
		});

		it('should accept subject for specific grades only', async () => {
			const subject = await Subject.create({
				name: 'Advanced Physics',
				grades: [11, 12],
			});

			expect(subject.grades).toEqual([11, 12]);
		});

		it('should accept subject for single grade', async () => {
			const subject = await Subject.create({
				name: 'Grade 9 Orientation',
				grades: [9],
			});

			expect(subject.grades).toEqual([9]);
		});
	});

	describe('Edge Cases', () => {
		it('should handle duplicate grades in array', async () => {
			const subject = await Subject.create({
				name: 'English',
				grades: [9, 10, 10, 11],
			});

			// MongoDB will store duplicates as-is
			expect(subject.grades).toEqual([9, 10, 10, 11]);
		});

		it('should handle all valid grade levels', async () => {
			const subject = await Subject.create({
				name: 'Physical Education',
				grades: [9, 10, 11, 12],
			});

			expect(subject.grades).toHaveLength(4);
			expect(subject.grades).toEqual([9, 10, 11, 12]);
		});
	});
});
