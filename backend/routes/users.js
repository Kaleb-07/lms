/**
 * User Management Routes
 * All routes protected by requireAuth and requireRole('Admin')
 * Validates: Requirements 2.1, 2.4, 2.5, 2.6, 2.7
 */

import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { uploadFile } from '../middleware/upload.js';
import {
	createUser,
	getUsers,
	getUserById,
	updateUser,
	deactivateUser,
} from '../controllers/users.js';
import { importStudents } from '../controllers/bulkImport.js';

const router = express.Router();

// Bulk import route - Requirements 2.6, 2.7 (must come before /users to avoid path conflicts)
router.post('/users/import', requireAuth, requireRole('Admin'), uploadFile.single('file'), importStudents);

// All user management routes require Admin role
router.post('/users', requireAuth, requireRole('Admin'), createUser);
router.get('/users', requireAuth, requireRole('Admin'), getUsers);
router.get('/users/:id', requireAuth, requireRole('Admin'), getUserById);
router.put('/users/:id', requireAuth, requireRole('Admin'), updateUser);
router.patch('/users/:id/deactivate', requireAuth, requireRole('Admin'), deactivateUser);

export default router;
