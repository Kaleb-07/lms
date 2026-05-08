/**
 * Subject Management Controller
 * Handles CRUD operations for subjects
 * Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5
 */

import Subject from "../models/subject.js";
import ClassSubject from "../models/classSubject.js";
import User from "../models/user.js";
import Class from "../models/class.js";
import { catchAsync } from "../middleware/catchAsync.js";

/**
 * Create a new subject
 * POST /api/v1/subjects
 * Validates: Requirement 4.1
 */
export const createSubject = catchAsync(async (req, res) => {
  const { name, grades } = req.body;

  // Validate required fields
  if (!name || !grades) {
    return res.status(400).json({
      success: false,
      message: "Name and grades are required",
    });
  }

  // Check if subject with same name already exists
  const existingSubject = await Subject.findOne({ name: name.trim() });
  if (existingSubject) {
    return res.status(400).json({
      success: false,
      message: "Subject with this name already exists",
    });
  }

  const subject = await Subject.create({ name, grades });

  res.status(201).json({
    success: true,
    data: subject,
  });
});

/**
 * Get all subjects with optional filtering
 * GET /api/v1/subjects?grade=10
 * Validates: Requirement 4.2
 */
export const getSubjects = catchAsync(async (req, res) => {
  const { grade } = req.query;

  let query = {};

  // Filter by grade if provided
  if (grade) {
    const gradeNum = parseInt(grade);
    if (![9, 10, 11, 12].includes(gradeNum)) {
      return res.status(400).json({
        success: false,
        message: "Invalid grade. Must be 9, 10, 11, or 12",
      });
    }
    query.grades = gradeNum;
  }

  const subjects = await Subject.find(query).sort({ name: 1 });

  res.status(200).json({
    success: true,
    count: subjects.length,
    data: subjects,
  });
});

/**
 * Get a single subject by ID
 * GET /api/v1/subjects/:id
 * Validates: Requirement 4.2
 */
export const getSubjectById = catchAsync(async (req, res) => {
  const subject = await Subject.findById(req.params.id);

  if (!subject) {
    return res.status(404).json({
      success: false,
      message: "Subject not found",
    });
  }

  res.status(200).json({
    success: true,
    data: subject,
  });
});

/**
 * Update a subject
 * PUT /api/v1/subjects/:id
 * Validates: Requirement 4.1
 */
export const updateSubject = catchAsync(async (req, res) => {
  const { name, grades } = req.body;

  // Find the subject
  let subject = await Subject.findById(req.params.id);

  if (!subject) {
    return res.status(404).json({
      success: false,
      message: "Subject not found",
    });
  }

  // Check if updating name to an existing name
  if (name && name.trim() !== subject.name) {
    const existingSubject = await Subject.findOne({ name: name.trim() });
    if (existingSubject) {
      return res.status(400).json({
        success: false,
        message: "Subject with this name already exists",
      });
    }
  }

  // Update fields
  if (name) subject.name = name;
  if (grades) subject.grades = grades;

  await subject.save();

  res.status(200).json({
    success: true,
    data: subject,
  });
});

/**
 * Delete a subject
 * DELETE /api/v1/subjects/:id
 * Validates: Requirement 4.1
 */
export const deleteSubject = catchAsync(async (req, res) => {
  const subject = await Subject.findById(req.params.id);

  if (!subject) {
    return res.status(404).json({
      success: false,
      message: "Subject not found",
    });
  }

  await subject.deleteOne();

  res.status(200).json({
    success: true,
    message: "Subject deleted successfully",
  });
});

/**
 * Assign a teacher to a subject within a specific class
 * POST /api/v1/subjects/assign-teacher
 * Body: { classId, subjectId, teacherId }
 * Validates: Requirements 4.3, 4.4
 */
export const assignTeacher = catchAsync(async (req, res) => {
  const { classId, subjectId, teacherId } = req.body;

  // Validate required fields
  if (!classId || !subjectId || !teacherId) {
    return res.status(400).json({
      success: false,
      message: "classId, subjectId, and teacherId are required",
    });
  }

  // Verify that the class exists
  const classExists = await Class.findById(classId);
  if (!classExists) {
    return res.status(404).json({
      success: false,
      message: "Class not found",
    });
  }

  // Verify that the subject exists
  const subjectExists = await Subject.findById(subjectId);
  if (!subjectExists) {
    return res.status(404).json({
      success: false,
      message: "Subject not found",
    });
  }

  // Verify that the teacher exists and has Teacher or Homeroom_Teacher role
  const teacher = await User.findById(teacherId);
  if (!teacher) {
    return res.status(404).json({
      success: false,
      message: "Teacher not found",
    });
  }

  if (teacher.role !== "Teacher" && teacher.role !== "Homeroom_Teacher") {
    return res.status(400).json({
      success: false,
      message: "User must have Teacher or Homeroom_Teacher role",
    });
  }

  // Check if a ClassSubject record already exists for this (class, subject) pair
  const existingAssignment = await ClassSubject.findOne({
    class: classId,
    subject: subjectId,
  });

  if (existingAssignment) {
    return res.status(409).json({
      success: false,
      message: "A teacher is already assigned to this subject in this class",
    });
  }

  // Create the ClassSubject assignment
  const classSubject = await ClassSubject.create({
    class: classId,
    subject: subjectId,
    teacher: teacherId,
  });

  // Populate the references for the response
  await classSubject.populate("class subject teacher");

  res.status(201).json({
    success: true,
    data: classSubject,
  });
});

/**
 * Remove a subject from a class (delete ClassSubject record)
 * DELETE /api/v1/subjects/remove-from-class?classId=xxx&subjectId=yyy
 * Query params: classId, subjectId
 * Validates: Requirement 4.5
 * Note: Does NOT delete associated Resources, Assignments, or Results
 */
export const removeSubjectFromClass = catchAsync(async (req, res) => {
  const { classId, subjectId } = req.query;

  // Validate required fields
  if (!classId || !subjectId) {
    return res.status(400).json({
      success: false,
      message: "classId and subjectId are required",
    });
  }

  // Find the ClassSubject record
  const classSubject = await ClassSubject.findOne({
    class: classId,
    subject: subjectId,
  });

  if (!classSubject) {
    return res.status(404).json({
      success: false,
      message: "Subject assignment not found for this class",
    });
  }

  // Delete only the ClassSubject record
  // Associated Resources, Assignments, and Results are preserved
  await classSubject.deleteOne();

  res.status(200).json({
    success: true,
    message: "Subject removed from class successfully",
  });
});
