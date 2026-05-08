/**
 * Unit Tests for Class Model
 * Tests model validation and business logic
 */

import mongoose from 'mongoose';
import Class from '../../models/class.js';

describe('Class Model', () => {
	describe('Schema Validation', () => {
		it('should have grade field with correct enum values', () => {
			const gradeEnum = Class.schema.path('grade').options.enum;
			expect(gradeEnum).toEqual([9, 10, 11, 12]);
		});

		it('should require grade field', () => {
			const gradeRequired = Class.schema.path('grade').isRequired;
			expect(gradeRequired).toBe(true);
		});

		it('should require section field', () => {
			const sectionRequired = Class.schema.path('section').isRequired;
			expect(sectionRequired).toBe(true);
		});

		it('should require academicYear field', () => {
			const academicYearRequired = Class.schema.path('academicYear').isRequired;
			expect(academicYearRequired).toBe(true);
		});

		it('should have stream field with correct enum values', () => {
			const streamEnum = Class.schema.path('stream').options.enum;
			expect(streamEnum).toEqual(['Science', 'Commerce', 'Arts', '']);
		});

		it('should have homeroomTeacher field referencing User model', () => {
			const homeroomTeacher = Class.schema.path('homeroomTeacher');
			expect(homeroomTeacher.instance).toBe('ObjectID');
			expect(homeroomTeacher.options.ref).toBe('User');
		});

		it('should have students array referencing User model', () => {
			const students = Class.schema.path('students');
			expect(students.instance).toBe('Array');
			expect(students.caster.instance).toBe('ObjectID');
			expect(students.caster.options.ref).toBe('User');
		});

		it('should have compound unique index on grade-section-academicYear', () => {
			const indexes = Class.schema.indexes();
			const compoundIndex = indexes.find(
				(idx) => idx[0].grade && idx[0].section && idx[0].academicYear
			);
			expect(compoundIndex).toBeDefined();
			expect(compoundIndex[1].unique).toBe(true);
		});
	});

	describe('Field Validation', () => {
		it('should fail validation when required fields are missing', () => {
			const classDoc = new Class({});
			const validationError = classDoc.validateSync();
			
			expect(validationError).toBeDefined();
			expect(validationError.errors.grade).toBeDefined();
			expect(validationError.errors.section).toBeDefined();
			expect(validationError.errors.academicYear).toBeDefined();
		});

		it('should create a valid class with required fields', () => {
			const classDoc = new Class({
				grade: 9,
				section: 'A',
				academicYear: '2024-2025',
			});

			const validationError = classDoc.validateSync();
			expect(validationError).toBeUndefined();
			expect(classDoc.grade).toBe(9);
			expect(classDoc.section).toBe('A');
			expect(classDoc.academicYear).toBe('2024-2025');
		});

		it('should fail validation with invalid grade', () => {
			const classDoc = new Class({
				grade: 8,
				section: 'A',
				academicYear: '2024-2025',
			});

			const validationError = classDoc.validateSync();
			expect(validationError).toBeDefined();
			expect(validationError.errors.grade).toBeDefined();
		});

		it('should accept all valid grade values', () => {
			const grades = [9, 10, 11, 12];

			grades.forEach((grade) => {
				const classDoc = new Class({
					grade,
					section: 'A',
					academicYear: '2024-2025',
					stream: grade >= 11 ? 'Science' : '',
				});

				const validationError = classDoc.validateSync();
				expect(validationError).toBeUndefined();
				expect(classDoc.grade).toBe(grade);
			});
		});

		it('should convert section to uppercase', () => {
			const classDoc = new Class({
				grade: 9,
				section: 'a',
				academicYear: '2024-2025',
			});

			expect(classDoc.section).toBe('A');
		});

		it('should trim whitespace from section', () => {
			const classDoc = new Class({
				grade: 9,
				section: '  B  ',
				academicYear: '2024-2025',
			});

			expect(classDoc.section).toBe('B');
		});

		it('should accept valid stream values', () => {
			const streams = ['Science', 'Commerce', 'Arts'];

			streams.forEach((stream) => {
				const classDoc = new Class({
					grade: 11,
					section: 'A',
					stream,
					academicYear: '2024-2025',
				});

				const validationError = classDoc.validateSync();
				expect(validationError).toBeUndefined();
				expect(classDoc.stream).toBe(stream);
			});
		});

		it('should fail validation with invalid stream', () => {
			const classDoc = new Class({
				grade: 11,
				section: 'A',
				stream: 'InvalidStream',
				academicYear: '2024-2025',
			});

			const validationError = classDoc.validateSync();
			expect(validationError).toBeDefined();
			expect(validationError.errors.stream).toBeDefined();
		});
	});

	describe('Optional Fields', () => {
		it('should accept homeroomTeacher reference', () => {
			const teacherId = new mongoose.Types.ObjectId();
			const classDoc = new Class({
				grade: 9,
				section: 'A',
				academicYear: '2024-2025',
				homeroomTeacher: teacherId,
			});

			const validationError = classDoc.validateSync();
			expect(validationError).toBeUndefined();
			expect(classDoc.homeroomTeacher.toString()).toBe(teacherId.toString());
		});

		it('should accept students array', () => {
			const studentIds = [
				new mongoose.Types.ObjectId(),
				new mongoose.Types.ObjectId(),
			];

			const classDoc = new Class({
				grade: 9,
				section: 'A',
				academicYear: '2024-2025',
				students: studentIds,
			});

			const validationError = classDoc.validateSync();
			expect(validationError).toBeUndefined();
			expect(classDoc.students).toHaveLength(2);
			expect(classDoc.students[0].toString()).toBe(studentIds[0].toString());
		});

		it('should initialize with empty students array by default', () => {
			const classDoc = new Class({
				grade: 9,
				section: 'A',
				academicYear: '2024-2025',
			});

			expect(classDoc.students).toEqual([]);
		});

		it('should default stream to empty string', () => {
			const classDoc = new Class({
				grade: 9,
				section: 'A',
				academicYear: '2024-2025',
			});

			expect(classDoc.stream).toBe('');
		});
	});
});
