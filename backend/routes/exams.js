/**
 * Exam and Results Management Routes
 * Routes protected by requireAuth and role-based access
 * Validates: Requirements 7.1, 7.2, 7.5, 7.6, 7.7, 7.8
 */

import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import {
  createExam,
  getExams,
  enterResult,
  getResultsForClass,
  getMyResults,
} from "../controllers/exams.js";

const router = express.Router();

// Create exam - Teachers only
router.post(
  "/exams",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  createExam
);

// Get exams - All authenticated users can view
router.get("/exams", requireAuth, getExams);

// Enter result - Teachers only
router.post(
  "/results",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  enterResult
);

// Get results for a class - Teachers, Homeroom Teachers, and Admins
router.get(
  "/results/class/:classId",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher", "Admin"),
  getResultsForClass
);

// Get my results - Students only
router.get("/results/me", requireAuth, requireRole("Student"), getMyResults);

export default router;
