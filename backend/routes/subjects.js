/**
 * Subject Management Routes
 * All routes protected by requireAuth and requireRole('Admin')
 * Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5
 */

import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import {
	createSubject,
	getSubjects,
	getSubjectById,
	updateSubject,
	deleteSubject,
	assignTeacher,
	removeSubjectFromClass,
} from '../controllers/subjects.js';

const router = express.Router();

// ClassSubject assignment routes (must come before parameterized routes)
router.post('/subjects/assign-teacher', requireAuth, requireRole('Admin'), assignTeacher);
router.delete('/subjects/remove-from-class', requireAuth, requireRole('Admin'), removeSubjectFromClass);

// All subject management routes require Admin role
router.post('/subjects', requireAuth, requireRole('Admin'), createSubject);
router.get('/subjects', requireAuth, requireRole('Admin'), getSubjects);
router.get('/subjects/:id', requireAuth, requireRole('Admin'), getSubjectById);
router.put('/subjects/:id', requireAuth, requireRole('Admin'), updateSubject);
router.delete('/subjects/:id', requireAuth, requireRole('Admin'), deleteSubject);

export default router;
