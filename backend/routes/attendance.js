/**
 * Attendance Routes
 * Validates: Requirements 9.1, 9.2, 9.3, 9.4, 9.6
 */

import express from 'express';
import {
	recordAttendance,
	getAttendanceForClass,
	getAttendanceForStudent,
} from '../controllers/attendance.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';

const router = express.Router();

/**
 * POST /api/v1/attendance
 * Record attendance for a student
 * Access: Teacher, Homeroom_Teacher, Admin
 */
router.post(
	'/attendance',
	requireAuth,
	requireRole('Teacher', 'Homeroom_Teacher', 'Admin'),
	recordAttendance
);

/**
 * GET /api/v1/attendance/class/:classId
 * Get attendance records for a class
 * Access: Teacher (for their classes), Homeroom_Teacher (for their class), Admin
 */
router.get(
	'/attendance/class/:classId',
	requireAuth,
	requireRole('Teacher', 'Homeroom_Teacher', 'Admin'),
	getAttendanceForClass
);

/**
 * GET /api/v1/attendance/student/:studentId
 * Get attendance records for a student
 * Access: Student (own records), Teacher (their students), Homeroom_Teacher (their students), Admin
 */
router.get(
	'/attendance/student/:studentId',
	requireAuth,
	requireRole('Student', 'Teacher', 'Homeroom_Teacher', 'Admin'),
	getAttendanceForStudent
);

export default router;
