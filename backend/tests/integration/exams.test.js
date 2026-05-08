/**
 * Integration Tests for Exam and Results API
 * Tests CRUD operations and GPA calculations
 * Validates: Requirements 7.1, 7.2, 7.5, 7.6, 7.7, 7.8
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
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import {
  createExam,
  getExams,
  enterResult,
  getResultsForClass,
  getMyResults,
} from "../../controllers/exams.js";

// Create Express app for testing
const app = express();
app.use(express.json());
app.use(cookieParser());

// Setup routes manually
app.post(
  "/api/v1/exams",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  createExam
);
app.get("/api/v1/exams", requireAuth, getExams);
app.post(
  "/api/v1/results",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  enterResult
);
app.get(
  "/api/v1/results/class/:classId",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher", "Admin"),
  getResultsForClass
);
app.get("/api/v1/results/me", requireAuth, requireRole("Student"), getMyResults);

describe("Exam and Results API", () => {
  let teacherToken;
  let studentToken;
  let adminToken;
  let teacher;
  let student;
  let admin;
  let testClass;
  let testSubject;
  let testClassSubject;

  // Helper function to generate token
  const generateToken = (userId) => {
    return jwt.sign({ _id: userId }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });
  };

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

  beforeEach(async () => {
    // Clear collections
    await User.deleteMany({});
    await Class.deleteMany({});
    await Subject.deleteMany({});
    await ClassSubject.deleteMany({});
    await Exam.deleteMany({});
    await Result.deleteMany({});

    // Create test users
    teacher = await User.create({
      name: "John",
      lastname: "Teacher",
      email: "teacher@test.com",
      password: "password123",
      role: "Teacher",
    });

    student = await User.create({
      name: "Jane",
      lastname: "Student",
      email: "student@test.com",
      password: "password123",
      role: "Student",
      grade: 10,
    });

    admin = await User.create({
      name: "Admin",
      lastname: "User",
      email: "admin@test.com",
      password: "password123",
      role: "Admin",
    });

    // Create test class
    testClass = await Class.create({
      grade: 10,
      section: "A",
      academicYear: "2024-2025",
      homeroomTeacher: teacher._id,
    });

    // Update student with class
    student.classSection = testClass._id;
    await student.save();

    // Create test subject
    testSubject = await Subject.create({
      name: "Mathematics",
      grades: [10],
    });

    // Create ClassSubject
    testClassSubject = await ClassSubject.create({
      class: testClass._id,
      subject: testSubject._id,
      teacher: teacher._id,
    });

    // Generate tokens
    teacherToken = generateToken(teacher._id);
    studentToken = generateToken(student._id);
    adminToken = generateToken(admin._id);
  });

  describe("POST /api/v1/exams", () => {
    it("should create an exam as a teacher", async () => {
      const examData = {
        classSubjectId: testClassSubject._id,
        type: "Quiz",
        date: new Date("2024-12-01"),
        maxMarks: 100,
      };

      const response = await request(app)
        .post("/api/v1/exams")
        .set("Cookie", `token=${teacherToken}`)
        .send(examData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.type).toBe("Quiz");
      expect(response.body.data.maxMarks).toBe(100);
    });

    it("should reject exam creation with invalid type", async () => {
      const examData = {
        classSubjectId: testClassSubject._id,
        type: "InvalidType",
        date: new Date("2024-12-01"),
        maxMarks: 100,
      };

      const response = await request(app)
        .post("/api/v1/exams")
        .set("Cookie", `token=${teacherToken}`)
        .send(examData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("Quiz, Midterm, or Final");
    });

    it("should reject exam creation by unauthorized teacher", async () => {
      const otherTeacher = await User.create({
        name: "Other",
        lastname: "Teacher",
        email: "other@test.com",
        password: "password123",
        role: "Teacher",
      });

      const otherToken = generateToken(otherTeacher._id);

      const examData = {
        classSubjectId: testClassSubject._id,
        type: "Quiz",
        date: new Date("2024-12-01"),
        maxMarks: 100,
      };

      const response = await request(app)
        .post("/api/v1/exams")
        .set("Cookie", `token=${otherToken}`)
        .send(examData)
        .expect(403);

      expect(response.body.success).toBe(false);
    });

    it("should reject exam creation by student", async () => {
      const examData = {
        classSubjectId: testClassSubject._id,
        type: "Quiz",
        date: new Date("2024-12-01"),
        maxMarks: 100,
      };

      const response = await request(app)
        .post("/api/v1/exams")
        .set("Cookie", `token=${studentToken}`)
        .send(examData)
        .expect(403);

      expect(response.body.success).toBe(false);
    });
  });

  describe("GET /api/v1/exams", () => {
    beforeEach(async () => {
      await Exam.create({
        classSubject: testClassSubject._id,
        type: "Quiz",
        date: new Date("2024-12-01"),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      await Exam.create({
        classSubject: testClassSubject._id,
        type: "Midterm",
        date: new Date("2024-12-15"),
        maxMarks: 100,
        createdBy: teacher._id,
      });
    });

    it("should get all exams", async () => {
      const response = await request(app)
        .get("/api/v1/exams")
        .set("Cookie", `token=${teacherToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.count).toBe(2);
      expect(response.body.data).toHaveLength(2);
    });

    it("should filter exams by classSubjectId", async () => {
      const response = await request(app)
        .get(`/api/v1/exams?classSubjectId=${testClassSubject._id}`)
        .set("Cookie", `token=${teacherToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.count).toBe(2);
    });
  });

  describe("POST /api/v1/results", () => {
    let testExam;

    beforeEach(async () => {
      testExam = await Exam.create({
        classSubject: testClassSubject._id,
        type: "Quiz",
        date: new Date("2024-12-01"),
        maxMarks: 100,
        createdBy: teacher._id,
      });
    });

    it("should enter a result as a teacher", async () => {
      const resultData = {
        examId: testExam._id,
        studentId: student._id,
        score: 85,
      };

      const response = await request(app)
        .post("/api/v1/results")
        .set("Cookie", `token=${teacherToken}`)
        .send(resultData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.score).toBe(85);
    });

    it("should reject result with score exceeding maxMarks", async () => {
      const resultData = {
        examId: testExam._id,
        studentId: student._id,
        score: 150,
      };

      const response = await request(app)
        .post("/api/v1/results")
        .set("Cookie", `token=${teacherToken}`)
        .send(resultData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("between 0 and");
    });

    it("should reject result entry by unauthorized teacher", async () => {
      const otherTeacher = await User.create({
        name: "Other",
        lastname: "Teacher",
        email: "other@test.com",
        password: "password123",
        role: "Teacher",
      });

      const otherToken = generateToken(otherTeacher._id);

      const resultData = {
        examId: testExam._id,
        studentId: student._id,
        score: 85,
      };

      const response = await request(app)
        .post("/api/v1/results")
        .set("Cookie", `token=${otherToken}`)
        .send(resultData)
        .expect(403);

      expect(response.body.success).toBe(false);
    });

    it("should update existing result on re-entry", async () => {
      // First entry
      await Result.create({
        exam: testExam._id,
        student: student._id,
        score: 75,
      });

      // Re-entry with updated score
      const resultData = {
        examId: testExam._id,
        studentId: student._id,
        score: 90,
      };

      const response = await request(app)
        .post("/api/v1/results")
        .set("Cookie", `token=${teacherToken}`)
        .send(resultData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.score).toBe(90);

      // Verify only one result exists
      const results = await Result.find({
        exam: testExam._id,
        student: student._id,
      });
      expect(results).toHaveLength(1);
    });
  });

  describe("GET /api/v1/results/me", () => {
    beforeEach(async () => {
      // Create exams
      const quiz1 = await Exam.create({
        classSubject: testClassSubject._id,
        type: "Quiz",
        date: new Date("2024-11-01"),
        maxMarks: 50,
        createdBy: teacher._id,
      });

      const quiz2 = await Exam.create({
        classSubject: testClassSubject._id,
        type: "Quiz",
        date: new Date("2024-11-15"),
        maxMarks: 50,
        createdBy: teacher._id,
      });

      const midterm = await Exam.create({
        classSubject: testClassSubject._id,
        type: "Midterm",
        date: new Date("2024-12-01"),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      const final = await Exam.create({
        classSubject: testClassSubject._id,
        type: "Final",
        date: new Date("2024-12-20"),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      // Create results
      await Result.create({
        exam: quiz1._id,
        student: student._id,
        score: 40, // 80%
      });

      await Result.create({
        exam: quiz2._id,
        student: student._id,
        score: 45, // 90%
      });

      await Result.create({
        exam: midterm._id,
        student: student._id,
        score: 85, // 85%
      });

      await Result.create({
        exam: final._id,
        student: student._id,
        score: 90, // 90%
      });
    });

    it("should get student's own results with GPA", async () => {
      const response = await request(app)
        .get("/api/v1/results/me")
        .set("Cookie", `token=${studentToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.subjects).toHaveLength(1);
      expect(response.body.data.subjects[0].subjectName).toBe("Mathematics");
      expect(response.body.data.subjects[0].quizzes).toHaveLength(2);
      expect(response.body.data.subjects[0].average).toBeCloseTo(87.5, 1);
      expect(response.body.data.gpa).toBe(3.0); // 87.5% = B = 3.0
    });

    it("should reject access by non-student", async () => {
      const response = await request(app)
        .get("/api/v1/results/me")
        .set("Cookie", `token=${teacherToken}`)
        .expect(403);

      expect(response.body.success).toBe(false);
    });
  });

  describe("GET /api/v1/results/class/:classId", () => {
    beforeEach(async () => {
      // Create exams
      const quiz = await Exam.create({
        classSubject: testClassSubject._id,
        type: "Quiz",
        date: new Date("2024-11-01"),
        maxMarks: 50,
        createdBy: teacher._id,
      });

      const midterm = await Exam.create({
        classSubject: testClassSubject._id,
        type: "Midterm",
        date: new Date("2024-12-01"),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      const final = await Exam.create({
        classSubject: testClassSubject._id,
        type: "Final",
        date: new Date("2024-12-20"),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      // Create results
      await Result.create({
        exam: quiz._id,
        student: student._id,
        score: 45, // 90%
      });

      await Result.create({
        exam: midterm._id,
        student: student._id,
        score: 80, // 80%
      });

      await Result.create({
        exam: final._id,
        student: student._id,
        score: 85, // 85%
      });
    });

    it("should get class results with GPA as teacher", async () => {
      const response = await request(app)
        .get(`/api/v1/results/class/${testClass._id}`)
        .set("Cookie", `token=${teacherToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].studentName).toBe("Jane Student");
      expect(response.body.data[0].subjects).toHaveLength(1);
      expect(response.body.data[0].gpa).toBe(3.0); // ~84% = B = 3.0
    });

    it("should get class results as admin", async () => {
      const response = await request(app)
        .get(`/api/v1/results/class/${testClass._id}`)
        .set("Cookie", `token=${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
    });

    it("should reject access by student", async () => {
      const response = await request(app)
        .get(`/api/v1/results/class/${testClass._id}`)
        .set("Cookie", `token=${studentToken}`)
        .expect(403);

      expect(response.body.success).toBe(false);
    });
  });
});
