/**
 * Message Management Integration Tests
 * Tests the messaging API endpoints
 * Validates: Requirements 10.5, 10.6, 10.8
 */

import "dotenv/config";
import mongoose from "mongoose";
import request from "supertest";
import express from "express";
import cookieParser from "cookie-parser";
import Message from "../../models/message.js";
import User from "../../models/user.js";
import Class from "../../models/class.js";
import Subject from "../../models/subject.js";
import ClassSubject from "../../models/classSubject.js";
import messageRoutes from "../../routes/messages.js";
import authRoutes from "../../routes/auth.js";
import { hashPassword } from "../../utils/auth.js";

// Create test app
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use("/api/v1", messageRoutes);
app.use("/api/v1", authRoutes);

describe("Message Management API", () => {
  let studentUser, teacherUser, otherTeacherUser, adminUser;
  let studentToken, teacherToken, otherTeacherToken, adminToken;
  let testClass, testSubject, classSubject;

  beforeAll(async () => {
    // Connect to test database
    await mongoose.connect(
      process.env.DATABASE_TEST || "mongodb://localhost:27017/lms-test",
      {
        useNewUrlParser: true,
        useUnifiedTopology: true,
      }
    );

    // Create test class
    testClass = await Class.create({
      grade: 10,
      section: "A",
      academicYear: "2024-2025",
    });

    // Create test subject
    testSubject = await Subject.create({
      name: "Mathematics",
      grades: [10],
    });

    // Create users with hashed passwords
    const hashedPassword = await hashPassword("password123");

    studentUser = await User.create({
      name: "Student",
      lastname: "One",
      email: `student-msg-${Date.now()}@test.com`,
      password: hashedPassword,
      role: "Student",
      grade: 10,
      classSection: testClass._id,
    });

    teacherUser = await User.create({
      name: "Teacher",
      lastname: "One",
      email: `teacher-msg-${Date.now()}@test.com`,
      password: hashedPassword,
      role: "Teacher",
      assignedSubjects: [testSubject._id],
    });

    otherTeacherUser = await User.create({
      name: "Teacher",
      lastname: "Two",
      email: `teacher2-msg-${Date.now()}@test.com`,
      password: hashedPassword,
      role: "Teacher",
    });

    adminUser = await User.create({
      name: "Admin",
      lastname: "User",
      email: `admin-msg-${Date.now()}@test.com`,
      password: hashedPassword,
      role: "Admin",
    });

    // Assign teacher to class-subject
    classSubject = await ClassSubject.create({
      class: testClass._id,
      subject: testSubject._id,
      teacher: teacherUser._id,
    });

    // Enroll student in class
    testClass.students.push(studentUser._id);
    await testClass.save();

    // Login users to get tokens
    const studentLogin = await request(app)
      .post("/api/v1/login")
      .send({ email: studentUser.email, password: "password123" });
    studentToken = studentLogin.headers["set-cookie"];

    const teacherLogin = await request(app)
      .post("/api/v1/login")
      .send({ email: teacherUser.email, password: "password123" });
    teacherToken = teacherLogin.headers["set-cookie"];

    const otherTeacherLogin = await request(app)
      .post("/api/v1/login")
      .send({ email: otherTeacherUser.email, password: "password123" });
    otherTeacherToken = otherTeacherLogin.headers["set-cookie"];

    const adminLogin = await request(app)
      .post("/api/v1/login")
      .send({ email: adminUser.email, password: "password123" });
    adminToken = adminLogin.headers["set-cookie"];
  });

  afterAll(async () => {
    await Message.deleteMany({});
    await ClassSubject.deleteMany({});
    await Subject.deleteMany({});
    await Class.deleteMany({});
    await User.deleteMany({});
    await mongoose.connection.close();
  });

  beforeEach(async () => {
    // Clean up messages before each test
    await Message.deleteMany({});
  });

  describe("POST /api/v1/messages - sendMessage", () => {
    it("should allow a student to send a message to their teacher", async () => {
      const response = await request(app)
        .post("/api/v1/messages")
        .set("Cookie", studentToken)
        .send({
          recipient: teacherUser._id,
          body: "Hello teacher, I have a question.",
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.body).toBe("Hello teacher, I have a question.");
      expect(String(response.body.data.sender._id)).toBe(
        String(studentUser._id)
      );
      expect(String(response.body.data.recipient._id)).toBe(
        String(teacherUser._id)
      );
    });

    it("should reject a student messaging a teacher not in their class (403)", async () => {
      const response = await request(app)
        .post("/api/v1/messages")
        .set("Cookie", studentToken)
        .send({
          recipient: otherTeacherUser._id,
          body: "Hello other teacher.",
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("teach your class");
    });

    it("should allow a teacher to send a message to their student", async () => {
      const response = await request(app)
        .post("/api/v1/messages")
        .set("Cookie", teacherToken)
        .send({
          recipient: studentUser._id,
          body: "Hello student, here is the answer.",
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.body).toBe("Hello student, here is the answer.");
    });

    it("should reject a teacher messaging a student not in their class (403)", async () => {
      // Create another student not in teacher's class
      const hashedPassword = await hashPassword("password123");
      const otherStudent = await User.create({
        name: "Other",
        lastname: "Student",
        email: `otherstudent-${Date.now()}@test.com`,
        password: hashedPassword,
        role: "Student",
        grade: 11,
      });

      const response = await request(app)
        .post("/api/v1/messages")
        .set("Cookie", teacherToken)
        .send({
          recipient: otherStudent._id,
          body: "Hello other student.",
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("students in your classes");
    });

    it("should allow admin to send a message to anyone", async () => {
      const response = await request(app)
        .post("/api/v1/messages")
        .set("Cookie", adminToken)
        .send({
          recipient: studentUser._id,
          body: "Admin message to student.",
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
    });

    it("should reject message without recipient (400)", async () => {
      const response = await request(app)
        .post("/api/v1/messages")
        .set("Cookie", studentToken)
        .send({
          body: "Message without recipient.",
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("required");
    });

    it("should reject message without body (400)", async () => {
      const response = await request(app)
        .post("/api/v1/messages")
        .set("Cookie", studentToken)
        .send({
          recipient: teacherUser._id,
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("required");
    });

    it("should reject message to non-existent recipient (404)", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const response = await request(app)
        .post("/api/v1/messages")
        .set("Cookie", studentToken)
        .send({
          recipient: fakeId,
          body: "Message to nobody.",
        });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });

    it("should reject student messaging another student (403)", async () => {
      const hashedPassword = await hashPassword("password123");
      const otherStudent = await User.create({
        name: "Other",
        lastname: "Student",
        email: `student2-${Date.now()}@test.com`,
        password: hashedPassword,
        role: "Student",
        grade: 10,
        classSection: testClass._id,
      });

      const response = await request(app)
        .post("/api/v1/messages")
        .set("Cookie", studentToken)
        .send({
          recipient: otherStudent._id,
          body: "Hello fellow student.",
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("only message teachers");
    });
  });

  describe("POST /api/v1/messages/:messageId/reply - replyMessage", () => {
    it("should allow replying to a message", async () => {
      // Student sends initial message
      const initialMessage = await Message.create({
        sender: studentUser._id,
        recipient: teacherUser._id,
        body: "Initial question",
      });

      // Teacher replies
      const response = await request(app)
        .post(`/api/v1/messages/${initialMessage._id}/reply`)
        .set("Cookie", teacherToken)
        .send({
          body: "Here is my answer.",
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.body).toBe("Here is my answer.");
      expect(String(response.body.data.parentMessage)).toBe(
        String(initialMessage._id)
      );
      expect(String(response.body.data.sender._id)).toBe(
        String(teacherUser._id)
      );
      expect(String(response.body.data.recipient._id)).toBe(
        String(studentUser._id)
      );
    });

    it("should reject reply without body (400)", async () => {
      const initialMessage = await Message.create({
        sender: studentUser._id,
        recipient: teacherUser._id,
        body: "Initial question",
      });

      const response = await request(app)
        .post(`/api/v1/messages/${initialMessage._id}/reply`)
        .set("Cookie", teacherToken)
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("required");
    });

    it("should reject reply to non-existent message (404)", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const response = await request(app)
        .post(`/api/v1/messages/${fakeId}/reply`)
        .set("Cookie", teacherToken)
        .send({
          body: "Reply to nothing.",
        });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });

    it("should reject reply from user not part of conversation (403)", async () => {
      const initialMessage = await Message.create({
        sender: studentUser._id,
        recipient: teacherUser._id,
        body: "Initial question",
      });

      const response = await request(app)
        .post(`/api/v1/messages/${initialMessage._id}/reply`)
        .set("Cookie", otherTeacherToken)
        .send({
          body: "I'm not part of this conversation.",
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("not part of this conversation");
    });
  });

  describe("GET /api/v1/messages/:messageId/thread - getThread", () => {
    it("should return a message thread with all replies", async () => {
      // Create initial message
      const initialMessage = await Message.create({
        sender: studentUser._id,
        recipient: teacherUser._id,
        body: "Initial question",
      });

      // Create replies
      const reply1 = await Message.create({
        sender: teacherUser._id,
        recipient: studentUser._id,
        body: "First reply",
        parentMessage: initialMessage._id,
      });

      const reply2 = await Message.create({
        sender: studentUser._id,
        recipient: teacherUser._id,
        body: "Follow-up question",
        parentMessage: initialMessage._id,
      });

      // Get thread
      const response = await request(app)
        .get(`/api/v1/messages/${initialMessage._id}/thread`)
        .set("Cookie", studentToken);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.count).toBe(3);
      expect(response.body.data).toHaveLength(3);
      expect(response.body.data[0].body).toBe("Initial question");
      expect(response.body.data[1].body).toBe("First reply");
      expect(response.body.data[2].body).toBe("Follow-up question");
    });

    it("should return thread when querying a reply message", async () => {
      // Create initial message
      const initialMessage = await Message.create({
        sender: studentUser._id,
        recipient: teacherUser._id,
        body: "Initial question",
      });

      // Create reply
      const reply = await Message.create({
        sender: teacherUser._id,
        recipient: studentUser._id,
        body: "Reply",
        parentMessage: initialMessage._id,
      });

      // Get thread using reply ID
      const response = await request(app)
        .get(`/api/v1/messages/${reply._id}/thread`)
        .set("Cookie", studentToken);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.count).toBe(2);
      expect(response.body.data[0].body).toBe("Initial question");
      expect(response.body.data[1].body).toBe("Reply");
    });

    it("should reject thread access from user not part of conversation (403)", async () => {
      const initialMessage = await Message.create({
        sender: studentUser._id,
        recipient: teacherUser._id,
        body: "Private conversation",
      });

      const response = await request(app)
        .get(`/api/v1/messages/${initialMessage._id}/thread`)
        .set("Cookie", otherTeacherToken);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("not part of this conversation");
    });

    it("should reject thread access for non-existent message (404)", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const response = await request(app)
        .get(`/api/v1/messages/${fakeId}/thread`)
        .set("Cookie", studentToken);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });
});
