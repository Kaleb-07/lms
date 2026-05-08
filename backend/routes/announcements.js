/**
 * Announcement Management Routes
 * Routes protected by requireAuth and role-based access
 * Validates: Requirements 10.1, 10.2, 10.3
 */

import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireRole } from "../middleware/rbac.js";
import {
  createAnnouncement,
  getAnnouncements,
} from "../controllers/announcements.js";

const router = express.Router();

// Create announcement - Admin, Homeroom_Teacher, and Teacher can create
router.post(
  "/announcements",
  requireAuth,
  requireRole("Admin", "Homeroom_Teacher", "Teacher"),
  createAnnouncement
);

// Get announcements - All authenticated users can view their targeted announcements
router.get("/announcements", requireAuth, getAnnouncements);

export default router;
