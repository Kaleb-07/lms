/**
 * Reports Controller
 * Handles PDF report card generation
 * Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5
 */

import PDFDocument from "pdfkit";
import User from "../models/user.js";
import Class from "../models/class.js";
import ClassSubject from "../models/classSubject.js";
import Exam from "../models/exam.js";
import Result from "../models/result.js";
import AttendanceRecord from "../models/attendanceRecord.js";
import { catchAsync } from "../middleware/catchAsync.js";
import { calcSubjectAverage, avgToGPA } from "../utils/gpa.js";

/**
 * Generate PDF report card for a student
 * GET /api/v1/reports/:studentId
 * Accessible to Admin and Homeroom_Teacher (for their own class students only)
 * Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5
 */
export const generateReportCard = catchAsync(async (req, res) => {
  const { studentId } = req.params;

  // Find the student
  const student = await User.findById(studentId).populate("classSection");

  if (!student) {
    return res.status(404).json({
      success: false,
      message: "Student not found",
    });
  }

  if (student.role !== "Student") {
    return res.status(400).json({
      success: false,
      message: "User is not a student",
    });
  }

  // Authorization check for Homeroom_Teacher
  if (req.user.role === "Homeroom_Teacher") {
    // Verify that the student is in the homeroom teacher's class
    if (!student.classSection) {
      return res.status(403).json({
        success: false,
        message: "Student is not enrolled in any class",
      });
    }

    const classDoc = await Class.findById(student.classSection._id);
    if (String(classDoc.homeroomTeacher) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to generate report cards for this student",
      });
    }
  }

  // Gather report card data
  const reportData = await gatherReportCardData(student);

  // Generate PDF
  const doc = new PDFDocument({ margin: 50 });

  // Set response headers
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename=report-card-${student._id}.pdf`
  );

  // Pipe the PDF to the response
  doc.pipe(res);

  // Build the PDF content
  buildReportCardPDF(doc, reportData);

  // Finalize the PDF
  doc.end();
});

/**
 * Gather all data needed for the report card
 * @param {Object} student - Student user object with populated classSection
 * @returns {Object} Report card data
 */
async function gatherReportCardData(student) {
  const data = {
    studentName: `${student.name} ${student.lastname}`,
    studentEmail: student.email,
    className: "Not Enrolled",
    academicYear: "N/A",
    grade: student.grade || "N/A",
    subjects: [],
    overallGPA: null,
    attendance: {
      present: 0,
      absent: 0,
      late: 0,
      total: 0,
      attendanceRate: 0,
    },
  };

  // If student is not enrolled in a class, return incomplete data
  if (!student.classSection) {
    return data;
  }

  const classDoc = student.classSection;
  data.className = `${classDoc.grade}${classDoc.section}${
    classDoc.stream ? ` - ${classDoc.stream}` : ""
  }`;
  data.academicYear = classDoc.academicYear;

  // Get all ClassSubjects for this class
  const classSubjects = await ClassSubject.find({
    class: classDoc._id,
  }).populate("subject teacher");

  const subjectAverages = [];

  // Calculate subject averages
  for (const classSubject of classSubjects) {
    const subjectData = {
      subjectName: classSubject.subject.name,
      teacherName: `${classSubject.teacher.name} ${classSubject.teacher.lastname}`,
      average: null,
      gpa: null,
      letterGrade: null,
      status: "Incomplete",
    };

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
      const average = calcSubjectAverage(quizResults, midtermScore, finalScore);
      const gpa = avgToGPA(average);

      subjectData.average = Number(average.toFixed(2));
      subjectData.gpa = Number(gpa.toFixed(2));
      subjectData.letterGrade = getLetterGrade(average);
      subjectData.status = "Complete";

      subjectAverages.push(average);
    }

    data.subjects.push(subjectData);
  }

  // Calculate overall GPA if all subjects are complete
  if (
    subjectAverages.length > 0 &&
    subjectAverages.length === classSubjects.length
  ) {
    const overallAverage =
      subjectAverages.reduce((sum, avg) => sum + avg, 0) /
      subjectAverages.length;
    data.overallGPA = Number(avgToGPA(overallAverage).toFixed(2));
  }

  // Get attendance summary
  const attendanceRecords = await AttendanceRecord.find({
    class: classDoc._id,
    student: student._id,
  });

  data.attendance.total = attendanceRecords.length;
  attendanceRecords.forEach((record) => {
    if (record.status === "Present") {
      data.attendance.present++;
    } else if (record.status === "Absent") {
      data.attendance.absent++;
    } else if (record.status === "Late") {
      data.attendance.late++;
    }
  });

  if (data.attendance.total > 0) {
    data.attendance.attendanceRate = Number(
      ((data.attendance.present / data.attendance.total) * 100).toFixed(2)
    );
  }

  return data;
}

/**
 * Convert average to letter grade
 * @param {number} avg - Average score (0-100)
 * @returns {string} Letter grade
 */
function getLetterGrade(avg) {
  if (avg >= 90) return "A";
  if (avg >= 80) return "B";
  if (avg >= 70) return "C";
  if (avg >= 60) return "D";
  return "F";
}

/**
 * Build the PDF document content
 * @param {PDFDocument} doc - PDFKit document instance
 * @param {Object} data - Report card data
 */
function buildReportCardPDF(doc, data) {
  // Header
  doc
    .fontSize(24)
    .font("Helvetica-Bold")
    .text("REPORT CARD", { align: "center" });

  doc.moveDown(0.5);

  doc
    .fontSize(12)
    .font("Helvetica")
    .text(`Academic Year: ${data.academicYear}`, { align: "center" });

  doc.moveDown(1.5);

  // Student Information
  doc.fontSize(14).font("Helvetica-Bold").text("Student Information");
  doc.moveDown(0.3);

  doc.fontSize(11).font("Helvetica");
  doc.text(`Name: ${data.studentName}`);
  doc.text(`Email: ${data.studentEmail}`);
  doc.text(`Grade: ${data.grade}`);
  doc.text(`Class: ${data.className}`);

  doc.moveDown(1.5);

  // Academic Performance
  doc.fontSize(14).font("Helvetica-Bold").text("Academic Performance");
  doc.moveDown(0.5);

  if (data.subjects.length === 0) {
    doc
      .fontSize(11)
      .font("Helvetica-Oblique")
      .text("No subjects assigned to this class.");
  } else {
    // Table header
    const tableTop = doc.y;
    const col1X = 50;
    const col2X = 200;
    const col3X = 320;
    const col4X = 380;
    const col5X = 450;

    doc.fontSize(10).font("Helvetica-Bold");
    doc.text("Subject", col1X, tableTop);
    doc.text("Teacher", col2X, tableTop);
    doc.text("Average", col3X, tableTop);
    doc.text("Grade", col4X, tableTop);
    doc.text("GPA", col5X, tableTop);

    doc.moveDown(0.3);

    // Draw line under header
    doc
      .moveTo(col1X, doc.y)
      .lineTo(520, doc.y)
      .stroke();

    doc.moveDown(0.3);

    // Table rows
    doc.fontSize(10).font("Helvetica");

    data.subjects.forEach((subject) => {
      const rowY = doc.y;

      doc.text(subject.subjectName, col1X, rowY, { width: 140 });
      doc.text(subject.teacherName, col2X, rowY, { width: 110 });

      if (subject.status === "Complete") {
        doc.text(subject.average.toString(), col3X, rowY);
        doc.text(subject.letterGrade, col4X, rowY);
        doc.text(subject.gpa.toString(), col5X, rowY);
      } else {
        doc.font("Helvetica-Oblique").text("Incomplete", col3X, rowY);
        doc.font("Helvetica");
      }

      doc.moveDown(0.8);
    });

    doc.moveDown(0.5);

    // Overall GPA
    doc.fontSize(12).font("Helvetica-Bold");
    if (data.overallGPA !== null) {
      doc.text(`Overall GPA: ${data.overallGPA} / 4.0`);
    } else {
      doc
        .font("Helvetica-Bold-Oblique")
        .text("Overall GPA: Incomplete (not all subjects graded)");
    }
  }

  doc.moveDown(1.5);

  // Attendance Summary
  doc.fontSize(14).font("Helvetica-Bold").text("Attendance Summary");
  doc.moveDown(0.5);

  doc.fontSize(11).font("Helvetica");

  if (data.attendance.total === 0) {
    doc
      .font("Helvetica-Oblique")
      .text("No attendance records available for this student.");
  } else {
    doc.text(`Total Days Recorded: ${data.attendance.total}`);
    doc.text(`Present: ${data.attendance.present}`);
    doc.text(`Absent: ${data.attendance.absent}`);
    doc.text(`Late: ${data.attendance.late}`);
    doc.text(`Attendance Rate: ${data.attendance.attendanceRate}%`);
  }

  doc.moveDown(2);

  // Footer
  doc
    .fontSize(9)
    .font("Helvetica-Oblique")
    .text(`Generated on: ${new Date().toLocaleDateString()}`, {
      align: "center",
    });
}
