/**
 * Exam and Results Management Controller
 * Handles CRUD operations for exams and results entry
 * Validates: Requirements 7.1, 7.2, 7.5, 7.6, 7.7, 7.8
 */

import Exam from "../models/exam.js";
import Result from "../models/result.js";
import ClassSubject from "../models/classSubject.js";
import User from "../models/user.js";
import { catchAsync } from "../middleware/catchAsync.js";
import { calcSubjectAverage, avgToGPA } from "../utils/gpa.js";

/**
 * Create a new exam
 * POST /api/v1/exams
 * Body: { classSubjectId, type, date, maxMarks }
 * Validates: Requirement 7.1
 */
export const createExam = catchAsync(async (req, res) => {
  const { classSubjectId, type, date, maxMarks } = req.body;

  // Validate required fields
  if (!classSubjectId || !type || !date || !maxMarks) {
    return res.status(400).json({
      success: false,
      message: "classSubjectId, type, date, and maxMarks are required",
    });
  }

  // Validate exam type
  if (!["Quiz", "Midterm", "Final"].includes(type)) {
    return res.status(400).json({
      success: false,
      message: "Type must be Quiz, Midterm, or Final",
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
      message: "You are not authorized to create exams for this subject",
    });
  }

  // Create the exam
  const exam = await Exam.create({
    classSubject: classSubjectId,
    type,
    date,
    maxMarks,
    createdBy: req.user._id,
  });

  // Populate references for response
  await exam.populate("classSubject createdBy");

  res.status(201).json({
    success: true,
    data: exam,
  });
});

/**
 * Get exams with optional filtering
 * GET /api/v1/exams?classSubjectId=xxx
 * Query params: classSubjectId (optional)
 */
export const getExams = catchAsync(async (req, res) => {
  const { classSubjectId } = req.query;

  let query = {};

  // Filter by classSubject if provided
  if (classSubjectId) {
    query.classSubject = classSubjectId;
  }

  // Sort by date ascending (earliest exam first)
  const exams = await Exam.find(query)
    .sort({ date: 1 })
    .populate("classSubject createdBy");

  res.status(200).json({
    success: true,
    count: exams.length,
    data: exams,
  });
});

/**
 * Enter a result for a student on an exam
 * POST /api/v1/results
 * Body: { examId, studentId, score }
 * Validates: Requirement 7.2
 */
export const enterResult = catchAsync(async (req, res) => {
  const { examId, studentId, score } = req.body;

  // Validate required fields
  if (!examId || !studentId || score === undefined || score === null) {
    return res.status(400).json({
      success: false,
      message: "examId, studentId, and score are required",
    });
  }

  // Find the exam
  const exam = await Exam.findById(examId).populate("classSubject");
  if (!exam) {
    return res.status(404).json({
      success: false,
      message: "Exam not found",
    });
  }

  // Verify that the user is the teacher assigned to this exam's ClassSubject
  if (String(exam.classSubject.teacher) !== String(req.user._id)) {
    return res.status(403).json({
      success: false,
      message: "You are not authorized to enter results for this exam",
    });
  }

  // Validate score range
  if (score < 0 || score > exam.maxMarks) {
    return res.status(400).json({
      success: false,
      message: `Score must be between 0 and ${exam.maxMarks}`,
    });
  }

  // Verify that the student exists
  const student = await User.findById(studentId);
  if (!student || student.role !== "Student") {
    return res.status(404).json({
      success: false,
      message: "Student not found",
    });
  }

  // Create or update result (upsert to handle re-entry)
  const result = await Result.findOneAndUpdate(
    { exam: examId, student: studentId },
    { exam: examId, student: studentId, score },
    { new: true, upsert: true, runValidators: true }
  );

  // Populate references for response
  await result.populate("exam student");

  res.status(201).json({
    success: true,
    data: result,
  });
});

/**
 * Get results for a class with GPA calculation
 * GET /api/v1/results/class/:classId
 * Validates: Requirements 7.3, 7.4, 7.6, 7.7, 7.8
 */
export const getResultsForClass = catchAsync(async (req, res) => {
  const { classId } = req.params;

  // Find all ClassSubjects for this class
  const classSubjects = await ClassSubject.find({ class: classId }).populate(
    "subject"
  );

  if (classSubjects.length === 0) {
    return res.status(404).json({
      success: false,
      message: "No subjects found for this class",
    });
  }

  // Get all students in this class
  const students = await User.find({ classSection: classId, role: "Student" });

  if (students.length === 0) {
    return res.status(200).json({
      success: true,
      data: [],
    });
  }

  // Build results for each student
  const studentResults = [];

  for (const student of students) {
    const studentData = {
      studentId: student._id,
      studentName: `${student.name} ${student.lastname}`,
      subjects: [],
      gpa: null,
    };

    const subjectAverages = [];

    // For each subject, calculate the average
    for (const classSubject of classSubjects) {
      // Find all exams for this classSubject
      const exams = await Exam.find({ classSubject: classSubject._id });

      // Get results for this student for these exams
      const examIds = exams.map((exam) => exam._id);
      const results = await Result.find({
        exam: { $in: examIds },
        student: student._id,
      }).populate("exam");

      // Organize results by exam type
      const quizResults = [];
      const midtermResult = results.find(
        (r) => r.exam.type === "Midterm"
      );
      const finalResult = results.find((r) => r.exam.type === "Final");

      results.forEach((result) => {
        if (result.exam.type === "Quiz") {
          // Normalize quiz score to 0-100
          const normalizedScore = (result.score / result.exam.maxMarks) * 100;
          quizResults.push(normalizedScore);
        }
      });

      // Calculate subject average if we have all required components
      let subjectAverage = null;
      if (
        quizResults.length > 0 &&
        midtermResult &&
        finalResult
      ) {
        // Normalize midterm and final scores to 0-100
        const midtermScore = (midtermResult.score / midtermResult.exam.maxMarks) * 100;
        const finalScore = (finalResult.score / finalResult.exam.maxMarks) * 100;

        // Calculate weighted average
        subjectAverage = calcSubjectAverage(quizResults, midtermScore, finalScore);
        subjectAverages.push(subjectAverage);
      }

      studentData.subjects.push({
        subjectName: classSubject.subject.name,
        quizzes: quizResults,
        midterm: midtermResult
          ? (midtermResult.score / midtermResult.exam.maxMarks) * 100
          : null,
        final: finalResult
          ? (finalResult.score / finalResult.exam.maxMarks) * 100
          : null,
        average: subjectAverage,
      });
    }

    // Calculate GPA if we have all subject averages
    if (subjectAverages.length === classSubjects.length) {
      // Calculate overall average
      const overallAverage =
        subjectAverages.reduce((sum, avg) => sum + avg, 0) /
        subjectAverages.length;

      // Convert to GPA
      studentData.gpa = avgToGPA(overallAverage);
    }

    studentResults.push(studentData);
  }

  res.status(200).json({
    success: true,
    data: studentResults,
  });
});

/**
 * Get results for the authenticated student
 * GET /api/v1/results/me
 * Validates: Requirement 7.5
 */
export const getMyResults = catchAsync(async (req, res) => {
  const studentId = req.user._id;

  // Get student's class
  const student = await User.findById(studentId);
  if (!student || !student.classSection) {
    return res.status(404).json({
      success: false,
      message: "Student class not found",
    });
  }

  // Find all ClassSubjects for this class
  const classSubjects = await ClassSubject.find({
    class: student.classSection,
  }).populate("subject");

  if (classSubjects.length === 0) {
    return res.status(200).json({
      success: true,
      data: {
        subjects: [],
        gpa: null,
      },
    });
  }

  const subjects = [];
  const subjectAverages = [];

  // For each subject, get the student's results
  for (const classSubject of classSubjects) {
    // Find all exams for this classSubject
    const exams = await Exam.find({ classSubject: classSubject._id });

    // Get results for this student for these exams
    const examIds = exams.map((exam) => exam._id);
    const results = await Result.find({
      exam: { $in: examIds },
      student: studentId,
    }).populate("exam");

    // Organize results by exam type
    const quizResults = [];
    const midtermResult = results.find((r) => r.exam.type === "Midterm");
    const finalResult = results.find((r) => r.exam.type === "Final");

    results.forEach((result) => {
      if (result.exam.type === "Quiz") {
        // Normalize quiz score to 0-100
        const normalizedScore = (result.score / result.exam.maxMarks) * 100;
        quizResults.push(normalizedScore);
      }
    });

    // Calculate subject average if we have all required components
    let subjectAverage = null;
    if (quizResults.length > 0 && midtermResult && finalResult) {
      // Normalize midterm and final scores to 0-100
      const midtermScore =
        (midtermResult.score / midtermResult.exam.maxMarks) * 100;
      const finalScore = (finalResult.score / finalResult.exam.maxMarks) * 100;

      // Calculate weighted average
      subjectAverage = calcSubjectAverage(
        quizResults,
        midtermScore,
        finalScore
      );
      subjectAverages.push(subjectAverage);
    }

    subjects.push({
      subjectName: classSubject.subject.name,
      quizzes: quizResults,
      midterm: midtermResult
        ? (midtermResult.score / midtermResult.exam.maxMarks) * 100
        : null,
      final: finalResult
        ? (finalResult.score / finalResult.exam.maxMarks) * 100
        : null,
      average: subjectAverage,
    });
  }

  // Calculate GPA if we have all subject averages
  let gpa = null;
  if (subjectAverages.length === classSubjects.length) {
    // Calculate overall average
    const overallAverage =
      subjectAverages.reduce((sum, avg) => sum + avg, 0) /
      subjectAverages.length;

    // Convert to GPA
    gpa = avgToGPA(overallAverage);
  }

  res.status(200).json({
    success: true,
    data: {
      subjects,
      gpa,
    },
  });
});
