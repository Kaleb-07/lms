/**
 * Analytics Controller
 * Handles analytics endpoints for GPA, attendance trends, and class rankings
 * Validates: Requirements 12.1, 12.2, 12.3, 12.4, 12.5
 */

import Class from "../models/class.js";
import ClassSubject from "../models/classSubject.js";
import Exam from "../models/exam.js";
import Result from "../models/result.js";
import AttendanceRecord from "../models/attendanceRecord.js";
import User from "../models/user.js";
import { catchAsync } from "../middleware/catchAsync.js";
import { calcSubjectAverage, avgToGPA } from "../utils/gpa.js";

/**
 * Get average GPA per class for the current academic period
 * GET /api/v1/analytics/gpa-by-class?academicYear=2024-2025
 * Admin only
 * Validates: Requirement 12.1
 */
export const getGpaByClass = catchAsync(async (req, res) => {
  const { academicYear } = req.query;

  if (!academicYear) {
    return res.status(400).json({
      success: false,
      message: "academicYear query parameter is required",
    });
  }

  // Find all classes for the academic year
  const classes = await Class.find({ academicYear }).populate("students");

  if (classes.length === 0) {
    return res.status(200).json({
      success: true,
      data: [],
    });
  }

  const classGpaData = [];

  for (const classDoc of classes) {
    const className = `${classDoc.grade}${classDoc.section}${
      classDoc.stream ? ` - ${classDoc.stream}` : ""
    }`;

    // Get all students in this class
    const students = classDoc.students;

    if (students.length === 0) {
      classGpaData.push({
        classId: classDoc._id,
        className,
        averageGpa: null,
        studentCount: 0,
      });
      continue;
    }

    // Calculate GPA for each student
    const studentGpas = [];

    for (const student of students) {
      // Find all ClassSubjects for this class
      const classSubjects = await ClassSubject.find({
        class: classDoc._id,
      }).populate("subject");

      if (classSubjects.length === 0) continue;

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
        if (quizResults.length > 0 && midtermResult && finalResult) {
          // Normalize midterm and final scores to 0-100
          const midtermScore =
            (midtermResult.score / midtermResult.exam.maxMarks) * 100;
          const finalScore = (finalResult.score / finalResult.exam.maxMarks) * 100;

          // Calculate weighted average
          const subjectAverage = calcSubjectAverage(
            quizResults,
            midtermScore,
            finalScore
          );
          subjectAverages.push(subjectAverage);
        }
      }

      // Calculate GPA if we have all subject averages
      if (subjectAverages.length === classSubjects.length) {
        // Calculate overall average
        const overallAverage =
          subjectAverages.reduce((sum, avg) => sum + avg, 0) /
          subjectAverages.length;

        // Convert to GPA
        const gpa = avgToGPA(overallAverage);
        studentGpas.push(gpa);
      }
    }

    // Calculate average GPA for the class
    const averageGpa =
      studentGpas.length > 0
        ? studentGpas.reduce((sum, gpa) => sum + gpa, 0) / studentGpas.length
        : null;

    classGpaData.push({
      classId: classDoc._id,
      className,
      averageGpa: averageGpa !== null ? Number(averageGpa.toFixed(2)) : null,
      studentCount: students.length,
      studentsWithGpa: studentGpas.length,
    });
  }

  res.status(200).json({
    success: true,
    data: classGpaData,
  });
});

/**
 * Get each student's subject average over time
 * GET /api/v1/analytics/student-subject-trend?classSubjectId=xxx
 * Teacher only (for their assigned subjects)
 * Validates: Requirements 12.2, 12.5
 */
export const getStudentSubjectTrend = catchAsync(async (req, res) => {
  const { classSubjectId } = req.query;

  if (!classSubjectId) {
    return res.status(400).json({
      success: false,
      message: "classSubjectId query parameter is required",
    });
  }

  // Find the ClassSubject
  const classSubject = await ClassSubject.findById(classSubjectId).populate(
    "class subject"
  );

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
      message: "You are not authorized to view analytics for this subject",
    });
  }

  // Get all students in this class
  const students = await User.find({
    classSection: classSubject.class._id,
    role: "Student",
  });

  if (students.length === 0) {
    return res.status(200).json({
      success: true,
      data: [],
    });
  }

  // Find all exams for this classSubject
  const exams = await Exam.find({ classSubject: classSubjectId }).sort({
    date: 1,
  });

  const studentTrends = [];

  for (const student of students) {
    const studentData = {
      studentId: student._id,
      studentName: `${student.name} ${student.lastname}`,
      examScores: [],
      subjectAverage: null,
      flagged: false,
    };

    // Get results for this student for these exams
    const examIds = exams.map((exam) => exam._id);
    const results = await Result.find({
      exam: { $in: examIds },
      student: student._id,
    }).populate("exam");

    // Build exam scores timeline
    for (const exam of exams) {
      const result = results.find((r) => String(r.exam._id) === String(exam._id));
      if (result) {
        const normalizedScore = (result.score / exam.maxMarks) * 100;
        studentData.examScores.push({
          examId: exam._id,
          examType: exam.type,
          examDate: exam.date,
          score: Number(normalizedScore.toFixed(2)),
        });
      }
    }

    // Calculate subject average
    const quizResults = [];
    const midtermResult = results.find((r) => r.exam.type === "Midterm");
    const finalResult = results.find((r) => r.exam.type === "Final");

    results.forEach((result) => {
      if (result.exam.type === "Quiz") {
        const normalizedScore = (result.score / result.exam.maxMarks) * 100;
        quizResults.push(normalizedScore);
      }
    });

    // Calculate subject average if we have all required components
    if (quizResults.length > 0 && midtermResult && finalResult) {
      const midtermScore =
        (midtermResult.score / midtermResult.exam.maxMarks) * 100;
      const finalScore = (finalResult.score / finalResult.exam.maxMarks) * 100;

      const subjectAverage = calcSubjectAverage(
        quizResults,
        midtermScore,
        finalScore
      );
      studentData.subjectAverage = Number(subjectAverage.toFixed(2));

      // Flag students with subject average < 50
      if (subjectAverage < 50) {
        studentData.flagged = true;
      }
    }

    studentTrends.push(studentData);
  }

  res.status(200).json({
    success: true,
    data: {
      classSubject: {
        id: classSubject._id,
        className: `${classSubject.class.grade}${classSubject.class.section}`,
        subjectName: classSubject.subject.name,
      },
      students: studentTrends,
    },
  });
});

/**
 * Get daily attendance rates per class over a date range
 * GET /api/v1/analytics/attendance-trend?classId=xxx&startDate=2024-01-01&endDate=2024-12-31
 * Admin only
 * Validates: Requirement 12.3
 */
export const getAttendanceTrend = catchAsync(async (req, res) => {
  const { classId, startDate, endDate } = req.query;

  if (!classId || !startDate || !endDate) {
    return res.status(400).json({
      success: false,
      message: "classId, startDate, and endDate query parameters are required",
    });
  }

  // Validate date format
  const start = new Date(startDate);
  const end = new Date(endDate);

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return res.status(400).json({
      success: false,
      message: "Invalid date format. Use YYYY-MM-DD",
    });
  }

  if (start > end) {
    return res.status(400).json({
      success: false,
      message: "startDate must be before or equal to endDate",
    });
  }

  // Find the class
  const classDoc = await Class.findById(classId).populate("students");

  if (!classDoc) {
    return res.status(404).json({
      success: false,
      message: "Class not found",
    });
  }

  const className = `${classDoc.grade}${classDoc.section}${
    classDoc.stream ? ` - ${classDoc.stream}` : ""
  }`;

  // Get all attendance records for this class within the date range
  const attendanceRecords = await AttendanceRecord.find({
    class: classId,
    date: { $gte: start, $lte: end },
  }).sort({ date: 1 });

  // Group records by date
  const recordsByDate = {};

  attendanceRecords.forEach((record) => {
    const dateKey = record.date.toISOString().split("T")[0];
    if (!recordsByDate[dateKey]) {
      recordsByDate[dateKey] = {
        present: 0,
        absent: 0,
        late: 0,
        total: 0,
      };
    }

    recordsByDate[dateKey].total++;
    if (record.status === "Present") {
      recordsByDate[dateKey].present++;
    } else if (record.status === "Absent") {
      recordsByDate[dateKey].absent++;
    } else if (record.status === "Late") {
      recordsByDate[dateKey].late++;
    }
  });

  // Build daily attendance trend
  const dailyTrend = Object.keys(recordsByDate)
    .sort()
    .map((date) => {
      const data = recordsByDate[date];
      const attendanceRate =
        data.total > 0 ? (data.present / data.total) * 100 : 0;

      return {
        date,
        present: data.present,
        absent: data.absent,
        late: data.late,
        total: data.total,
        attendanceRate: Number(attendanceRate.toFixed(2)),
      };
    });

  res.status(200).json({
    success: true,
    data: {
      class: {
        id: classDoc._id,
        name: className,
        totalStudents: classDoc.students.length,
      },
      dateRange: {
        start: startDate,
        end: endDate,
      },
      dailyTrend,
    },
  });
});

/**
 * Get students sorted by GPA descending
 * GET /api/v1/analytics/class-ranking?classId=xxx
 * Homeroom_Teacher only (for their own class)
 * Validates: Requirement 12.4
 */
export const getClassRanking = catchAsync(async (req, res) => {
  const { classId } = req.query;

  if (!classId) {
    return res.status(400).json({
      success: false,
      message: "classId query parameter is required",
    });
  }

  // Find the class
  const classDoc = await Class.findById(classId).populate("students");

  if (!classDoc) {
    return res.status(404).json({
      success: false,
      message: "Class not found",
    });
  }

  // Verify that the user is the homeroom teacher for this class
  if (String(classDoc.homeroomTeacher) !== String(req.user._id)) {
    return res.status(403).json({
      success: false,
      message: "You are not authorized to view rankings for this class",
    });
  }

  const className = `${classDoc.grade}${classDoc.section}${
    classDoc.stream ? ` - ${classDoc.stream}` : ""
  }`;

  // Get all students in this class
  const students = classDoc.students;

  if (students.length === 0) {
    return res.status(200).json({
      success: true,
      data: {
        class: {
          id: classDoc._id,
          name: className,
        },
        rankings: [],
      },
    });
  }

  // Calculate GPA for each student
  const studentRankings = [];

  for (const student of students) {
    // Find all ClassSubjects for this class
    const classSubjects = await ClassSubject.find({
      class: classDoc._id,
    }).populate("subject");

    if (classSubjects.length === 0) {
      studentRankings.push({
        studentId: student._id,
        studentName: `${student.name} ${student.lastname}`,
        gpa: null,
        subjectCount: 0,
      });
      continue;
    }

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
      const midtermResult = results.find((r) => r.exam.type === "Midterm");
      const finalResult = results.find((r) => r.exam.type === "Final");

      results.forEach((result) => {
        if (result.exam.type === "Quiz") {
          const normalizedScore = (result.score / result.exam.maxMarks) * 100;
          quizResults.push(normalizedScore);
        }
      });

      // Calculate subject average if we have all required components
      if (quizResults.length > 0 && midtermResult && finalResult) {
        const midtermScore =
          (midtermResult.score / midtermResult.exam.maxMarks) * 100;
        const finalScore = (finalResult.score / finalResult.exam.maxMarks) * 100;

        const subjectAverage = calcSubjectAverage(
          quizResults,
          midtermScore,
          finalScore
        );
        subjectAverages.push(subjectAverage);
      }
    }

    // Calculate GPA if we have all subject averages
    let gpa = null;
    if (subjectAverages.length === classSubjects.length) {
      const overallAverage =
        subjectAverages.reduce((sum, avg) => sum + avg, 0) /
        subjectAverages.length;
      gpa = avgToGPA(overallAverage);
    }

    studentRankings.push({
      studentId: student._id,
      studentName: `${student.name} ${student.lastname}`,
      gpa: gpa !== null ? Number(gpa.toFixed(2)) : null,
      subjectCount: classSubjects.length,
      completedSubjects: subjectAverages.length,
    });
  }

  // Sort by GPA descending (null values at the end)
  studentRankings.sort((a, b) => {
    if (a.gpa === null && b.gpa === null) return 0;
    if (a.gpa === null) return 1;
    if (b.gpa === null) return -1;
    return b.gpa - a.gpa;
  });

  // Add rank to each student
  let currentRank = 1;
  studentRankings.forEach((student, index) => {
    if (student.gpa !== null) {
      // Handle ties - same GPA gets same rank
      if (index > 0 && studentRankings[index - 1].gpa === student.gpa) {
        student.rank = studentRankings[index - 1].rank;
      } else {
        student.rank = currentRank;
      }
      currentRank++;
    } else {
      student.rank = null;
    }
  });

  res.status(200).json({
    success: true,
    data: {
      class: {
        id: classDoc._id,
        name: className,
      },
      rankings: studentRankings,
    },
  });
});
