/**
 * Attendance Controller
 * Validates: Requirements 9.1, 9.2, 9.3, 9.4, 9.6
 */

import AttendanceRecord from '../models/attendanceRecord.js';
import Class from '../models/class.js';
import User from '../models/user.js';
import { catchAsync } from '../middleware/catchAsync.js';
import { checkConsecutiveAbsences } from '../utils/attendance.js';

/**
 * Record attendance for a student
 * POST /api/v1/attendance
 * Validates: Requirements 9.1, 9.2
 */
export const recordAttendance = catchAsync(async (req, res) => {
	const { classId, studentId, date, status } = req.body;

	// Validate required fields
	if (!classId || !studentId || !date || !status) {
		return res.status(400).json({
			success: false,
			message: 'All fields are required: classId, studentId, date, status',
		});
	}

	// Validate status enum
	if (!['Present', 'Absent', 'Late'].includes(status)) {
		return res.status(400).json({
			success: false,
			message: 'Status must be Present, Absent, or Late',
		});
	}

	// Verify class exists
	const classDoc = await Class.findById(classId);
	if (!classDoc) {
		return res.status(404).json({
			success: false,
			message: 'Class not found',
		});
	}

	// Verify student exists and is a student
	const student = await User.findById(studentId);
	if (!student) {
		return res.status(404).json({
			success: false,
			message: 'Student not found',
		});
	}

	if (student.role !== 'Student') {
		return res.status(400).json({
			success: false,
			message: 'User is not a student',
		});
	}

	// RBAC: Check if teacher can record for this class
	if (req.user.role === 'Teacher' || req.user.role === 'Homeroom_Teacher') {
		// Check if teacher teaches this class (via ClassSubject) or is homeroom teacher
		const isHomeroomTeacher =
			classDoc.homeroomTeacher?.toString() === req.user._id.toString();

		if (!isHomeroomTeacher) {
			// Check if teacher teaches any subject in this class
			const ClassSubject = (await import('../models/classSubject.js')).default;
			const teachesClass = await ClassSubject.findOne({
				class: classId,
				teacher: req.user._id,
			});

			if (!teachesClass) {
				return res.status(403).json({
					success: false,
					message: 'You are not authorized to record attendance for this class',
				});
			}
		}
	}
	// Admin can record for any class (no additional check needed)

	// Try to create attendance record
	try {
		const attendanceRecord = await AttendanceRecord.create({
			class: classId,
			student: studentId,
			date: new Date(date),
			status,
			recordedBy: req.user._id,
		});

		const populatedRecord = await AttendanceRecord.findById(
			attendanceRecord._id
		)
			.populate('class', 'grade section stream academicYear')
			.populate('student', 'name lastname email')
			.populate('recordedBy', 'name lastname email role');

		// Check for consecutive absences after recording (Requirement 9.5)
		await checkConsecutiveAbsences(studentId, classId);

		return res.status(201).json({
			success: true,
			message: 'Attendance recorded successfully',
			data: populatedRecord,
		});
	} catch (error) {
		// Check for duplicate key error (Requirement 9.2)
		if (error.code === 11000) {
			return res.status(409).json({
				success: false,
				message:
					'Attendance record already exists for this student, class, and date',
			});
		}
		throw error;
	}
});

/**
 * Get attendance records for a class
 * GET /api/v1/attendance/class/:classId
 * Validates: Requirements 9.3, 9.4
 */
export const getAttendanceForClass = catchAsync(async (req, res) => {
	const { classId } = req.params;
	const { startDate, endDate } = req.query;

	// Verify class exists
	const classDoc = await Class.findById(classId);
	if (!classDoc) {
		return res.status(404).json({
			success: false,
			message: 'Class not found',
		});
	}

	// RBAC: Check authorization
	if (req.user.role === 'Homeroom_Teacher') {
		// Homeroom teacher can only view their own class
		if (classDoc.homeroomTeacher?.toString() !== req.user._id.toString()) {
			return res.status(403).json({
				success: false,
				message: 'You can only view attendance for your homeroom class',
			});
		}
	} else if (req.user.role === 'Teacher') {
		// Regular teacher can view classes they teach
		const ClassSubject = (await import('../models/classSubject.js')).default;
		const teachesClass = await ClassSubject.findOne({
			class: classId,
			teacher: req.user._id,
		});

		if (!teachesClass) {
			return res.status(403).json({
				success: false,
				message: 'You can only view attendance for classes you teach',
			});
		}
	}
	// Admin can view any class (no additional check needed)

	// Build query
	const query = { class: classId };

	// Add date filters if provided
	if (startDate || endDate) {
		query.date = {};
		if (startDate) {
			query.date.$gte = new Date(startDate);
		}
		if (endDate) {
			query.date.$lte = new Date(endDate);
		}
	}

	const attendanceRecords = await AttendanceRecord.find(query)
		.populate('student', 'name lastname email')
		.populate('recordedBy', 'name lastname email role')
		.sort({ date: -1, student: 1 });

	return res.status(200).json({
		success: true,
		count: attendanceRecords.length,
		data: attendanceRecords,
	});
});

/**
 * Get attendance records for a student
 * GET /api/v1/attendance/student/:studentId
 * Validates: Requirements 9.4, 9.6
 */
export const getAttendanceForStudent = catchAsync(async (req, res) => {
	const { studentId } = req.params;
	const { startDate, endDate } = req.query;

	// Verify student exists
	const student = await User.findById(studentId);
	if (!student) {
		return res.status(404).json({
			success: false,
			message: 'Student not found',
		});
	}

	if (student.role !== 'Student') {
		return res.status(400).json({
			success: false,
			message: 'User is not a student',
		});
	}

	// RBAC: Check authorization
	if (req.user.role === 'Student') {
		// Students can only view their own attendance (Requirement 9.6)
		if (req.user._id.toString() !== studentId) {
			return res.status(403).json({
				success: false,
				message: 'You can only view your own attendance',
			});
		}
	} else if (req.user.role === 'Homeroom_Teacher') {
		// Homeroom teacher can view students in their class
		const classDoc = await Class.findOne({
			homeroomTeacher: req.user._id,
			students: studentId,
		});

		if (!classDoc) {
			return res.status(403).json({
				success: false,
				message: 'You can only view attendance for students in your homeroom',
			});
		}
	} else if (req.user.role === 'Teacher') {
		// Regular teacher can view students in classes they teach
		const ClassSubject = (await import('../models/classSubject.js')).default;
		const classSubjects = await ClassSubject.find({
			teacher: req.user._id,
		}).select('class');

		const classIds = classSubjects.map((cs) => cs.class);
		const classDoc = await Class.findOne({
			_id: { $in: classIds },
			students: studentId,
		});

		if (!classDoc) {
			return res.status(403).json({
				success: false,
				message:
					'You can only view attendance for students in classes you teach',
			});
		}
	}
	// Admin can view any student (no additional check needed)

	// Build query
	const query = { student: studentId };

	// Add date filters if provided
	if (startDate || endDate) {
		query.date = {};
		if (startDate) {
			query.date.$gte = new Date(startDate);
		}
		if (endDate) {
			query.date.$lte = new Date(endDate);
		}
	}

	const attendanceRecords = await AttendanceRecord.find(query)
		.populate('class', 'grade section stream academicYear')
		.populate('recordedBy', 'name lastname email role')
		.sort({ date: -1 });

	return res.status(200).json({
		success: true,
		count: attendanceRecords.length,
		data: attendanceRecords,
	});
});
