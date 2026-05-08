/**
 * Analytics Routes
 * Routes protected by requireAuth and role-based access
 * Validates: Requirements 12.1, 12.2, 12.3, 12.4, 12.5
 */

import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import {
  getGpaByClass,
  getStudentSubjectTrend,
  getAttendanceTrend,
  getClassRanking,
} from "../controllers/analytics.js";

const router = express.Router();

// Get average GPA per class - Admin only
router.get(
  "/analytics/gpa-by-class",
  requireAuth,
  requireRole("Admin"),
  getGpaByClass
);

// Get student subject trend - Teachers only
router.get(
  "/analytics/student-subject-trend",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  getStudentSubjectTrend
);

// Get attendance trend - Admin only
router.get(
  "/analytics/attendance-trend",
  requireAuth,
  requireRole("Admin"),
  getAttendanceTrend
);

// Get class ranking - Homeroom Teachers only
router.get(
  "/analytics/class-ranking",
  requireAuth,
  requireRole("Homeroom_Teacher"),
  getClassRanking
);

export default router;
