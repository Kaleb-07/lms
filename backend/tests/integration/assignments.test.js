/**
 * Assignment API Integration Tests
 * Validates: Requirements 6.1, 6.2, 6.3
 */

import "dotenv/config";
import mongoose from "mongoose";
import request from "supertest";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import Assignment from "../../models/assignment.js";
import ClassSubject from "../../models/classSubject.js";
import User from "../../models/user.js";
import Class from "../../models/class.js";
import Subject from "../../models/subject.js";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole, requireOwnership } from "../../middleware/rbac.js";
import { uploadFile } from "../../middleware/upload.js";
import {
  createAssignment,
  getAssignments,
  getAssignmentById,
  updateAssignment,
  deleteAssignment,
} from "../../controllers/assignments.js";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create Express app for testing
const app = express();
app.use(express.json());
app.use(cookieParser());

// Setup routes manually
app.post(
  "/api/v1/assignments",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  uploadFile.single("file"),
  createAssignment
);
app.get("/api/v1/assignments", requireAuth, getAssignments);
app.get("/api/v1/assignments/:id", requireAuth, getAssignmentById);
app.put(
  "/api/v1/assignments/:id",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  requireOwnership(Assignment, "createdBy"),
  uploadFile.single("file"),
  updateAssignment
);
app.delete(
  "/api/v1/assignments/:id",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  requireOwnership(Assignment, "createdBy"),
  deleteAssignment
);

describe("Assignment API Integration Tests", () => {
  let teacher;
  let otherTeacher;
  let student;
  let testClass;
  let testSubject;
  let testClassSubject;
  let teacherToken;
  let otherTeacherToken;
  let studentToken;
  let testFilePath;

  beforeAll(async () => {
    // Connect to test database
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
    // Clean up test data
    await Assignment.deleteMany({});
    await ClassSubject.deleteMany({});
    await Subject.deleteMany({});
    await Class.deleteMany({});
    await User.deleteMany({});

    // Create test file
    const uploadsDir = path.join(__dirname, "../../uploads");
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    testFilePath = path.join(uploadsDir, "test-assignment.pdf");
    fs.writeFileSync(testFilePath, "Test assignment content");

    // Create test users
    teacher = await User.create({
      name: "Assignment",
      lastname: "Teacher",
      email: "assignment.teacher@test.com",
      password: "password123",
      role: "Teacher",
      isActive: true,
    });

    otherTeacher = await User.create({
      name: "Other",
      lastname: "Teacher",
      email: "other.teacher@test.com",
      password: "password123",
      role: "Teacher",
      isActive: true,
    });

    student = await User.create({
      name: "Test",
      lastname: "Student",
      email: "assignment.student@test.com",
      password: "password123",
      role: "Student",
      grade: 10,
      isActive: true,
    });

    // Create test class and subject
    testClass = await Class.create({
      grade: 10,
      section: "A",
      academicYear: "2024-2025",
    });

    testSubject = await Subject.create({
      name: "Mathematics",
      grades: [10],
    });

    testClassSubject = await ClassSubject.create({
      class: testClass._id,
      subject: testSubject._id,
      teacher: teacher._id,
    });

    // Generate JWT tokens
    teacherToken = jwt.sign({ _id: teacher._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });
    otherTeacherToken = jwt.sign(
      { _id: otherTeacher._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );
    studentToken = jwt.sign({ _id: student._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });
  });

  describe("POST /api/v1/assignments - Create Assignment", () => {
    it("should create an assignment with all required fields", async () => {
      const assignmentData = {
        classSubjectId: testClassSubject._id.toString(),
        title: "Homework 1",
        description: "Complete exercises 1-10",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      };

      const response = await request(app)
        .post("/api/v1/assignments")
        .set("Cookie", [`token=${teacherToken}`])
        .send(assignmentData);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe("Homework 1");
      expect(response.body.data.description).toBe("Complete exercises 1-10");
      expect(response.body.data.createdBy._id).toBe(teacher._id.toString());
    });

    it("should create an assignment with optional file attachment", async () => {
      const deadline = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000
      ).toISOString();

      const response = await request(app)
        .post("/api/v1/assignments")
        .set("Cookie", [`token=${teacherToken}`])
        .field("classSubjectId", testClassSubject._id.toString())
        .field("title", "Homework 2")
        .field("description", "Read the attached document")
        .field("deadline", deadline)
        .attach("file", testFilePath);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe("Homework 2");
      expect(response.body.data.attachmentPath).toBeDefined();
    });

    it("should fail when teacher is not assigned to the ClassSubject", async () => {
      const assignmentData = {
        classSubjectId: testClassSubject._id.toString(),
        title: "Unauthorized Assignment",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      };

      const response = await request(app)
        .post("/api/v1/assignments")
        .set("Cookie", [`token=${otherTeacherToken}`])
        .send(assignmentData);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it("should fail when student tries to create assignment", async () => {
      const assignmentData = {
        classSubjectId: testClassSubject._id.toString(),
        title: "Student Assignment",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      };

      const response = await request(app)
        .post("/api/v1/assignments")
        .set("Cookie", [`token=${studentToken}`])
        .send(assignmentData);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it("should fail when required fields are missing", async () => {
      const assignmentData = {
        title: "Incomplete Assignment",
      };

      const response = await request(app)
        .post("/api/v1/assignments")
        .set("Cookie", [`token=${teacherToken}`])
        .send(assignmentData);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it("should fail when ClassSubject does not exist", async () => {
      const assignmentData = {
        classSubjectId: new mongoose.Types.ObjectId().toString(),
        title: "Invalid Assignment",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      };

      const response = await request(app)
        .post("/api/v1/assignments")
        .set("Cookie", [`token=${teacherToken}`])
        .send(assignmentData);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });

  describe("GET /api/v1/assignments - Get Assignments", () => {
    it("should get all assignments sorted by deadline ascending", async () => {
      // Create assignments with different deadlines
      const now = Date.now();
      const assignment1 = await Assignment.create({
        classSubject: testClassSubject._id,
        title: "Assignment 1",
        deadline: new Date(now + 3 * 24 * 60 * 60 * 1000), // 3 days
        createdBy: teacher._id,
      });

      const assignment2 = await Assignment.create({
        classSubject: testClassSubject._id,
        title: "Assignment 2",
        deadline: new Date(now + 1 * 24 * 60 * 60 * 1000), // 1 day
        createdBy: teacher._id,
      });

      const assignment3 = await Assignment.create({
        classSubject: testClassSubject._id,
        title: "Assignment 3",
        deadline: new Date(now + 7 * 24 * 60 * 60 * 1000), // 7 days
        createdBy: teacher._id,
      });

      const response = await request(app)
        .get("/api/v1/assignments")
        .set("Cookie", [`token=${teacherToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.count).toBe(3);
      expect(response.body.data).toHaveLength(3);

      // Verify ascending order by deadline (earliest first)
      const deadlines = response.body.data.map((a) =>
        new Date(a.deadline).getTime()
      );
      for (let i = 0; i < deadlines.length - 1; i++) {
        expect(deadlines[i]).toBeLessThanOrEqual(deadlines[i + 1]);
      }

      // Verify the order is: Assignment 2, Assignment 1, Assignment 3
      expect(response.body.data[0].title).toBe("Assignment 2");
      expect(response.body.data[1].title).toBe("Assignment 1");
      expect(response.body.data[2].title).toBe("Assignment 3");
    });

    it("should filter assignments by classSubjectId", async () => {
      // Create assignments for testClassSubject
      await Assignment.create([
        {
          classSubject: testClassSubject._id,
          title: "Assignment 1",
          deadline: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
          createdBy: teacher._id,
        },
        {
          classSubject: testClassSubject._id,
          title: "Assignment 2",
          deadline: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
          createdBy: teacher._id,
        },
      ]);

      // Create another ClassSubject and assignment
      const anotherSubject = await Subject.create({
        name: "Physics",
        grades: [10],
      });

      const otherClassSubject = await ClassSubject.create({
        class: testClass._id,
        subject: anotherSubject._id,
        teacher: otherTeacher._id,
      });

      await Assignment.create({
        classSubject: otherClassSubject._id,
        title: "Other Assignment",
        deadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        createdBy: otherTeacher._id,
      });

      const response = await request(app)
        .get(`/api/v1/assignments?classSubjectId=${testClassSubject._id}`)
        .set("Cookie", [`token=${teacherToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.count).toBe(2);
      expect(
        response.body.data.every(
          (a) => a.classSubject._id === testClassSubject._id.toString()
        )
      ).toBe(true);
    });

    it("should allow students to view assignments", async () => {
      const response = await request(app)
        .get("/api/v1/assignments")
        .set("Cookie", [`token=${studentToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe("GET /api/v1/assignments/:id - Get Assignment By ID", () => {
    it("should get a single assignment by ID", async () => {
      const assignment = await Assignment.create({
        classSubject: testClassSubject._id,
        title: "Test Assignment",
        description: "Test description",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: teacher._id,
      });

      const response = await request(app)
        .get(`/api/v1/assignments/${assignment._id}`)
        .set("Cookie", [`token=${teacherToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe("Test Assignment");
      expect(response.body.data.description).toBe("Test description");
    });

    it("should return 404 for non-existent assignment", async () => {
      const fakeId = new mongoose.Types.ObjectId();

      const response = await request(app)
        .get(`/api/v1/assignments/${fakeId}`)
        .set("Cookie", [`token=${teacherToken}`]);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });

  describe("PUT /api/v1/assignments/:id - Update Assignment", () => {
    let assignment;

    it("should update assignment title", async () => {
      assignment = await Assignment.create({
        classSubject: testClassSubject._id,
        title: "Original Title",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: teacher._id,
      });

      const response = await request(app)
        .put(`/api/v1/assignments/${assignment._id}`)
        .set("Cookie", [`token=${teacherToken}`])
        .send({ title: "Updated Title" });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe("Updated Title");
    });

    it("should update assignment description", async () => {
      assignment = await Assignment.create({
        classSubject: testClassSubject._id,
        title: "Test Assignment",
        description: "Original description",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: teacher._id,
      });

      const response = await request(app)
        .put(`/api/v1/assignments/${assignment._id}`)
        .set("Cookie", [`token=${teacherToken}`])
        .send({ description: "Updated description" });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.description).toBe("Updated description");
    });

    it("should update assignment deadline", async () => {
      assignment = await Assignment.create({
        classSubject: testClassSubject._id,
        title: "Test Assignment",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: teacher._id,
      });

      const newDeadline = new Date(
        Date.now() + 14 * 24 * 60 * 60 * 1000
      ).toISOString();

      const response = await request(app)
        .put(`/api/v1/assignments/${assignment._id}`)
        .set("Cookie", [`token=${teacherToken}`])
        .send({ deadline: newDeadline });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(new Date(response.body.data.deadline).toISOString()).toBe(
        newDeadline
      );
    });

    it("should fail when non-owner tries to update", async () => {
      assignment = await Assignment.create({
        classSubject: testClassSubject._id,
        title: "Original Title",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: teacher._id,
      });

      const response = await request(app)
        .put(`/api/v1/assignments/${assignment._id}`)
        .set("Cookie", [`token=${otherTeacherToken}`])
        .send({ title: "Unauthorized Update" });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it("should fail when student tries to update", async () => {
      assignment = await Assignment.create({
        classSubject: testClassSubject._id,
        title: "Original Title",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: teacher._id,
      });

      const response = await request(app)
        .put(`/api/v1/assignments/${assignment._id}`)
        .set("Cookie", [`token=${studentToken}`])
        .send({ title: "Student Update" });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });
  });

  describe("DELETE /api/v1/assignments/:id - Delete Assignment", () => {
    let assignment;

    it("should delete assignment when owner", async () => {
      assignment = await Assignment.create({
        classSubject: testClassSubject._id,
        title: "To Delete",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: teacher._id,
      });

      const response = await request(app)
        .delete(`/api/v1/assignments/${assignment._id}`)
        .set("Cookie", [`token=${teacherToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      // Verify assignment is deleted
      const deletedAssignment = await Assignment.findById(assignment._id);
      expect(deletedAssignment).toBeNull();
    });

    it("should fail when non-owner tries to delete", async () => {
      assignment = await Assignment.create({
        classSubject: testClassSubject._id,
        title: "To Delete",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: teacher._id,
      });

      const response = await request(app)
        .delete(`/api/v1/assignments/${assignment._id}`)
        .set("Cookie", [`token=${otherTeacherToken}`]);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);

      // Verify assignment still exists
      const existingAssignment = await Assignment.findById(assignment._id);
      expect(existingAssignment).not.toBeNull();
    });

    it("should fail when student tries to delete", async () => {
      assignment = await Assignment.create({
        classSubject: testClassSubject._id,
        title: "To Delete",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: teacher._id,
      });

      const response = await request(app)
        .delete(`/api/v1/assignments/${assignment._id}`)
        .set("Cookie", [`token=${studentToken}`]);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });
  });
});
