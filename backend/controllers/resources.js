/**
 * Resource Management Controller
 * Handles CRUD operations for learning resources
 * Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.6
 */

import Resource from "../models/resource.js";
import ClassSubject from "../models/classSubject.js";
import { catchAsync } from "../middleware/catchAsync.js";

/**
 * Create a new resource
 * POST /api/v1/resources
 * Body: { classSubjectId, title, type, url?, file? }
 * Validates: Requirements 5.1, 5.2, 5.6
 */
export const createResource = catchAsync(async (req, res) => {
  const { classSubjectId, title, type, url } = req.body;

  // Validate required fields
  if (!classSubjectId || !title || !type) {
    return res.status(400).json({
      success: false,
      message: "classSubjectId, title, and type are required",
    });
  }

  // Validate type
  if (!["PDF", "video", "link"].includes(type)) {
    return res.status(400).json({
      success: false,
      message: "Type must be PDF, video, or link",
    });
  }

  // Verify that the ClassSubject exists
  const classSubject = await ClassSubject.findById(classSubjectId);
  if (!classSubject) {
    return res.status(404).json({
      success: false,
      message: "ClassSubject not found",
    });
  }

  // Verify that the user is the teacher assigned to this ClassSubject
  if (String(classSubject.teacher) !== String(req.user._id)) {
    return res.status(403).json({
      success: false,
      message: "You are not authorized to add resources to this subject",
    });
  }

  // Build resource data
  const resourceData = {
    classSubject: classSubjectId,
    title,
    type,
    uploadedBy: req.user._id,
  };

  // Handle different resource types
  if (type === "PDF") {
    // PDF upload - file should be in req.file from Multer middleware
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "PDF file is required for PDF type resources",
      });
    }
    resourceData.filePath = req.file.path;
  } else {
    // video or link - URL is required
    if (!url) {
      return res.status(400).json({
        success: false,
        message: "URL is required for video and link type resources",
      });
    }
    resourceData.url = url;
  }

  const resource = await Resource.create(resourceData);

  // Populate references for response
  await resource.populate("classSubject uploadedBy");

  res.status(201).json({
    success: true,
    data: resource,
  });
});

/**
 * Get resources with optional filtering
 * GET /api/v1/resources?classSubjectId=xxx
 * Query params: classSubjectId (optional)
 * Validates: Requirements 5.5
 */
export const getResources = catchAsync(async (req, res) => {
  const { classSubjectId } = req.query;

  let query = {};

  // Filter by classSubject if provided
  if (classSubjectId) {
    query.classSubject = classSubjectId;
  }

  // Sort by createdAt descending (most recent first)
  const resources = await Resource.find(query)
    .sort({ createdAt: -1 })
    .populate("classSubject uploadedBy");

  res.status(200).json({
    success: true,
    count: resources.length,
    data: resources,
  });
});

/**
 * Update a resource
 * PUT /api/v1/resources/:id
 * Body: { title?, url?, file? }
 * Validates: Requirement 5.3
 */
export const updateResource = catchAsync(async (req, res) => {
  const { title, url } = req.body;

  // Resource is already attached to req by requireOwnership middleware
  const resource = req.resource;

  // Update title if provided
  if (title) {
    resource.title = title;
  }

  // Update URL if provided and resource is video/link type
  if (url) {
    if (resource.type === "PDF") {
      return res.status(400).json({
        success: false,
        message: "Cannot set URL for PDF type resources",
      });
    }
    resource.url = url;
  }

  // Update file if provided and resource is PDF type
  if (req.file) {
    if (resource.type !== "PDF") {
      return res.status(400).json({
        success: false,
        message: "File upload is only allowed for PDF type resources",
      });
    }
    resource.filePath = req.file.path;
  }

  await resource.save();

  // Populate references for response
  await resource.populate("classSubject uploadedBy");

  res.status(200).json({
    success: true,
    data: resource,
  });
});

/**
 * Delete a resource
 * DELETE /api/v1/resources/:id
 * Validates: Requirement 5.4
 */
export const deleteResource = catchAsync(async (req, res) => {
  // Resource is already attached to req by requireOwnership middleware
  const resource = req.resource;

  await resource.deleteOne();

  res.status(200).json({
    success: true,
    message: "Resource deleted successfully",
  });
});
