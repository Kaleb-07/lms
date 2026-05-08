/**
 * Resource Management Routes
 * Routes protected by requireAuth and role-based access
 * Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.6
 */

import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireRole, requireOwnership } from "../middleware/rbac.js";
import { uploadPDF } from "../middleware/upload.js";
import {
  createResource,
  getResources,
  updateResource,
  deleteResource,
} from "../controllers/resources.js";
import Resource from "../models/resource.js";

const router = express.Router();

// Create resource - Teachers only, with optional PDF upload
router.post(
  "/resources",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  uploadPDF.single("file"),
  createResource
);

// Get resources - All authenticated users can view
router.get("/resources", requireAuth, getResources);

// Update resource - Teachers only, must own the resource, with optional PDF upload
router.put(
  "/resources/:id",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  requireOwnership(Resource, "uploadedBy"),
  uploadPDF.single("file"),
  updateResource
);

// Delete resource - Teachers only, must own the resource
router.delete(
  "/resources/:id",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  requireOwnership(Resource, "uploadedBy"),
  deleteResource
);

export default router;
