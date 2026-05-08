/**
 * Class Management Routes
 * All routes protected by requireAuth and requireRole('Admin')
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6
 */

import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import {
	createClass,
	getClasses,
	getClassById,
	updateClass,
	deleteClass,
	enrollStudent,
	assignHomeroomTeacher,
} from '../controllers/classes.js';

const router = express.Router();

// All class management routes require Admin role
router.post('/classes', requireAuth, requireRole('Admin'), createClass);
router.get('/classes', requireAuth, requireRole('Admin'), getClasses);
router.get('/classes/:id', requireAuth, requireRole('Admin'), getClassById);
router.put('/classes/:id', requireAuth, requireRole('Admin'), updateClass);
router.delete('/classes/:id', requireAuth, requireRole('Admin'), deleteClass);
router.post('/classes/:id/enroll', requireAuth, requireRole('Admin'), enrollStudent);
router.post('/classes/:id/assign-teacher', requireAuth, requireRole('Admin'), assignHomeroomTeacher);

export default router;
