/**
 * Class Management Controller
 * Handles CRUD operations for class management
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6
 */

import Class from '../models/class.js';
import User from '../models/user.js';
import { catchAsync } from '../middleware/catchAsync.js';

/**
 * Create a new class
 * POST /api/v1/classes
 * Validates: Requirement 3.1
 */
export const createClass = catchAsync(async (req, res) => {
	const { grade, section, stream, homeroomTeacher, students, academicYear } = req.body;

	// Validate required fields
	if (!grade || !section || !academicYear) {
		return res.status(400).json({
			success: false,
			message: 'Grade, section, and academicYear are required',
		});
	}

	// Validate grade
	if (![9, 10, 11, 12].includes(grade)) {
		return res.status(400).json({
			success: false,
			message: 'Grade must be 9, 10, 11, or 12',
		});
	}

	// Validate stream requirement for grades 11 and 12
	if ((grade === 11 || grade === 12) && !stream) {
		return res.status(400).json({
			success: false,
			message: 'Grade 11 and 12 classes must have a valid stream',
		});
	}

	// Validate stream value if provided
	if (stream && !['Science', 'Commerce', 'Arts'].includes(stream)) {
		return res.status(400).json({
			success: false,
			message: 'Stream must be Science, Commerce, or Arts',
		});
	}

	// Check if class already exists
	const existingClass = await Class.findOne({ grade, section, academicYear });
	if (existingClass) {
		return res.status(409).json({
			success: false,
			message: 'Class with this grade, section, and academic year already exists',
		});
	}

	// Validate homeroom teacher if provided
	if (homeroomTeacher) {
		const teacher = await User.findById(homeroomTeacher);
		if (!teacher) {
			return res.status(404).json({
				success: false,
				message: 'Homeroom teacher not found',
			});
		}
		if (teacher.role !== 'Homeroom_Teacher' && teacher.role !== 'Teacher') {
			return res.status(400).json({
				success: false,
				message: 'Homeroom teacher must have Teacher or Homeroom_Teacher role',
			});
		}
	}

	// Validate students if provided
	if (students && students.length > 0) {
		const studentUsers = await User.find({ _id: { $in: students } });
		if (studentUsers.length !== students.length) {
			return res.status(404).json({
				success: false,
				message: 'One or more students not found',
			});
		}
		// Check if all are students
		const nonStudents = studentUsers.filter(user => user.role !== 'Student');
		if (nonStudents.length > 0) {
			return res.status(400).json({
				success: false,
				message: 'All enrolled users must have Student role',
			});
		}
	}

	// Create class
	const classData = {
		grade,
		section,
		academicYear,
	};

	if (stream) classData.stream = stream;
	if (homeroomTeacher) classData.homeroomTeacher = homeroomTeacher;
	if (students) classData.students = students;

	const newClass = await Class.create(classData);

	// Populate references
	await newClass.populate('homeroomTeacher', 'name lastname email');
	await newClass.populate('students', 'name lastname email');

	res.status(201).json({
		success: true,
		data: newClass,
	});
});

/**
 * Get all classes with optional filters
 * GET /api/v1/classes
 * Validates: Requirement 3.2
 */
export const getClasses = catchAsync(async (req, res) => {
	const { grade, academicYear } = req.query;

	// Build query
	const query = {};
	if (grade) query.grade = parseInt(grade);
	if (academicYear) query.academicYear = academicYear;

	// Fetch classes
	const classes = await Class.find(query)
		.populate('homeroomTeacher', 'name lastname email')
		.populate('students', 'name lastname email')
		.sort({ grade: 1, section: 1 });

	res.status(200).json({
		success: true,
		count: classes.length,
		data: classes,
	});
});

/**
 * Get a single class by ID
 * GET /api/v1/classes/:id
 * Validates: Requirement 3.2
 */
export const getClassById = catchAsync(async (req, res) => {
	const classDoc = await Class.findById(req.params.id)
		.populate('homeroomTeacher', 'name lastname email role')
		.populate('students', 'name lastname email grade');

	if (!classDoc) {
		return res.status(404).json({
			success: false,
			message: 'Class not found',
		});
	}

	res.status(200).json({
		success: true,
		data: classDoc,
	});
});

/**
 * Update a class
 * PUT /api/v1/classes/:id
 * Validates: Requirement 3.3
 */
export const updateClass = catchAsync(async (req, res) => {
	const { grade, section, stream, homeroomTeacher, academicYear } = req.body;

	// Find class
	const classDoc = await Class.findById(req.params.id);

	if (!classDoc) {
		return res.status(404).json({
			success: false,
			message: 'Class not found',
		});
	}

	// Update fields
	if (grade !== undefined) {
		if (![9, 10, 11, 12].includes(grade)) {
			return res.status(400).json({
				success: false,
				message: 'Grade must be 9, 10, 11, or 12',
			});
		}
		classDoc.grade = grade;
	}

	if (section !== undefined) classDoc.section = section;
	if (academicYear !== undefined) classDoc.academicYear = academicYear;

	// Handle stream updates
	if (stream !== undefined) {
		if (stream && !['Science', 'Commerce', 'Arts'].includes(stream)) {
			return res.status(400).json({
				success: false,
				message: 'Stream must be Science, Commerce, or Arts',
			});
		}
		classDoc.stream = stream;
	}

	// Validate stream requirement for grades 11 and 12
	if ((classDoc.grade === 11 || classDoc.grade === 12) && !classDoc.stream) {
		return res.status(400).json({
			success: false,
			message: 'Grade 11 and 12 classes must have a valid stream',
		});
	}

	// Validate homeroom teacher if provided
	if (homeroomTeacher !== undefined) {
		if (homeroomTeacher) {
			const teacher = await User.findById(homeroomTeacher);
			if (!teacher) {
				return res.status(404).json({
					success: false,
					message: 'Homeroom teacher not found',
				});
			}
			if (teacher.role !== 'Homeroom_Teacher' && teacher.role !== 'Teacher') {
				return res.status(400).json({
					success: false,
					message: 'Homeroom teacher must have Teacher or Homeroom_Teacher role',
				});
			}
		}
		classDoc.homeroomTeacher = homeroomTeacher;
	}

	// Save class
	await classDoc.save();

	// Populate references
	await classDoc.populate('homeroomTeacher', 'name lastname email');
	await classDoc.populate('students', 'name lastname email');

	res.status(200).json({
		success: true,
		data: classDoc,
	});
});

/**
 * Delete a class
 * DELETE /api/v1/classes/:id
 * Validates: Requirement 3.4
 */
export const deleteClass = catchAsync(async (req, res) => {
	const classDoc = await Class.findById(req.params.id);

	if (!classDoc) {
		return res.status(404).json({
			success: false,
			message: 'Class not found',
		});
	}

	// Delete class (does NOT cascade-delete related records per requirement)
	await Class.findByIdAndDelete(req.params.id);

	res.status(200).json({
		success: true,
		message: 'Class deleted successfully',
		data: {},
	});
});

/**
 * Enroll a student in a class
 * POST /api/v1/classes/:id/enroll
 * Validates: Requirement 3.5
 */
export const enrollStudent = catchAsync(async (req, res) => {
	const { studentId } = req.body;

	if (!studentId) {
		return res.status(400).json({
			success: false,
			message: 'Student ID is required',
		});
	}

	// Find class
	const classDoc = await Class.findById(req.params.id);

	if (!classDoc) {
		return res.status(404).json({
			success: false,
			message: 'Class not found',
		});
	}

	// Validate student exists
	const student = await User.findById(studentId);
	if (!student) {
		return res.status(404).json({
			success: false,
			message: 'Student not found',
		});
	}

	// Validate student role
	if (student.role !== 'Student') {
		return res.status(400).json({
			success: false,
			message: 'User must have Student role',
		});
	}

	// Check for duplicate enrollment
	if (classDoc.students.includes(studentId)) {
		return res.status(409).json({
			success: false,
			message: 'Student is already enrolled in this class',
		});
	}

	// Enroll student
	classDoc.students.push(studentId);
	await classDoc.save();

	// Update student's classSection
	student.classSection = classDoc._id;
	await student.save();

	// Populate references
	await classDoc.populate('homeroomTeacher', 'name lastname email');
	await classDoc.populate('students', 'name lastname email');

	res.status(200).json({
		success: true,
		message: 'Student enrolled successfully',
		data: classDoc,
	});
});

/**
 * Assign a homeroom teacher to a class
 * POST /api/v1/classes/:id/assign-teacher
 * Validates: Requirement 3.6
 */
export const assignHomeroomTeacher = catchAsync(async (req, res) => {
	const { teacherId } = req.body;

	if (!teacherId) {
		return res.status(400).json({
			success: false,
			message: 'Teacher ID is required',
		});
	}

	// Find class
	const classDoc = await Class.findById(req.params.id);

	if (!classDoc) {
		return res.status(404).json({
			success: false,
			message: 'Class not found',
		});
	}

	// Validate teacher exists
	const teacher = await User.findById(teacherId);
	if (!teacher) {
		return res.status(404).json({
			success: false,
			message: 'Teacher not found',
		});
	}

	// Validate teacher role
	if (teacher.role !== 'Homeroom_Teacher' && teacher.role !== 'Teacher') {
		return res.status(400).json({
			success: false,
			message: 'User must have Teacher or Homeroom_Teacher role',
		});
	}

	// Assign teacher
	classDoc.homeroomTeacher = teacherId;
	await classDoc.save();

	// Populate references
	await classDoc.populate('homeroomTeacher', 'name lastname email');
	await classDoc.populate('students', 'name lastname email');

	res.status(200).json({
		success: true,
		message: 'Homeroom teacher assigned successfully',
		data: classDoc,
	});
});
