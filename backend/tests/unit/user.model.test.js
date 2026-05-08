import mongoose from 'mongoose';
import User from '../../models/user.js';

describe('User Model', () => {
  describe('Schema Validation', () => {
    it('should have role field with correct enum values', () => {
      const roleEnum = User.schema.path('role').enumValues;
      expect(roleEnum).toEqual(['Student', 'Teacher', 'Homeroom_Teacher', 'Admin']);
    });

    it('should require role field', () => {
      const roleRequired = User.schema.path('role').isRequired;
      expect(roleRequired).toBe(true);
    });

    it('should have isActive field with default true', () => {
      const isActiveDefault = User.schema.path('isActive').defaultValue;
      expect(isActiveDefault).toBe(true);
    });

    it('should have grade field with correct enum values', () => {
      const gradeEnum = User.schema.path('grade').options.enum;
      expect(gradeEnum).toEqual([9, 10, 11, 12]);
    });

    it('should have classSection field referencing Class model', () => {
      const classSection = User.schema.path('classSection');
      expect(classSection.instance).toBe('ObjectID');
      expect(classSection.options.ref).toBe('Class');
    });

    it('should have assignedSubjects array referencing Subject model', () => {
      const assignedSubjects = User.schema.path('assignedSubjects');
      expect(assignedSubjects.instance).toBe('Array');
      expect(assignedSubjects.caster.instance).toBe('ObjectID');
      expect(assignedSubjects.caster.options.ref).toBe('Subject');
    });

    it('should not have legacy Stripe fields', () => {
      expect(User.schema.path('stripe_account_id')).toBeUndefined();
      expect(User.schema.path('stripe_seller')).toBeUndefined();
      expect(User.schema.path('stripeSession')).toBeUndefined();
    });

    it('should not have old role enum values', () => {
      const roleEnum = User.schema.path('role').enumValues;
      expect(roleEnum).not.toContain('Subscriber');
      expect(roleEnum).not.toContain('Instructor');
    });
  });

  describe('User Creation', () => {
    it('should create a valid Student user', () => {
      const studentData = {
        name: 'John',
        lastname: 'Doe',
        email: 'john.doe@example.com',
        password: 'password123',
        role: 'Student',
        grade: 9,
        classSection: new mongoose.Types.ObjectId(),
      };

      const student = new User(studentData);
      const validationError = student.validateSync();
      expect(validationError).toBeUndefined();
      expect(student.role).toBe('Student');
      expect(student.grade).toBe(9);
      expect(student.isActive).toBe(true);
    });

    it('should create a valid Teacher user', () => {
      const teacherData = {
        name: 'Jane',
        lastname: 'Smith',
        email: 'jane.smith@example.com',
        password: 'password123',
        role: 'Teacher',
        assignedSubjects: [new mongoose.Types.ObjectId()],
      };

      const teacher = new User(teacherData);
      const validationError = teacher.validateSync();
      expect(validationError).toBeUndefined();
      expect(teacher.role).toBe('Teacher');
      expect(teacher.assignedSubjects).toHaveLength(1);
      expect(teacher.isActive).toBe(true);
    });

    it('should fail validation when role is missing', () => {
      const userData = {
        name: 'Test',
        lastname: 'User',
        email: 'test@example.com',
        password: 'password123',
      };

      const user = new User(userData);
      const validationError = user.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.role).toBeDefined();
    });

    it('should fail validation with invalid role', () => {
      const userData = {
        name: 'Test',
        lastname: 'User',
        email: 'test@example.com',
        password: 'password123',
        role: 'InvalidRole',
      };

      const user = new User(userData);
      const validationError = user.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.role).toBeDefined();
    });

    it('should fail validation with invalid grade', () => {
      const userData = {
        name: 'Test',
        lastname: 'User',
        email: 'test@example.com',
        password: 'password123',
        role: 'Student',
        grade: 8, // Invalid grade
      };

      const user = new User(userData);
      const validationError = user.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.grade).toBeDefined();
    });
  });
});
