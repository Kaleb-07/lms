/**
 * Assignment Management Routes
 * Routes protected by requireAuth and role-based access
 * Validates: Requirements 6.1, 6.2, 6.3
 */

import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireRole, requireOwnership } from "../middleware/rbac.js";
import { uploadFile } from "../middleware/upload.js";
import {
  createAssignment,
  getAssignments,
  getAssignmentById,
  updateAssignment,
  deleteAssignment,
  submitAssignment,
  gradeSubmission,
} from "../controllers/assignments.js";
import Assignment from "../models/assignment.js";

const router = express.Router();

// Create assignment - Teachers only, with optional file upload
router.post(
  "/assignments",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  uploadFile.single("file"),
  createAssignment
);

// Get assignments - All authenticated users can view
router.get("/assignments", requireAuth, getAssignments);

// Get single assignment by ID - All authenticated users can view
router.get("/assignments/:id", requireAuth, getAssignmentById);

// Update assignment - Teachers only, must own the assignment, with optional file upload
router.put(
  "/assignments/:id",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  requireOwnership(Assignment, "createdBy"),
  uploadFile.single("file"),
  updateAssignment
);

// Delete assignment - Teachers only, must own the assignment
router.delete(
  "/assignments/:id",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  requireOwnership(Assignment, "createdBy"),
  deleteAssignment
);

// Submit assignment - Students only, with optional multiple file uploads
router.post(
  "/assignments/:id/submit",
  requireAuth,
  requireRole("Student"),
  uploadFile.array("files", 5), // Allow up to 5 files
  submitAssignment
);

export default router;

// Grade a submission - Teachers only, must be the assignment creator
router.post(
  "/assignments/:id/submissions/:submissionId/grade",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  gradeSubmission
);
