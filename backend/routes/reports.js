/**
 * Reports Routes
 * Routes protected by requireAuth and role-based access
 * Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5
 */

import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import { generateReportCard } from "../controllers/reports.js";

const router = express.Router();

// Generate PDF report card for a student
// Accessible to Admin and Homeroom_Teacher (for their own class students only)
router.get(
  "/reports/:studentId",
  requireAuth,
  requireRole("Admin", "Homeroom_Teacher"),
  generateReportCard
);

export default router;
