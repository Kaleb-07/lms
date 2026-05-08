/**
 * Assignment Management Controller
 * Handles CRUD operations for assignments
 * Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5
 */

import Assignment from "../models/assignment.js";
import ClassSubject from "../models/classSubject.js";
import Submission from "../models/submission.js";
import { catchAsync } from "../middleware/catchAsync.js";
import { sendNotification } from "../utils/notifications.js";

/**
 * Create a new assignment
 * POST /api/v1/assignments
 * Body: { classSubjectId, title, description?, deadline, file? }
 * Validates: Requirements 6.1, 6.2
 */
export const createAssignment = catchAsync(async (req, res) => {
  const { classSubjectId, title, description, deadline } = req.body;

  // Validate required fields
  if (!classSubjectId || !title || !deadline) {
    return res.status(400).json({
      success: false,
      message: "classSubjectId, title, and deadline are required",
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
      message: "You are not authorized to create assignments for this subject",
    });
  }

  // Build assignment data
  const assignmentData = {
    classSubject: classSubjectId,
    title,
    description,
    deadline,
    createdBy: req.user._id,
  };

  // Handle optional file attachment
  if (req.file) {
    assignmentData.attachmentPath = req.file.path;
  }

  const assignment = await Assignment.create(assignmentData);

  // Populate references for response
  await assignment.populate("classSubject createdBy");

  res.status(201).json({
    success: true,
    data: assignment,
  });
});

/**
 * Get assignments with optional filtering
 * GET /api/v1/assignments?classSubjectId=xxx
 * Query params: classSubjectId (optional)
 * Validates: Requirement 6.3
 */
export const getAssignments = catchAsync(async (req, res) => {
  const { classSubjectId } = req.query;

  let query = {};

  // Filter by classSubject if provided
  if (classSubjectId) {
    query.classSubject = classSubjectId;
  }

  // Sort by deadline ascending (earliest deadline first)
  const assignments = await Assignment.find(query)
    .sort({ deadline: 1 })
    .populate("classSubject createdBy");

  res.status(200).json({
    success: true,
    count: assignments.length,
    data: assignments,
  });
});

/**
 * Get a single assignment by ID
 * GET /api/v1/assignments/:id
 */
export const getAssignmentById = catchAsync(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id).populate(
    "classSubject createdBy"
  );

  if (!assignment) {
    return res.status(404).json({
      success: false,
      message: "Assignment not found",
    });
  }

  res.status(200).json({
    success: true,
    data: assignment,
  });
});

/**
 * Update an assignment
 * PUT /api/v1/assignments/:id
 * Body: { title?, description?, deadline?, file? }
 */
export const updateAssignment = catchAsync(async (req, res) => {
  const { title, description, deadline } = req.body;

  // Assignment is already attached to req by requireOwnership middleware
  const assignment = req.resource;

  // Update fields if provided
  if (title) {
    assignment.title = title;
  }

  if (description !== undefined) {
    assignment.description = description;
  }

  if (deadline) {
    assignment.deadline = deadline;
  }

  // Update attachment if provided
  if (req.file) {
    assignment.attachmentPath = req.file.path;
  }

  await assignment.save();

  // Populate references for response
  await assignment.populate("classSubject createdBy");

  res.status(200).json({
    success: true,
    data: assignment,
  });
});

/**
 * Delete an assignment
 * DELETE /api/v1/assignments/:id
 */
export const deleteAssignment = catchAsync(async (req, res) => {
  // Assignment is already attached to req by requireOwnership middleware
  const assignment = req.resource;

  await assignment.deleteOne();

  res.status(200).json({
    success: true,
    message: "Assignment deleted successfully",
  });
});

/**
 * Submit an assignment
 * POST /api/v1/assignments/:id/submit
 * Body: { text?, files? }
 * Validates: Requirements 6.4, 6.5
 */
export const submitAssignment = catchAsync(async (req, res) => {
  const { text } = req.body;
  const assignmentId = req.params.id;

  // Find the assignment
  const assignment = await Assignment.findById(assignmentId);
  if (!assignment) {
    return res.status(404).json({
      success: false,
      message: "Assignment not found",
    });
  }

  // Check if deadline has passed (Requirement 6.5)
  if (Date.now() > assignment.deadline.getTime()) {
    return res.status(400).json({
      success: false,
      message: "Cannot submit after deadline",
    });
  }

  // Build submission data
  const submissionData = {
    assignment: assignmentId,
    student: req.user._id,
    text: text || "",
    filePaths: [],
  };

  // Handle uploaded files
  if (req.files && req.files.length > 0) {
    submissionData.filePaths = req.files.map((file) => file.path);
  }

  // Create or update submission (upsert to handle resubmissions before deadline)
  const submission = await Submission.findOneAndUpdate(
    { assignment: assignmentId, student: req.user._id },
    submissionData,
    { new: true, upsert: true, runValidators: true }
  );

  // Populate references for response
  await submission.populate("assignment student");

  res.status(201).json({
    success: true,
    data: submission,
  });
});

/**
 * Grade a submission
 * POST /api/v1/assignments/:id/submissions/:submissionId/grade
 * Body: { grade, feedback? }
 * Validates: Requirements 6.6, 6.7, 6.8, 6.9
 */
export const gradeSubmission = catchAsync(async (req, res) => {
  const { grade, feedback } = req.body;
  const { id: assignmentId, submissionId } = req.params;

  // Validate required fields
  if (grade === undefined || grade === null) {
    return res.status(400).json({
      success: false,
      message: "Grade is required",
    });
  }

  // Validate grade range (0-100)
  if (grade < 0 || grade > 100) {
    return res.status(400).json({
      success: false,
      message: "Grade must be between 0 and 100",
    });
  }

  // Find the submission
  const submission = await Submission.findById(submissionId).populate(
    "assignment student"
  );

  if (!submission) {
    return res.status(404).json({
      success: false,
      message: "Submission not found",
    });
  }

  // Verify that the teacher is authorized to grade this submission
  // The teacher must be the one who created the assignment
  const assignment = await Assignment.findById(assignmentId).populate(
    "classSubject"
  );

  if (!assignment) {
    return res.status(404).json({
      success: false,
      message: "Assignment not found",
    });
  }

  // Verify that the submission belongs to the specified assignment
  if (String(submission.assignment._id) !== assignmentId) {
    return res.status(400).json({
      success: false,
      message: "Submission does not belong to this assignment",
    });
  }

  // Check if the teacher created this assignment
  if (String(assignment.createdBy) !== String(req.user._id)) {
    return res.status(403).json({
      success: false,
      message: "You are not authorized to grade this submission",
    });
  }

  // Update the submission with grade, feedback, gradedAt, and gradedBy
  submission.grade = grade;
  submission.feedback = feedback || "";
  submission.gradedAt = new Date();
  submission.gradedBy = req.user._id;

  await submission.save();

  // Populate references for response
  await submission.populate("gradedBy");

  // Send notification to the student (Requirement 6.9)
  await sendNotification(String(submission.student._id), {
    type: "grade",
    title: "Assignment Graded",
    body: `Your submission for "${assignment.title}" has been graded. Grade: ${grade}/100`,
    link: `/assignments/${assignmentId}`,
  });

  res.status(200).json({
    success: true,
    data: submission,
  });
});
