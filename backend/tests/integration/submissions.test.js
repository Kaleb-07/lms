/**
 * Integration Tests for Submission Endpoints
 * Validates: Requirements 6.4, 6.5
 */

import "dotenv/config";
import { describe, it, expect, beforeAll, afterAll, beforeEach } from "@jest/globals";
import request from "supertest";
import mongoose from "mongoose";
import express from "express";
import cookieParser from "cookie-parser";
import Submission from "../../models/submission.js";
import Assignment from "../../models/assignment.js";
import User from "../../models/user.js";
import ClassSubject from "../../models/classSubject.js";
import Class from "../../models/class.js";
import Subject from "../../models/subject.js";
import jwt from "jsonwebtoken";
import path from "path";
import { fileURLToPath } from "url";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { uploadFile } from "../../middleware/upload.js";
import { submitAssignment, gradeSubmission } from "../../controllers/assignments.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create Express app for testing
const app = express();
app.use(express.json());
app.use(cookieParser());

// Setup routes manually
app.post(
  "/api/v1/assignments/:id/submit",
  requireAuth,
  requireRole("Student"),
  uploadFile.array("files", 5),
  submitAssignment
);

app.post(
  "/api/v1/assignments/:id/submissions/:submissionId/grade",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  gradeSubmission
);

describe("Submission Endpoints Integration Tests", () => {
  let testStudent;
  let testTeacher;
  let testClass;
  let testSubject;
  let testClassSubject;
  let testAssignment;
  let testAssignmentPastDeadline;
  let studentToken;
  let teacherToken;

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
    // Clean up existing test data
    await Submission.deleteMany({});
    await Assignment.deleteMany({});
    await ClassSubject.deleteMany({});
    await Class.deleteMany({});
    await Subject.deleteMany({});
    await User.deleteMany({});

    // Create test student
    testStudent = await User.create({
      name: "Test",
      lastname: "Student",
      email: "student@test.com",
      password: "password123",
      role: "Student",
      grade: 10,
    });

    // Create test teacher
    testTeacher = await User.create({
      name: "Test",
      lastname: "Teacher",
      email: "teacher@test.com",
      password: "password123",
      role: "Teacher",
    });

    // Create test class
    testClass = await Class.create({
      grade: 10,
      section: "A",
      academicYear: "2024-2025",
      students: [testStudent._id],
    });

    // Create test subject
    testSubject = await Subject.create({
      name: "Mathematics",
      grades: [10],
    });

    // Create test class-subject
    testClassSubject = await ClassSubject.create({
      class: testClass._id,
      subject: testSubject._id,
      teacher: testTeacher._id,
    });

    // Create test assignment with future deadline
    testAssignment = await Assignment.create({
      classSubject: testClassSubject._id,
      title: "Test Assignment",
      description: "Test description",
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      createdBy: testTeacher._id,
    });

    // Create test assignment with past deadline
    testAssignmentPastDeadline = await Assignment.create({
      classSubject: testClassSubject._id,
      title: "Past Deadline Assignment",
      description: "This assignment has passed its deadline",
      deadline: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
      createdBy: testTeacher._id,
    });

    // Generate JWT tokens
    studentToken = jwt.sign(
      { _id: testStudent._id },
      process.env.JWT_SECRET || "test-secret",
      { expiresIn: "7d" }
    );

    teacherToken = jwt.sign(
      { _id: testTeacher._id },
      process.env.JWT_SECRET || "test-secret",
      { expiresIn: "7d" }
    );
  });

  describe("POST /api/v1/assignments/:id/submit", () => {
    it("should allow student to submit assignment before deadline", async () => {
      const response = await request(app)
        .post(`/api/v1/assignments/${testAssignment._id}/submit`)
        .set("Cookie", `token=${studentToken}`)
        .send({
          text: "My submission text",
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.text).toBe("My submission text");
      expect(response.body.data.student._id).toBe(testStudent._id.toString());
      expect(response.body.data.assignment._id).toBe(
        testAssignment._id.toString()
      );
    });

    it("should reject submission after deadline (Requirement 6.5)", async () => {
      const response = await request(app)
        .post(`/api/v1/assignments/${testAssignmentPastDeadline._id}/submit`)
        .set("Cookie", `token=${studentToken}`)
        .send({
          text: "Late submission",
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("deadline");
    });

    it("should allow submission with multiple files", async () => {
      // Create a new assignment for this test
      const newAssignment = await Assignment.create({
        classSubject: testClassSubject._id,
        title: "File Upload Assignment",
        description: "Test file uploads",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: testTeacher._id,
      });

      const testFilePath = path.join(__dirname, "../../uploads/test-assignment.pdf");

      const response = await request(app)
        .post(`/api/v1/assignments/${newAssignment._id}/submit`)
        .set("Cookie", `token=${studentToken}`)
        .field("text", "Submission with files")
        .attach("files", testFilePath)
        .attach("files", testFilePath);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.filePaths).toBeDefined();
      expect(response.body.data.filePaths.length).toBeGreaterThan(0);
    });

    it("should reject submission from non-student", async () => {
      const response = await request(app)
        .post(`/api/v1/assignments/${testAssignment._id}/submit`)
        .set("Cookie", `token=${teacherToken}`)
        .send({
          text: "Teacher trying to submit",
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it("should reject submission without authentication", async () => {
      const response = await request(app)
        .post(`/api/v1/assignments/${testAssignment._id}/submit`)
        .send({
          text: "Unauthenticated submission",
        });

      expect(response.status).toBe(401);
    });

    it("should return 404 for non-existent assignment", async () => {
      const fakeId = new mongoose.Types.ObjectId();
      const response = await request(app)
        .post(`/api/v1/assignments/${fakeId}/submit`)
        .set("Cookie", `token=${studentToken}`)
        .send({
          text: "Submission to non-existent assignment",
        });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });

    it("should allow resubmission before deadline (upsert)", async () => {
      // Create a new assignment for this test
      const newAssignment = await Assignment.create({
        classSubject: testClassSubject._id,
        title: "Resubmission Test Assignment",
        description: "Test resubmission",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: testTeacher._id,
      });

      // First submission
      const firstResponse = await request(app)
        .post(`/api/v1/assignments/${newAssignment._id}/submit`)
        .set("Cookie", `token=${studentToken}`)
        .send({
          text: "First submission",
        });

      expect(firstResponse.status).toBe(201);

      // Second submission (resubmission)
      const secondResponse = await request(app)
        .post(`/api/v1/assignments/${newAssignment._id}/submit`)
        .set("Cookie", `token=${studentToken}`)
        .send({
          text: "Updated submission",
        });

      expect(secondResponse.status).toBe(201);
      expect(secondResponse.body.data.text).toBe("Updated submission");

      // Verify only one submission exists
      const submissions = await Submission.find({
        assignment: newAssignment._id,
        student: testStudent._id,
      });
      expect(submissions).toHaveLength(1);
    });
  });

  describe("POST /api/v1/assignments/:id/submissions/:submissionId/grade - Grade Submission", () => {
    let testSubmission;
    let otherTeacher;
    let otherTeacherToken;

    beforeEach(async () => {
      // Create a submission for testing
      testSubmission = await Submission.create({
        assignment: testAssignment._id,
        student: testStudent._id,
        text: "Test submission for grading",
        submittedAt: new Date(),
      });

      // Create another teacher who doesn't own the assignment
      otherTeacher = await User.create({
        name: "Other",
        lastname: "Teacher",
        email: "other.teacher@test.com",
        password: "password123",
        role: "Teacher",
      });

      otherTeacherToken = jwt.sign(
        { _id: otherTeacher._id },
        process.env.JWT_SECRET || "test-secret",
        { expiresIn: "7d" }
      );
    });

    it("should allow teacher to grade submission with grade and feedback (Requirements 6.6, 6.7, 6.8)", async () => {
      const response = await request(app)
        .post(
          `/api/v1/assignments/${testAssignment._id}/submissions/${testSubmission._id}/grade`
        )
        .set("Cookie", `token=${teacherToken}`)
        .send({
          grade: 85,
          feedback: "Good work! Keep it up.",
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.grade).toBe(85);
      expect(response.body.data.feedback).toBe("Good work! Keep it up.");
      expect(response.body.data.gradedAt).toBeDefined();
      expect(response.body.data.gradedBy._id).toBe(testTeacher._id.toString());
    });

    it("should allow teacher to grade submission with only grade (no feedback)", async () => {
      const response = await request(app)
        .post(
          `/api/v1/assignments/${testAssignment._id}/submissions/${testSubmission._id}/grade`
        )
        .set("Cookie", `token=${teacherToken}`)
        .send({
          grade: 90,
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.grade).toBe(90);
      expect(response.body.data.feedback).toBe("");
      expect(response.body.data.gradedAt).toBeDefined();
      expect(response.body.data.gradedBy._id).toBe(testTeacher._id.toString());
    });

    it("should validate grade is between 0 and 100", async () => {
      const response1 = await request(app)
        .post(
          `/api/v1/assignments/${testAssignment._id}/submissions/${testSubmission._id}/grade`
        )
        .set("Cookie", `token=${teacherToken}`)
        .send({
          grade: 101,
        });

      expect(response1.status).toBe(400);
      expect(response1.body.success).toBe(false);
      expect(response1.body.message).toContain("0 and 100");

      const response2 = await request(app)
        .post(
          `/api/v1/assignments/${testAssignment._id}/submissions/${testSubmission._id}/grade`
        )
        .set("Cookie", `token=${teacherToken}`)
        .send({
          grade: -5,
        });

      expect(response2.status).toBe(400);
      expect(response2.body.success).toBe(false);
      expect(response2.body.message).toContain("0 and 100");
    });

    it("should require grade field", async () => {
      const response = await request(app)
        .post(
          `/api/v1/assignments/${testAssignment._id}/submissions/${testSubmission._id}/grade`
        )
        .set("Cookie", `token=${teacherToken}`)
        .send({
          feedback: "Missing grade",
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("Grade is required");
    });

    it("should reject grading from teacher who did not create the assignment", async () => {
      const response = await request(app)
        .post(
          `/api/v1/assignments/${testAssignment._id}/submissions/${testSubmission._id}/grade`
        )
        .set("Cookie", `token=${otherTeacherToken}`)
        .send({
          grade: 75,
          feedback: "Unauthorized grading",
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("not authorized");
    });

    it("should reject grading from student", async () => {
      const response = await request(app)
        .post(
          `/api/v1/assignments/${testAssignment._id}/submissions/${testSubmission._id}/grade`
        )
        .set("Cookie", `token=${studentToken}`)
        .send({
          grade: 100,
          feedback: "Student trying to grade",
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it("should return 404 for non-existent submission", async () => {
      const fakeSubmissionId = new mongoose.Types.ObjectId();
      const response = await request(app)
        .post(
          `/api/v1/assignments/${testAssignment._id}/submissions/${fakeSubmissionId}/grade`
        )
        .set("Cookie", `token=${teacherToken}`)
        .send({
          grade: 80,
        });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("Submission not found");
    });

    it("should return 404 for non-existent assignment", async () => {
      const fakeAssignmentId = new mongoose.Types.ObjectId();
      const response = await request(app)
        .post(
          `/api/v1/assignments/${fakeAssignmentId}/submissions/${testSubmission._id}/grade`
        )
        .set("Cookie", `token=${teacherToken}`)
        .send({
          grade: 80,
        });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("Assignment not found");
    });

    it("should reject grading when submission does not belong to assignment", async () => {
      // Create another assignment
      const otherAssignment = await Assignment.create({
        classSubject: testClassSubject._id,
        title: "Other Assignment",
        description: "Different assignment",
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdBy: testTeacher._id,
      });

      const response = await request(app)
        .post(
          `/api/v1/assignments/${otherAssignment._id}/submissions/${testSubmission._id}/grade`
        )
        .set("Cookie", `token=${teacherToken}`)
        .send({
          grade: 80,
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("does not belong");
    });

    it("should allow re-grading a submission", async () => {
      // First grading
      const firstResponse = await request(app)
        .post(
          `/api/v1/assignments/${testAssignment._id}/submissions/${testSubmission._id}/grade`
        )
        .set("Cookie", `token=${teacherToken}`)
        .send({
          grade: 70,
          feedback: "Needs improvement",
        });

      expect(firstResponse.status).toBe(200);
      expect(firstResponse.body.data.grade).toBe(70);

      // Re-grading
      const secondResponse = await request(app)
        .post(
          `/api/v1/assignments/${testAssignment._id}/submissions/${testSubmission._id}/grade`
        )
        .set("Cookie", `token=${teacherToken}`)
        .send({
          grade: 85,
          feedback: "Much better after revision",
        });

      expect(secondResponse.status).toBe(200);
      expect(secondResponse.body.data.grade).toBe(85);
      expect(secondResponse.body.data.feedback).toBe(
        "Much better after revision"
      );

      // Verify the submission was updated, not duplicated
      const submissions = await Submission.find({
        assignment: testAssignment._id,
        student: testStudent._id,
      });
      expect(submissions).toHaveLength(1);
    });

    it("should accept grade of 0", async () => {
      const response = await request(app)
        .post(
          `/api/v1/assignments/${testAssignment._id}/submissions/${testSubmission._id}/grade`
        )
        .set("Cookie", `token=${teacherToken}`)
        .send({
          grade: 0,
          feedback: "No credit",
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.grade).toBe(0);
    });

    it("should accept grade of 100", async () => {
      const response = await request(app)
        .post(
          `/api/v1/assignments/${testAssignment._id}/submissions/${testSubmission._id}/grade`
        )
        .set("Cookie", `token=${teacherToken}`)
        .send({
          grade: 100,
          feedback: "Perfect!",
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.grade).toBe(100);
    });
  });
});
