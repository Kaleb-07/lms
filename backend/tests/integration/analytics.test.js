/**
 * Integration Tests for Analytics API
 * Tests analytics endpoints for GPA, attendance trends, and class rankings
 * Validates: Requirements 12.1, 12.2, 12.3, 12.4, 12.5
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
import {
  getGpaByClass,
  getStudentSubjectTrend,
  getAttendanceTrend,
  getClassRanking,
} from "../../controllers/analytics.js";

// Create Express app for testing
const app = express();
app.use(express.json());
app.use(cookieParser());

// Setup routes manually
app.get(
  "/api/v1/analytics/gpa-by-class",
  requireAuth,
  requireRole("Admin"),
  getGpaByClass
);
app.get(
  "/api/v1/analytics/student-subject-trend",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  getStudentSubjectTrend
);
app.get(
  "/api/v1/analytics/attendance-trend",
  requireAuth,
  requireRole("Admin"),
  getAttendanceTrend
);
app.get(
  "/api/v1/analytics/class-ranking",
  requireAuth,
  requireRole("Homeroom_Teacher"),
  getClassRanking
);

describe("Analytics API", () => {
  let teacherToken;
  let homeroomTeacherToken;
  let adminToken;
  let teacher;
  let homeroomTeacher;
  let admin;
  let student1;
  let student2;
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
    await AttendanceRecord.deleteMany({});

    // Create test users
    teacher = await User.create({
      name: "John",
      lastname: "Teacher",
      email: "teacher@test.com",
      password: "password123",
      role: "Teacher",
    });

    homeroomTeacher = await User.create({
      name: "Jane",
      lastname: "Homeroom",
      email: "homeroom@test.com",
      password: "password123",
      role: "Homeroom_Teacher",
    });

    admin = await User.create({
      name: "Admin",
      lastname: "User",
      email: "admin@test.com",
      password: "password123",
      role: "Admin",
    });

    student1 = await User.create({
      name: "Alice",
      lastname: "Student",
      email: "alice@test.com",
      password: "password123",
      role: "Student",
      grade: 10,
    });

    student2 = await User.create({
      name: "Bob",
      lastname: "Student",
      email: "bob@test.com",
      password: "password123",
      role: "Student",
      grade: 10,
    });

    // Create test class
    testClass = await Class.create({
      grade: 10,
      section: "A",
      academicYear: "2024-2025",
      homeroomTeacher: homeroomTeacher._id,
      students: [student1._id, student2._id],
    });

    // Update students with class
    student1.classSection = testClass._id;
    await student1.save();
    student2.classSection = testClass._id;
    await student2.save();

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
    homeroomTeacherToken = generateToken(homeroomTeacher._id);
    adminToken = generateToken(admin._id);
  });

  describe("GET /api/v1/analytics/gpa-by-class", () => {
    beforeEach(async () => {
      // Create exams for student1
      const quiz1 = await Exam.create({
        classSubject: testClassSubject._id,
        type: "Quiz",
        date: new Date("2024-11-01"),
        maxMarks: 50,
        createdBy: teacher._id,
      });

      const midterm1 = await Exam.create({
        classSubject: testClassSubject._id,
        type: "Midterm",
        date: new Date("2024-12-01"),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      const final1 = await Exam.create({
        classSubject: testClassSubject._id,
        type: "Final",
        date: new Date("2024-12-20"),
        maxMarks: 100,
        createdBy: teacher._id,
      });

      // Create results for student1 (high performer)
      await Result.create({
        exam: quiz1._id,
        student: student1._id,
        score: 45, // 90%
      });

      await Result.create({
        exam: midterm1._id,
        student: student1._id,
        score: 90, // 90%
      });

      await Result.create({
        exam: final1._id,
        student: student1._id,
        score: 95, // 95%
      });

      // Create results for student2 (average performer)
      await Result.create({
        exam: quiz1._id,
        student: student2._id,
        score: 35, // 70%
      });

      await Result.create({
        exam: midterm1._id,
        student: student2._id,
        score: 75, // 75%
      });

      await Result.create({
        exam: final1._id,
        student: student2._id,
        score: 80, // 80%
      });
    });

    it("should get average GPA per class as admin", async () => {
      const response = await request(app)
        .get("/api/v1/analytics/gpa-by-class?academicYear=2024-2025")
        .set("Cookie", `token=${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].className).toBe("10A");
      expect(response.body.data[0].studentCount).toBe(2);
      expect(response.body.data[0].averageGpa).toBeGreaterThan(0);
    });

    it("should reject access by non-admin", async () => {
      const response = await request(app)
        .get("/api/v1/analytics/gpa-by-class?academicYear=2024-2025")
        .set("Cookie", `token=${teacherToken}`)
        .expect(403);

      expect(response.body.success).toBe(false);
    });

    it("should require academicYear parameter", async () => {
      const response = await request(app)
        .get("/api/v1/analytics/gpa-by-class")
        .set("Cookie", `token=${adminToken}`)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("academicYear");
    });
  });

  describe("GET /api/v1/analytics/student-subject-trend", () => {
    beforeEach(async () => {
      // Create exams
      const quiz1 = await Exam.create({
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

      // Create results for student1 (high performer - above 50%)
      await Result.create({
        exam: quiz1._id,
        student: student1._id,
        score: 45, // 90%
      });

      await Result.create({
        exam: midterm._id,
        student: student1._id,
        score: 90, // 90%
      });

      await Result.create({
        exam: final._id,
        student: student1._id,
        score: 95, // 95%
      });

      // Create results for student2 (low performer - below 50%)
      await Result.create({
        exam: quiz1._id,
        student: student2._id,
        score: 20, // 40%
      });

      await Result.create({
        exam: midterm._id,
        student: student2._id,
        score: 45, // 45%
      });

      await Result.create({
        exam: final._id,
        student: student2._id,
        score: 48, // 48%
      });
    });

    it("should get student subject trend as teacher", async () => {
      const response = await request(app)
        .get(
          `/api/v1/analytics/student-subject-trend?classSubjectId=${testClassSubject._id}`
        )
        .set("Cookie", `token=${teacherToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.students).toHaveLength(2);
      expect(response.body.data.classSubject.subjectName).toBe("Mathematics");
    });

    it("should flag students with subject average < 50%", async () => {
      const response = await request(app)
        .get(
          `/api/v1/analytics/student-subject-trend?classSubjectId=${testClassSubject._id}`
        )
        .set("Cookie", `token=${teacherToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);

      // Find student2 (low performer)
      const student2Data = response.body.data.students.find(
        (s) => s.studentName === "Bob Student"
      );

      expect(student2Data).toBeDefined();
      expect(student2Data.flagged).toBe(true);
      expect(student2Data.subjectAverage).toBeLessThan(50);

      // Find student1 (high performer)
      const student1Data = response.body.data.students.find(
        (s) => s.studentName === "Alice Student"
      );

      expect(student1Data).toBeDefined();
      expect(student1Data.flagged).toBe(false);
      expect(student1Data.subjectAverage).toBeGreaterThanOrEqual(50);
    });

    it("should reject access by unauthorized teacher", async () => {
      const otherTeacher = await User.create({
        name: "Other",
        lastname: "Teacher",
        email: "other@test.com",
        password: "password123",
        role: "Teacher",
      });

      const otherToken = generateToken(otherTeacher._id);

      const response = await request(app)
        .get(
          `/api/v1/analytics/student-subject-trend?classSubjectId=${testClassSubject._id}`
        )
        .set("Cookie", `token=${otherToken}`)
        .expect(403);

      expect(response.body.success).toBe(false);
    });

    it("should require classSubjectId parameter", async () => {
      const response = await request(app)
        .get("/api/v1/analytics/student-subject-trend")
        .set("Cookie", `token=${teacherToken}`)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("classSubjectId");
    });
  });

  describe("GET /api/v1/analytics/attendance-trend", () => {
    beforeEach(async () => {
      // Day 1: Both present (100% attendance)
      await AttendanceRecord.create({
        class: testClass._id,
        student: student1._id,
        date: new Date("2024-11-01"),
        status: "Present",
        recordedBy: teacher._id,
      });
      await AttendanceRecord.create({
        class: testClass._id,
        student: student2._id,
        date: new Date("2024-11-01"),
        status: "Present",
        recordedBy: teacher._id,
      });

      // Day 2: Student1 present, Student2 absent (50% attendance)
      await AttendanceRecord.create({
        class: testClass._id,
        student: student1._id,
        date: new Date("2024-11-02"),
        status: "Present",
        recordedBy: teacher._id,
      });
      await AttendanceRecord.create({
        class: testClass._id,
        student: student2._id,
        date: new Date("2024-11-02"),
        status: "Absent",
        recordedBy: teacher._id,
      });

      // Day 3: Student1 present, Student2 late (50% attendance - late doesn't count as present)
      await AttendanceRecord.create({
        class: testClass._id,
        student: student1._id,
        date: new Date("2024-11-03"),
        status: "Present",
        recordedBy: teacher._id,
      });
      await AttendanceRecord.create({
        class: testClass._id,
        student: student2._id,
        date: new Date("2024-11-03"),
        status: "Late",
        recordedBy: teacher._id,
      });
    });

    it("should get attendance trend as admin", async () => {
      const response = await request(app)
        .get(
          `/api/v1/analytics/attendance-trend?classId=${testClass._id}&startDate=2024-11-01&endDate=2024-11-03`
        )
        .set("Cookie", `token=${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.dailyTrend).toHaveLength(3);
      expect(response.body.data.class.name).toBe("10A");

      // Check first day (2 present = 100% attendance)
      const firstDay = response.body.data.dailyTrend[0];
      expect(firstDay.date).toBe("2024-11-01");
      expect(firstDay.present).toBe(2);
      expect(firstDay.absent).toBe(0);
      expect(firstDay.attendanceRate).toBe(100);

      // Check second day (1 present, 1 absent = 50% attendance)
      const secondDay = response.body.data.dailyTrend[1];
      expect(secondDay.date).toBe("2024-11-02");
      expect(secondDay.present).toBe(1);
      expect(secondDay.absent).toBe(1);
      expect(secondDay.attendanceRate).toBe(50);
    });

    it("should reject access by non-admin", async () => {
      const response = await request(app)
        .get(
          `/api/v1/analytics/attendance-trend?classId=${testClass._id}&startDate=2024-11-01&endDate=2024-11-03`
        )
        .set("Cookie", `token=${teacherToken}`)
        .expect(403);

      expect(response.body.success).toBe(false);
    });

    it("should require all parameters", async () => {
      const response = await request(app)
        .get(`/api/v1/analytics/attendance-trend?classId=${testClass._id}`)
        .set("Cookie", `token=${adminToken}`)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("startDate");
    });

    it("should validate date format", async () => {
      const response = await request(app)
        .get(
          `/api/v1/analytics/attendance-trend?classId=${testClass._id}&startDate=invalid&endDate=2024-11-03`
        )
        .set("Cookie", `token=${adminToken}`)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("Invalid date format");
    });

    it("should reject startDate after endDate", async () => {
      const response = await request(app)
        .get(
          `/api/v1/analytics/attendance-trend?classId=${testClass._id}&startDate=2024-11-10&endDate=2024-11-01`
        )
        .set("Cookie", `token=${adminToken}`)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("startDate must be before");
    });
  });

  describe("GET /api/v1/analytics/class-ranking", () => {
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

      // Create results for student1 (high performer)
      await Result.create({
        exam: quiz._id,
        student: student1._id,
        score: 45, // 90%
      });

      await Result.create({
        exam: midterm._id,
        student: student1._id,
        score: 90, // 90%
      });

      await Result.create({
        exam: final._id,
        student: student1._id,
        score: 95, // 95%
      });

      // Create results for student2 (lower performer)
      await Result.create({
        exam: quiz._id,
        student: student2._id,
        score: 35, // 70%
      });

      await Result.create({
        exam: midterm._id,
        student: student2._id,
        score: 75, // 75%
      });

      await Result.create({
        exam: final._id,
        student: student2._id,
        score: 80, // 80%
      });
    });

    it("should get class ranking as homeroom teacher", async () => {
      const response = await request(app)
        .get(`/api/v1/analytics/class-ranking?classId=${testClass._id}`)
        .set("Cookie", `token=${homeroomTeacherToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.rankings).toHaveLength(2);
      expect(response.body.data.class.name).toBe("10A");

      // Check that students are sorted by GPA descending
      const rankings = response.body.data.rankings;
      expect(rankings[0].studentName).toBe("Alice Student");
      expect(rankings[0].rank).toBe(1);
      expect(rankings[0].gpa).toBeGreaterThan(rankings[1].gpa);

      expect(rankings[1].studentName).toBe("Bob Student");
      expect(rankings[1].rank).toBe(2);
    });

    it("should reject access by unauthorized homeroom teacher", async () => {
      const otherHomeroom = await User.create({
        name: "Other",
        lastname: "Homeroom",
        email: "other-homeroom@test.com",
        password: "password123",
        role: "Homeroom_Teacher",
      });

      const otherToken = generateToken(otherHomeroom._id);

      const response = await request(app)
        .get(`/api/v1/analytics/class-ranking?classId=${testClass._id}`)
        .set("Cookie", `token=${otherToken}`)
        .expect(403);

      expect(response.body.success).toBe(false);
    });

    it("should reject access by regular teacher", async () => {
      const response = await request(app)
        .get(`/api/v1/analytics/class-ranking?classId=${testClass._id}`)
        .set("Cookie", `token=${teacherToken}`)
        .expect(403);

      expect(response.body.success).toBe(false);
    });

    it("should require classId parameter", async () => {
      const response = await request(app)
        .get("/api/v1/analytics/class-ranking")
        .set("Cookie", `token=${homeroomTeacherToken}`)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("classId");
    });

    it("should handle ties in GPA ranking", async () => {
      // Create a third student with same GPA as student2
      const student3 = await User.create({
        name: "Charlie",
        lastname: "Student",
        email: "charlie@test.com",
        password: "password123",
        role: "Student",
        grade: 10,
        classSection: testClass._id,
      });

      // Add student3 to class
      testClass.students.push(student3._id);
      await testClass.save();

      // Create same results as student2
      const exams = await Exam.find({ classSubject: testClassSubject._id });
      for (const exam of exams) {
        const student2Result = await Result.findOne({
          exam: exam._id,
          student: student2._id,
        });
        if (student2Result) {
          await Result.create({
            exam: exam._id,
            student: student3._id,
            score: student2Result.score,
          });
        }
      }

      const response = await request(app)
        .get(`/api/v1/analytics/class-ranking?classId=${testClass._id}`)
        .set("Cookie", `token=${homeroomTeacherToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.rankings).toHaveLength(3);

      // Check that tied students have the same rank
      const rankings = response.body.data.rankings;
      const student2Rank = rankings.find(
        (r) => r.studentName === "Bob Student"
      ).rank;
      const student3Rank = rankings.find(
        (r) => r.studentName === "Charlie Student"
      ).rank;

      expect(student2Rank).toBe(student3Rank);
    });
  });
});
