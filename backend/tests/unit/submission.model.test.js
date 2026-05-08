/**
 * Unit Tests for Submission Model
 * Validates: Requirements 6.4, 6.5
 */

import { describe, it, expect, beforeAll, afterAll } from "@jest/globals";
import mongoose from "mongoose";
import Submission from "../../models/submission.js";
import Assignment from "../../models/assignment.js";
import User from "../../models/user.js";
import ClassSubject from "../../models/classSubject.js";
import Class from "../../models/class.js";
import Subject from "../../models/subject.js";

describe("Submission Model Unit Tests", () => {
  let testStudent;
  let testTeacher;
  let testClass;
  let testSubject;
  let testClassSubject;
  let testAssignment;
  let assignmentCounter = 0;

  beforeAll(async () => {
    // Connect to test database
    const mongoUri =
      process.env.MONGO_URI || "mongodb://localhost:27017/lms-test";
    await mongoose.connect(mongoUri);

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

    // Create test assignment
    testAssignment = await Assignment.create({
      classSubject: testClassSubject._id,
      title: "Test Assignment",
      description: "Test description",
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      createdBy: testTeacher._id,
    });
  });

  afterAll(async () => {
    // Clean up test data
    await Submission.deleteMany({});
    await Assignment.deleteMany({});
    await ClassSubject.deleteMany({});
    await Class.deleteMany({});
    await Subject.deleteMany({});
    await User.deleteMany({});
    await mongoose.connection.close();
  });

  // Helper function to create a unique assignment for each test
  const createUniqueAssignment = async () => {
    assignmentCounter++;
    return await Assignment.create({
      classSubject: testClassSubject._id,
      title: `Test Assignment ${assignmentCounter}`,
      description: "Test description",
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdBy: testTeacher._id,
    });
  };

  it("should create a submission with required fields", async () => {
    const assignment = await createUniqueAssignment();
    const submission = await Submission.create({
      assignment: assignment._id,
      student: testStudent._id,
      text: "My submission text",
    });

    expect(submission).toBeDefined();
    expect(submission.assignment.toString()).toBe(assignment._id.toString());
    expect(submission.student.toString()).toBe(testStudent._id.toString());
    expect(submission.text).toBe("My submission text");
    expect(submission.submittedAt).toBeDefined();
    expect(submission.filePaths).toEqual([]);
  });

  it("should create a submission with file paths", async () => {
    const assignment = await createUniqueAssignment();
    const submission = await Submission.create({
      assignment: assignment._id,
      student: testStudent._id,
      text: "Submission with files",
      filePaths: ["uploads/file1.pdf", "uploads/file2.pdf"],
    });

    expect(submission.filePaths).toHaveLength(2);
    expect(submission.filePaths).toContain("uploads/file1.pdf");
    expect(submission.filePaths).toContain("uploads/file2.pdf");
  });

  it("should enforce unique compound index on assignment and student", async () => {
    const assignment = await createUniqueAssignment();
    // Create first submission
    await Submission.create({
      assignment: assignment._id,
      student: testStudent._id,
      text: "First submission",
    });

    // Attempt to create duplicate submission
    await expect(
      Submission.create({
        assignment: assignment._id,
        student: testStudent._id,
        text: "Duplicate submission",
      })
    ).rejects.toThrow();
  });

  it("should allow grade between 0 and 100", async () => {
    const assignment = await createUniqueAssignment();
    const submission = await Submission.create({
      assignment: assignment._id,
      student: testStudent._id,
      text: "Graded submission",
      grade: 85,
    });

    expect(submission.grade).toBe(85);
  });

  it("should reject grade below 0", async () => {
    const assignment = await createUniqueAssignment();
    await expect(
      Submission.create({
        assignment: assignment._id,
        student: testStudent._id,
        text: "Invalid grade",
        grade: -10,
      })
    ).rejects.toThrow();
  });

  it("should reject grade above 100", async () => {
    const assignment = await createUniqueAssignment();
    await expect(
      Submission.create({
        assignment: assignment._id,
        student: testStudent._id,
        text: "Invalid grade",
        grade: 110,
      })
    ).rejects.toThrow();
  });

  it("should store feedback and grading metadata", async () => {
    const assignment = await createUniqueAssignment();
    const submission = await Submission.create({
      assignment: assignment._id,
      student: testStudent._id,
      text: "Submission to be graded",
      grade: 90,
      feedback: "Excellent work!",
      gradedAt: new Date(),
      gradedBy: testTeacher._id,
    });

    expect(submission.grade).toBe(90);
    expect(submission.feedback).toBe("Excellent work!");
    expect(submission.gradedAt).toBeDefined();
    expect(submission.gradedBy.toString()).toBe(testTeacher._id.toString());
  });

  it("should have timestamps", async () => {
    const assignment = await createUniqueAssignment();
    const submission = await Submission.create({
      assignment: assignment._id,
      student: testStudent._id,
      text: "Timestamped submission",
    });

    expect(submission.createdAt).toBeDefined();
    expect(submission.updatedAt).toBeDefined();
  });
});
