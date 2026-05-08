/**
 * Integration tests for Announcement API
 * Validates: Requirements 10.1, 10.2, 10.3, 10.4
 */

import "dotenv/config";
import mongoose from "mongoose";
import request from "supertest";
import express from "express";
import cookieParser from "cookie-parser";
import announcementRoutes from "../../routes/announcements.js";
import authRoutes from "../../routes/auth.js";
import User from "../../models/user.js";
import Class from "../../models/class.js";
import Announcement from "../../models/announcement.js";
import { hashPassword } from "../../utils/auth.js";

// Create test app
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/v1", announcementRoutes);
app.use("/api/v1", authRoutes);

describe("Announcement API Integration Tests", () => {
  let adminUser, teacherUser, homeroomTeacherUser, studentUser;
  let adminToken, teacherToken, homeroomTeacherToken, studentToken;
  let testClass;

  beforeAll(async () => {
    // Connect to test database
    await mongoose.connect(
      process.env.DATABASE_TEST || "mongodb://localhost:27017/lms-test",
      {
        useNewUrlParser: true,
        useUnifiedTopology: true,
      }
    );

    // Create test users
    const hashedPassword = await hashPassword("password123");

    adminUser = await User.create({
      name: "Admin",
      lastname: "User",
      email: `admin-${Date.now()}@test.com`,
      password: hashedPassword,
      role: "Admin",
    });

    teacherUser = await User.create({
      name: "Teacher",
      lastname: "User",
      email: `teacher-${Date.now()}@test.com`,
      password: hashedPassword,
      role: "Teacher",
    });

    homeroomTeacherUser = await User.create({
      name: "Homeroom",
      lastname: "Teacher",
      email: `homeroom-${Date.now()}@test.com`,
      password: hashedPassword,
      role: "Homeroom_Teacher",
    });

    studentUser = await User.create({
      name: "Student",
      lastname: "User",
      email: `student-${Date.now()}@test.com`,
      password: hashedPassword,
      role: "Student",
      grade: 10,
    });

    // Create test class
    testClass = await Class.create({
      grade: 10,
      section: "A",
      academicYear: "2024-2025",
      homeroomTeacher: homeroomTeacherUser._id,
      students: [studentUser._id],
    });

    // Update student with class section
    studentUser.classSection = testClass._id;
    await studentUser.save();

    // Login users to get tokens
    const adminLogin = await request(app)
      .post("/api/v1/login")
      .send({ email: adminUser.email, password: "password123" });
    adminToken = adminLogin.headers["set-cookie"];

    const teacherLogin = await request(app)
      .post("/api/v1/login")
      .send({ email: teacherUser.email, password: "password123" });
    teacherToken = teacherLogin.headers["set-cookie"];

    const homeroomLogin = await request(app)
      .post("/api/v1/login")
      .send({ email: homeroomTeacherUser.email, password: "password123" });
    homeroomTeacherToken = homeroomLogin.headers["set-cookie"];

    const studentLogin = await request(app)
      .post("/api/v1/login")
      .send({ email: studentUser.email, password: "password123" });
    studentToken = studentLogin.headers["set-cookie"];
  });

  afterAll(async () => {
    // Clean up
    await User.deleteMany({ email: /test\.com$/ });
    await Class.deleteMany({ academicYear: "2024-2025" });
    await Announcement.deleteMany({});
    await mongoose.connection.close();
  });

  describe("POST /api/v1/announcements", () => {
    it("should allow Admin to create announcement with targetType 'all'", async () => {
      const response = await request(app)
        .post("/api/v1/announcements")
        .set("Cookie", adminToken)
        .send({
          title: "School Holiday",
          body: "School will be closed next Monday",
          targetType: "all",
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe("School Holiday");
      expect(response.body.data.targetType).toBe("all");
      expect(response.body.notificationsSent).toBeGreaterThanOrEqual(0);
    });

    it("should allow Admin to create announcement with targetType 'grade'", async () => {
      const response = await request(app)
        .post("/api/v1/announcements")
        .set("Cookie", adminToken)
        .send({
          title: "Grade 10 Assembly",
          body: "All grade 10 students report to auditorium",
          targetType: "grade",
          targetGrade: 10,
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.targetType).toBe("grade");
      expect(response.body.data.targetGrade).toBe(10);
    });

    it("should allow Admin to create announcement with targetType 'class'", async () => {
      const response = await request(app)
        .post("/api/v1/announcements")
        .set("Cookie", adminToken)
        .send({
          title: "Class Trip",
          body: "Field trip next Friday",
          targetType: "class",
          targetClass: testClass._id.toString(),
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.targetType).toBe("class");
    });

    it("should allow Admin to create announcement with targetType 'role'", async () => {
      const response = await request(app)
        .post("/api/v1/announcements")
        .set("Cookie", adminToken)
        .send({
          title: "Teacher Meeting",
          body: "All teachers meeting at 3 PM",
          targetType: "role",
          targetRole: "Teacher",
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.targetType).toBe("role");
      expect(response.body.data.targetRole).toBe("Teacher");
    });

    it("should allow Homeroom Teacher to create announcement for their class", async () => {
      const response = await request(app)
        .post("/api/v1/announcements")
        .set("Cookie", homeroomTeacherToken)
        .send({
          title: "Homeroom Announcement",
          body: "Class meeting tomorrow",
          targetType: "class",
          targetClass: testClass._id.toString(),
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
    });

    it("should allow Teacher to create announcement for a class", async () => {
      const response = await request(app)
        .post("/api/v1/announcements")
        .set("Cookie", teacherToken)
        .send({
          title: "Teacher Announcement",
          body: "Quiz next week",
          targetType: "class",
          targetClass: testClass._id.toString(),
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
    });

    it("should reject Teacher trying to create announcement with targetType 'all'", async () => {
      const response = await request(app)
        .post("/api/v1/announcements")
        .set("Cookie", teacherToken)
        .send({
          title: "Test",
          body: "Test body",
          targetType: "all",
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it("should reject Homeroom Teacher trying to create announcement for another class", async () => {
      // Create another class with a valid stream for grade 11
      const anotherClass = await Class.create({
        grade: 11,
        section: "B",
        stream: "Science",
        academicYear: "2024-2025",
      });

      const response = await request(app)
        .post("/api/v1/announcements")
        .set("Cookie", homeroomTeacherToken)
        .send({
          title: "Test",
          body: "Test body",
          targetType: "class",
          targetClass: anotherClass._id.toString(),
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);

      // Clean up
      await Class.findByIdAndDelete(anotherClass._id);
    });

    it("should reject Student trying to create announcement", async () => {
      const response = await request(app)
        .post("/api/v1/announcements")
        .set("Cookie", studentToken)
        .send({
          title: "Test",
          body: "Test body",
          targetType: "all",
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it("should reject announcement without required fields", async () => {
      const response = await request(app)
        .post("/api/v1/announcements")
        .set("Cookie", adminToken)
        .send({
          title: "Test",
          // body is missing
          targetType: "all",
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it("should reject announcement with targetType 'grade' but missing targetGrade", async () => {
      const response = await request(app)
        .post("/api/v1/announcements")
        .set("Cookie", adminToken)
        .send({
          title: "Test",
          body: "Test body",
          targetType: "grade",
          // targetGrade is missing
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it("should reject announcement with targetType 'class' but missing targetClass", async () => {
      const response = await request(app)
        .post("/api/v1/announcements")
        .set("Cookie", adminToken)
        .send({
          title: "Test",
          body: "Test body",
          targetType: "class",
          // targetClass is missing
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it("should reject announcement with targetType 'role' but missing targetRole", async () => {
      const response = await request(app)
        .post("/api/v1/announcements")
        .set("Cookie", adminToken)
        .send({
          title: "Test",
          body: "Test body",
          targetType: "role",
          // targetRole is missing
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it("should reject unauthenticated request", async () => {
      const response = await request(app)
        .post("/api/v1/announcements")
        .send({
          title: "Test",
          body: "Test body",
          targetType: "all",
        });

      expect(response.status).toBe(401);
    });
  });

  describe("GET /api/v1/announcements", () => {
    beforeAll(async () => {
      // Clean up all announcements from previous tests
      await Announcement.deleteMany({});

      // Create test announcements
      await Announcement.create({
        title: "All Users Announcement",
        body: "This is for everyone",
        createdBy: adminUser._id,
        targetType: "all",
      });

      await Announcement.create({
        title: "Grade 10 Announcement",
        body: "This is for grade 10",
        createdBy: adminUser._id,
        targetType: "grade",
        targetGrade: 10,
      });

      await Announcement.create({
        title: "Class 10A Announcement",
        body: "This is for class 10A",
        createdBy: adminUser._id,
        targetType: "class",
        targetClass: testClass._id,
      });

      await Announcement.create({
        title: "Teacher Announcement",
        body: "This is for teachers",
        createdBy: adminUser._id,
        targetType: "role",
        targetRole: "Teacher",
      });

      await Announcement.create({
        title: "Student Announcement",
        body: "This is for students",
        createdBy: adminUser._id,
        targetType: "role",
        targetRole: "Student",
      });
    });

    it("should return announcements targeted at Student", async () => {
      const response = await request(app)
        .get("/api/v1/announcements")
        .set("Cookie", studentToken);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);

      // Student should see: all, grade 10, class 10A, role Student
      const titles = response.body.data.map((a) => a.title);
      expect(titles).toContain("All Users Announcement");
      expect(titles).toContain("Grade 10 Announcement");
      expect(titles).toContain("Class 10A Announcement");
      expect(titles).toContain("Student Announcement");
      expect(titles).not.toContain("Teacher Announcement");
    });

    it("should return announcements targeted at Teacher", async () => {
      const response = await request(app)
        .get("/api/v1/announcements")
        .set("Cookie", teacherToken);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      // Teacher should see: all, role Teacher
      const titles = response.body.data.map((a) => a.title);
      expect(titles).toContain("All Users Announcement");
      expect(titles).toContain("Teacher Announcement");
      expect(titles).not.toContain("Student Announcement");
      expect(titles).not.toContain("Grade 10 Announcement");
    });

    it("should return announcements targeted at Homeroom Teacher", async () => {
      const response = await request(app)
        .get("/api/v1/announcements")
        .set("Cookie", homeroomTeacherToken);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      // Homeroom Teacher should see: all, role Homeroom_Teacher, class 10A
      const titles = response.body.data.map((a) => a.title);
      expect(titles).toContain("All Users Announcement");
      expect(titles).toContain("Class 10A Announcement");
    });

    it("should return announcements targeted at Admin", async () => {
      const response = await request(app)
        .get("/api/v1/announcements")
        .set("Cookie", adminToken);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      // Admin should see: all, role Admin
      const titles = response.body.data.map((a) => a.title);
      expect(titles).toContain("All Users Announcement");
    });

    it("should return announcements sorted by most recent first", async () => {
      const response = await request(app)
        .get("/api/v1/announcements")
        .set("Cookie", adminToken);

      expect(response.status).toBe(200);
      expect(response.body.data).toBeInstanceOf(Array);

      // Check that announcements are sorted by createdAt descending
      const dates = response.body.data.map((a) => new Date(a.createdAt));
      for (let i = 1; i < dates.length; i++) {
        expect(dates[i - 1].getTime()).toBeGreaterThanOrEqual(
          dates[i].getTime()
        );
      }
    });

    it("should reject unauthenticated request", async () => {
      const response = await request(app).get("/api/v1/announcements");

      expect(response.status).toBe(401);
    });
  });
});
