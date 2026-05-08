/**
 * Unit Tests for Exam Model
 * Validates: Requirements 7.1, 7.2
 */

import "dotenv/config";
import mongoose from "mongoose";
import Exam from "../../models/exam.js";
import ClassSubject from "../../models/classSubject.js";
import User from "../../models/user.js";
import Class from "../../models/class.js";
import Subject from "../../models/subject.js";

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
  await Exam.deleteMany({ createdBy: testTeacher._id });
  await ClassSubject.deleteOne({ _id: testClassSubject._id });
  await Subject.deleteOne({ _id: testSubject._id });
  await Class.deleteOne({ _id: testClass._id });
  await User.deleteOne({ _id: testTeacher._id });
  await mongoose.connection.close();
});

describe("Exam Model", () => {
  it("should create an exam with all required fields", async () => {
    const examData = {
      classSubject: testClassSubject._id,
      type: "Quiz",
      date: new Date("2024-06-15"),
      maxMarks: 100,
      createdBy: testTeacher._id,
    };

    const exam = await Exam.create(examData);

    expect(exam).toBeDefined();
    expect(exam.classSubject.toString()).toBe(testClassSubject._id.toString());
    expect(exam.type).toBe("Quiz");
    expect(exam.date).toBeInstanceOf(Date);
    expect(exam.maxMarks).toBe(100);
    expect(exam.createdBy.toString()).toBe(testTeacher._id.toString());
    expect(exam.createdAt).toBeInstanceOf(Date);
    expect(exam.updatedAt).toBeInstanceOf(Date);
  });

  it("should fail to create an exam without required classSubject", async () => {
    const examData = {
      type: "Midterm",
      date: new Date(),
      maxMarks: 100,
      createdBy: testTeacher._id,
    };

    await expect(Exam.create(examData)).rejects.toThrow();
  });

  it("should fail to create an exam without required type", async () => {
    const examData = {
      classSubject: testClassSubject._id,
      date: new Date(),
      maxMarks: 100,
      createdBy: testTeacher._id,
    };

    await expect(Exam.create(examData)).rejects.toThrow();
  });

  it("should fail to create an exam without required date", async () => {
    const examData = {
      classSubject: testClassSubject._id,
      type: "Final",
      maxMarks: 100,
      createdBy: testTeacher._id,
    };

    await expect(Exam.create(examData)).rejects.toThrow();
  });

  it("should fail to create an exam without required maxMarks", async () => {
    const examData = {
      classSubject: testClassSubject._id,
      type: "Quiz",
      date: new Date(),
      createdBy: testTeacher._id,
    };

    await expect(Exam.create(examData)).rejects.toThrow();
  });

  it("should fail to create an exam without required createdBy", async () => {
    const examData = {
      classSubject: testClassSubject._id,
      type: "Quiz",
      date: new Date(),
      maxMarks: 100,
    };

    await expect(Exam.create(examData)).rejects.toThrow();
  });

  it("should only accept valid exam types (Quiz, Midterm, Final)", async () => {
    const examData = {
      classSubject: testClassSubject._id,
      type: "InvalidType",
      date: new Date(),
      maxMarks: 100,
      createdBy: testTeacher._id,
    };

    await expect(Exam.create(examData)).rejects.toThrow();
  });

  it("should accept Quiz type", async () => {
    const examData = {
      classSubject: testClassSubject._id,
      type: "Quiz",
      date: new Date(),
      maxMarks: 50,
      createdBy: testTeacher._id,
    };

    const exam = await Exam.create(examData);
    expect(exam.type).toBe("Quiz");
  });

  it("should accept Midterm type", async () => {
    const examData = {
      classSubject: testClassSubject._id,
      type: "Midterm",
      date: new Date(),
      maxMarks: 100,
      createdBy: testTeacher._id,
    };

    const exam = await Exam.create(examData);
    expect(exam.type).toBe("Midterm");
  });

  it("should accept Final type", async () => {
    const examData = {
      classSubject: testClassSubject._id,
      type: "Final",
      date: new Date(),
      maxMarks: 150,
      createdBy: testTeacher._id,
    };

    const exam = await Exam.create(examData);
    expect(exam.type).toBe("Final");
  });

  it("should fail with negative maxMarks", async () => {
    const examData = {
      classSubject: testClassSubject._id,
      type: "Quiz",
      date: new Date(),
      maxMarks: -10,
      createdBy: testTeacher._id,
    };

    await expect(Exam.create(examData)).rejects.toThrow();
  });

  it("should accept zero maxMarks", async () => {
    const examData = {
      classSubject: testClassSubject._id,
      type: "Quiz",
      date: new Date(),
      maxMarks: 0,
      createdBy: testTeacher._id,
    };

    const exam = await Exam.create(examData);
    expect(exam.maxMarks).toBe(0);
  });

  it("should populate classSubject reference", async () => {
    const examData = {
      classSubject: testClassSubject._id,
      type: "Quiz",
      date: new Date(),
      maxMarks: 100,
      createdBy: testTeacher._id,
    };

    const exam = await Exam.create(examData);
    await exam.populate("classSubject");

    expect(exam.classSubject).toBeDefined();
    expect(exam.classSubject._id.toString()).toBe(
      testClassSubject._id.toString()
    );
  });

  it("should populate createdBy reference", async () => {
    const examData = {
      classSubject: testClassSubject._id,
      type: "Quiz",
      date: new Date(),
      maxMarks: 100,
      createdBy: testTeacher._id,
    };

    const exam = await Exam.create(examData);
    await exam.populate("createdBy");

    expect(exam.createdBy).toBeDefined();
    expect(exam.createdBy._id.toString()).toBe(testTeacher._id.toString());
    expect(exam.createdBy.name).toBe("Test");
    expect(exam.createdBy.lastname).toBe("Teacher");
  });
});
