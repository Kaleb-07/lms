/**
 * Unit Tests for Assignment Model
 * Validates: Requirements 6.1, 6.2
 */

import "dotenv/config";
import mongoose from "mongoose";
import Assignment from "../../models/assignment.js";
import ClassSubject from "../../models/classSubject.js";
import User from "../../models/user.js";
import Class from "../../models/class.js";
import Subject from "../../models/subject.js";

describe("Assignment Model", () => {
  let testTeacher;
  let testClass;
  let testSubject;
  let testClassSubject;

  beforeAll(async () => {
    // Connect to test database
    await mongoose.connect(process.env.DATABASE_TEST || process.env.DATABASE);

    // Create test teacher
    testTeacher = await User.create({
      name: "Test",
      lastname: "Teacher",
      email: `teacher-${Date.now()}@test.com`,
      password: "password123",
      role: "Teacher",
    });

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

    // Create test class-subject relationship
    testClassSubject = await ClassSubject.create({
      class: testClass._id,
      subject: testSubject._id,
      teacher: testTeacher._id,
    });
  });

  afterAll(async () => {
    // Clean up test data
    await Assignment.deleteMany({ createdBy: testTeacher._id });
    await ClassSubject.deleteOne({ _id: testClassSubject._id });
    await Subject.deleteOne({ _id: testSubject._id });
    await Class.deleteOne({ _id: testClass._id });
    await User.deleteOne({ _id: testTeacher._id });
    await mongoose.connection.close();
  });

  it("should create an assignment with all required fields", async () => {
    const assignmentData = {
      classSubject: testClassSubject._id,
      title: "Homework 1",
      description: "Complete exercises 1-10",
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      createdBy: testTeacher._id,
    };

    const assignment = await Assignment.create(assignmentData);

    expect(assignment).toBeDefined();
    expect(assignment.classSubject.toString()).toBe(
      testClassSubject._id.toString()
    );
    expect(assignment.title).toBe("Homework 1");
    expect(assignment.description).toBe("Complete exercises 1-10");
    expect(assignment.deadline).toBeInstanceOf(Date);
    expect(assignment.createdBy.toString()).toBe(testTeacher._id.toString());
    expect(assignment.createdAt).toBeInstanceOf(Date);
    expect(assignment.updatedAt).toBeInstanceOf(Date);
  });

  it("should create an assignment with optional attachmentPath", async () => {
    const assignmentData = {
      classSubject: testClassSubject._id,
      title: "Homework 2",
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      attachmentPath: "/uploads/assignment-file.pdf",
      createdBy: testTeacher._id,
    };

    const assignment = await Assignment.create(assignmentData);

    expect(assignment).toBeDefined();
    expect(assignment.attachmentPath).toBe("/uploads/assignment-file.pdf");
  });

  it("should fail to create an assignment without required classSubject", async () => {
    const assignmentData = {
      title: "Homework 3",
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdBy: testTeacher._id,
    };

    await expect(Assignment.create(assignmentData)).rejects.toThrow();
  });

  it("should fail to create an assignment without required title", async () => {
    const assignmentData = {
      classSubject: testClassSubject._id,
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdBy: testTeacher._id,
    };

    await expect(Assignment.create(assignmentData)).rejects.toThrow();
  });

  it("should fail to create an assignment without required deadline", async () => {
    const assignmentData = {
      classSubject: testClassSubject._id,
      title: "Homework 4",
      createdBy: testTeacher._id,
    };

    await expect(Assignment.create(assignmentData)).rejects.toThrow();
  });

  it("should fail to create an assignment without required createdBy", async () => {
    const assignmentData = {
      classSubject: testClassSubject._id,
      title: "Homework 5",
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    };

    await expect(Assignment.create(assignmentData)).rejects.toThrow();
  });

  it("should trim whitespace from title", async () => {
    const assignmentData = {
      classSubject: testClassSubject._id,
      title: "  Homework 6  ",
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdBy: testTeacher._id,
    };

    const assignment = await Assignment.create(assignmentData);

    expect(assignment.title).toBe("Homework 6");
  });

  it("should populate classSubject reference", async () => {
    const assignmentData = {
      classSubject: testClassSubject._id,
      title: "Homework 7",
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdBy: testTeacher._id,
    };

    const assignment = await Assignment.create(assignmentData);
    await assignment.populate("classSubject");

    expect(assignment.classSubject).toBeDefined();
    expect(assignment.classSubject._id.toString()).toBe(
      testClassSubject._id.toString()
    );
  });

  it("should populate createdBy reference", async () => {
    const assignmentData = {
      classSubject: testClassSubject._id,
      title: "Homework 8",
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdBy: testTeacher._id,
    };

    const assignment = await Assignment.create(assignmentData);
    await assignment.populate("createdBy");

    expect(assignment.createdBy).toBeDefined();
    expect(assignment.createdBy._id.toString()).toBe(
      testTeacher._id.toString()
    );
    expect(assignment.createdBy.name).toBe("Test");
    expect(assignment.createdBy.lastname).toBe("Teacher");
  });
});
