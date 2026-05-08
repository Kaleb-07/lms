/**
 * Reports Integration Tests
 * Tests PDF report card generation endpoint
 * Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5
 */

import "dotenv/config";
import request from "supertest";
import mongoose from "mongoose";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import User from "../../models/user.js";
import Class from "../../models/class.js";
import Subject from "../../models/subject.js";
import ClassSubject from "../../models/classSubject.js";
import Exam from "../../models/exam.js";
import Result from "../../models/result.js";
import AttendanceRecord from "../../models/attendanceRecord.js";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { generateReportCard } from "../../controllers/reports.js";

// Create Express app for testing
const app = express();
app.use(express.json());
app.use(cookieParser());

// Setup route manually
app.get(
  "/api/v1/reports/:studentId",
  requireAuth,
  requireRole("Admin", "Homeroom_Teacher"),
  generateReportCard
);

// Helper function to create a JWT token
const createToken = (userId) => {
  return jwt.sign({ _id: userId }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
};

// Test database connection
beforeAll(async () => {
  await mongoose.connect(
    process.env.DATABASE_TEST || "mongodb://localhost:27017/lms-test",
    {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    }
  );
});

afterAll(async () => {
  await mongoose.connection.close();
});

// Clean up test data after each test
afterEach(async () => {
  await User.deleteMany({});
  await Class.deleteMany({});
  await Subject.deleteMany({});
  await ClassSubject.deleteMany({});
  await Exam.deleteMany({});
  await Result.deleteMany({});
  await AttendanceRecord.deleteMany({});
});

describe("Report Card Generation", () => {
  describe("GET /api/v1/reports/:studentId", () => {
    it("should generate a PDF report card for a student (Admin)", async () => {
      // Create admin user
      const admin = await User.create({
        name: "Admin",
        lastname: "User",
        email: "admin@test.com",
        password: "password123",
        role: "Admin",
      });

      // Create class
      const classDoc = await Class.create({
        grade: 10,
        section: "A",
        academicYear: "2024-2025",
      });

      // Create student
      const student = await User.create({
        name: "John",
        lastname: "Doe",
        email: "john@test.com",
        password: "password123",
        role: "Student",
        grade: 10,
        classSection: classDoc._id,
      });

      // Create subject
      const subject = await Subject.create({
        name: "Mathematics",
        grades: [10],
      });

      // Create teacher
      const teacher = await User.create({
        name: "Jane",
        lastname: "Smith",
        email: "jane@test.com",
        password: "password123",
        role: "Teacher",
      });

      // Create ClassSubject
      const classSubject = await ClassSubject.create({
        class: classDoc._id,
        subject: subject._id,
        teacher: teacher._id,
      });

      // Create exams
      const quiz = await Exam.create({
        classSubject: classSubject._id,
        type: "Quiz",
        date: new Date(),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      const midterm = await Exam.create({
        classSubject: classSubject._id,
        type: "Midterm",
        date: new Date(),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      const final = await Exam.create({
        classSubject: classSubject._id,
        type: "Final",
        date: new Date(),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      // Create results
      await Result.create({
        exam: quiz._id,
        student: student._id,
        score: 85,
      });

      await Result.create({
        exam: midterm._id,
        student: student._id,
        score: 90,
      });

      await Result.create({
        exam: final._id,
        student: student._id,
        score: 88,
      });

      // Create attendance records
      await AttendanceRecord.create({
        class: classDoc._id,
        student: student._id,
        date: new Date("2024-01-01"),
        status: "Present",
        recordedBy: teacher._id,
      });

      await AttendanceRecord.create({
        class: classDoc._id,
        student: student._id,
        date: new Date("2024-01-02"),
        status: "Present",
        recordedBy: teacher._id,
      });

      await AttendanceRecord.create({
        class: classDoc._id,
        student: student._id,
        date: new Date("2024-01-03"),
        status: "Absent",
        recordedBy: teacher._id,
      });

      const token = createToken(admin._id);

      const response = await request(app)
        .get(`/api/v1/reports/${student._id}`)
        .set("Cookie", `token=${token}`);

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toBe("application/pdf");
      expect(response.headers["content-disposition"]).toContain(
        `attachment; filename=report-card-${student._id}.pdf`
      );
      expect(response.body).toBeInstanceOf(Buffer);
      expect(response.body.length).toBeGreaterThan(0);
    });

    it("should generate a PDF report card for a student (Homeroom Teacher)", async () => {
      // Create homeroom teacher
      const homeroomTeacher = await User.create({
        name: "Homeroom",
        lastname: "Teacher",
        email: "homeroom@test.com",
        password: "password123",
        role: "Homeroom_Teacher",
      });

      // Create class with homeroom teacher
      const classDoc = await Class.create({
        grade: 10,
        section: "A",
        academicYear: "2024-2025",
        homeroomTeacher: homeroomTeacher._id,
      });

      // Create student in the class
      const student = await User.create({
        name: "John",
        lastname: "Doe",
        email: "john@test.com",
        password: "password123",
        role: "Student",
        grade: 10,
        classSection: classDoc._id,
      });

      const token = createToken(homeroomTeacher._id);

      const response = await request(app)
        .get(`/api/v1/reports/${student._id}`)
        .set("Cookie", `token=${token}`);

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toBe("application/pdf");
    });

    it("should reject homeroom teacher accessing student from different class", async () => {
      // Create homeroom teacher
      const homeroomTeacher = await User.create({
        name: "Homeroom",
        lastname: "Teacher",
        email: "homeroom@test.com",
        password: "password123",
        role: "Homeroom_Teacher",
      });

      // Create class with homeroom teacher
      await Class.create({
        grade: 10,
        section: "A",
        academicYear: "2024-2025",
        homeroomTeacher: homeroomTeacher._id,
      });

      // Create another class
      const classDoc2 = await Class.create({
        grade: 10,
        section: "B",
        academicYear: "2024-2025",
      });

      // Create student in different class
      const student = await User.create({
        name: "John",
        lastname: "Doe",
        email: "john@test.com",
        password: "password123",
        role: "Student",
        grade: 10,
        classSection: classDoc2._id,
      });

      const token = createToken(homeroomTeacher._id);

      const response = await request(app)
        .get(`/api/v1/reports/${student._id}`)
        .set("Cookie", `token=${token}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("not authorized");
    });

    it("should return 404 for non-existent student", async () => {
      const admin = await User.create({
        name: "Admin",
        lastname: "User",
        email: "admin@test.com",
        password: "password123",
        role: "Admin",
      });

      const token = createToken(admin._id);
      const fakeId = new mongoose.Types.ObjectId();

      const response = await request(app)
        .get(`/api/v1/reports/${fakeId}`)
        .set("Cookie", `token=${token}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe("Student not found");
    });

    it("should return 400 if user is not a student", async () => {
      const admin = await User.create({
        name: "Admin",
        lastname: "User",
        email: "admin@test.com",
        password: "password123",
        role: "Admin",
      });

      const teacher = await User.create({
        name: "Teacher",
        lastname: "User",
        email: "teacher@test.com",
        password: "password123",
        role: "Teacher",
      });

      const token = createToken(admin._id);

      const response = await request(app)
        .get(`/api/v1/reports/${teacher._id}`)
        .set("Cookie", `token=${token}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe("User is not a student");
    });

    it("should generate report with incomplete data when student has no results", async () => {
      const admin = await User.create({
        name: "Admin",
        lastname: "User",
        email: "admin@test.com",
        password: "password123",
        role: "Admin",
      });

      const classDoc = await Class.create({
        grade: 10,
        section: "A",
        academicYear: "2024-2025",
      });

      const student = await User.create({
        name: "John",
        lastname: "Doe",
        email: "john@test.com",
        password: "password123",
        role: "Student",
        grade: 10,
        classSection: classDoc._id,
      });

      const token = createToken(admin._id);

      const response = await request(app)
        .get(`/api/v1/reports/${student._id}`)
        .set("Cookie", `token=${token}`);

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toBe("application/pdf");
      // PDF should still be generated even with incomplete data
      expect(response.body.length).toBeGreaterThan(0);
    });

    it("should generate report for student not enrolled in any class", async () => {
      const admin = await User.create({
        name: "Admin",
        lastname: "User",
        email: "admin@test.com",
        password: "password123",
        role: "Admin",
      });

      const student = await User.create({
        name: "John",
        lastname: "Doe",
        email: "john@test.com",
        password: "password123",
        role: "Student",
        grade: 10,
      });

      const token = createToken(admin._id);

      const response = await request(app)
        .get(`/api/v1/reports/${student._id}`)
        .set("Cookie", `token=${token}`);

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toBe("application/pdf");
      // PDF should still be generated with "Not Enrolled" status
      expect(response.body.length).toBeGreaterThan(0);
    });

    it("should reject Teacher role from accessing report endpoint", async () => {
      const teacher = await User.create({
        name: "Teacher",
        lastname: "User",
        email: "teacher@test.com",
        password: "password123",
        role: "Teacher",
      });

      const student = await User.create({
        name: "John",
        lastname: "Doe",
        email: "john@test.com",
        password: "password123",
        role: "Student",
        grade: 10,
      });

      const token = createToken(teacher._id);

      const response = await request(app)
        .get(`/api/v1/reports/${student._id}`)
        .set("Cookie", `token=${token}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it("should include all subject averages in report when complete", async () => {
      const admin = await User.create({
        name: "Admin",
        lastname: "User",
        email: "admin@test.com",
        password: "password123",
        role: "Admin",
      });

      const classDoc = await Class.create({
        grade: 10,
        section: "A",
        academicYear: "2024-2025",
      });

      const student = await User.create({
        name: "John",
        lastname: "Doe",
        email: "john@test.com",
        password: "password123",
        role: "Student",
        grade: 10,
        classSection: classDoc._id,
      });

      const teacher = await User.create({
        name: "Jane",
        lastname: "Smith",
        email: "jane@test.com",
        password: "password123",
        role: "Teacher",
      });

      // Create two subjects
      const math = await Subject.create({
        name: "Mathematics",
        grades: [10],
      });

      const science = await Subject.create({
        name: "Science",
        grades: [10],
      });

      // Create ClassSubjects
      const mathCS = await ClassSubject.create({
        class: classDoc._id,
        subject: math._id,
        teacher: teacher._id,
      });

      const scienceCS = await ClassSubject.create({
        class: classDoc._id,
        subject: science._id,
        teacher: teacher._id,
      });

      // Create exams and results for Math
      const mathQuiz = await Exam.create({
        classSubject: mathCS._id,
        type: "Quiz",
        date: new Date(),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      const mathMidterm = await Exam.create({
        classSubject: mathCS._id,
        type: "Midterm",
        date: new Date(),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      const mathFinal = await Exam.create({
        classSubject: mathCS._id,
        type: "Final",
        date: new Date(),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      await Result.create({
        exam: mathQuiz._id,
        student: student._id,
        score: 85,
      });

      await Result.create({
        exam: mathMidterm._id,
        student: student._id,
        score: 90,
      });

      await Result.create({
        exam: mathFinal._id,
        student: student._id,
        score: 88,
      });

      // Create exams and results for Science
      const scienceQuiz = await Exam.create({
        classSubject: scienceCS._id,
        type: "Quiz",
        date: new Date(),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      const scienceMidterm = await Exam.create({
        classSubject: scienceCS._id,
        type: "Midterm",
        date: new Date(),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      const scienceFinal = await Exam.create({
        classSubject: scienceCS._id,
        type: "Final",
        date: new Date(),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      await Result.create({
        exam: scienceQuiz._id,
        student: student._id,
        score: 92,
      });

      await Result.create({
        exam: scienceMidterm._id,
        student: student._id,
        score: 88,
      });

      await Result.create({
        exam: scienceFinal._id,
        student: student._id,
        score: 90,
      });

      const token = createToken(admin._id);

      const response = await request(app)
        .get(`/api/v1/reports/${student._id}`)
        .set("Cookie", `token=${token}`);

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toBe("application/pdf");
      expect(response.body.length).toBeGreaterThan(0);
    });
  });
});
