/**
 * Unit Tests for Result Model
 * Validates: Requirements 7.1, 7.2
 */

import "dotenv/config";
import mongoose from "mongoose";
import Result from "../../models/result.js";
import Exam from "../../models/exam.js";
import ClassSubject from "../../models/classSubject.js";
import User from "../../models/user.js";
import Class from "../../models/class.js";
import Subject from "../../models/subject.js";

let testTeacher;
let testStudent1;
let testStudent2;
let testClass;
let testSubject;
let testClassSubject;
let testExam1;
let testExam2;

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

  // Create test students
  testStudent1 = await User.create({
    name: "Student",
    lastname: "One",
    email: `student1-${Date.now()}@test.com`,
    password: "password123",
    role: "Student",
    grade: 10,
  });

  testStudent2 = await User.create({
    name: "Student",
    lastname: "Two",
    email: `student2-${Date.now()}@test.com`,
    password: "password123",
    role: "Student",
    grade: 10,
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

  // Create test exams
  testExam1 = await Exam.create({
    classSubject: testClassSubject._id,
    type: "Quiz",
    date: new Date(),
    maxMarks: 100,
    createdBy: testTeacher._id,
  });

  testExam2 = await Exam.create({
    classSubject: testClassSubject._id,
    type: "Midterm",
    date: new Date(),
    maxMarks: 150,
    createdBy: testTeacher._id,
  });
});

afterAll(async () => {
  // Clean up test data
  await Result.deleteMany({
    student: { $in: [testStudent1._id, testStudent2._id] },
  });
  await Exam.deleteMany({ createdBy: testTeacher._id });
  await ClassSubject.deleteOne({ _id: testClassSubject._id });
  await Subject.deleteOne({ _id: testSubject._id });
  await Class.deleteOne({ _id: testClass._id });
  await User.deleteMany({
    _id: { $in: [testTeacher._id, testStudent1._id, testStudent2._id] },
  });
  await mongoose.connection.close();
});

afterEach(async () => {
  // Clean up results after each test to avoid duplicate key errors
  await Result.deleteMany({
    student: { $in: [testStudent1._id, testStudent2._id] },
  });
});

describe("Result Model", () => {
  it("should create a result with all required fields", async () => {
    const resultData = {
      exam: testExam1._id,
      student: testStudent1._id,
      score: 85,
    };

    const result = await Result.create(resultData);

    expect(result).toBeDefined();
    expect(result.exam.toString()).toBe(testExam1._id.toString());
    expect(result.student.toString()).toBe(testStudent1._id.toString());
    expect(result.score).toBe(85);
    expect(result.createdAt).toBeInstanceOf(Date);
    expect(result.updatedAt).toBeInstanceOf(Date);
  });

  it("should fail to create a result without required exam", async () => {
    const resultData = {
      student: testStudent1._id,
      score: 85,
    };

    await expect(Result.create(resultData)).rejects.toThrow();
  });

  it("should fail to create a result without required student", async () => {
    const resultData = {
      exam: testExam1._id,
      score: 85,
    };

    await expect(Result.create(resultData)).rejects.toThrow();
  });

  it("should fail to create a result without required score", async () => {
    const resultData = {
      exam: testExam1._id,
      student: testStudent1._id,
    };

    await expect(Result.create(resultData)).rejects.toThrow();
  });

  it("should fail with negative score", async () => {
    const resultData = {
      exam: testExam1._id,
      student: testStudent1._id,
      score: -10,
    };

    await expect(Result.create(resultData)).rejects.toThrow();
  });

  it("should accept zero score", async () => {
    const resultData = {
      exam: testExam1._id,
      student: testStudent1._id,
      score: 0,
    };

    const result = await Result.create(resultData);
    expect(result.score).toBe(0);
  });

  it("should enforce unique compound index on exam and student", async () => {
    const resultData = {
      exam: testExam2._id,
      student: testStudent2._id,
      score: 75,
    };

    await Result.create(resultData);

    // Try to create another result with the same exam and student
    await expect(Result.create(resultData)).rejects.toThrow();
  });

  it("should allow same student to have results for different exams", async () => {
    const result1Data = {
      exam: testExam1._id,
      student: testStudent2._id,
      score: 85,
    };

    const result2Data = {
      exam: testExam2._id,
      student: testStudent2._id,
      score: 90,
    };

    const result1 = await Result.create(result1Data);
    const result2 = await Result.create(result2Data);

    expect(result1._id).toBeDefined();
    expect(result2._id).toBeDefined();
    expect(result1.student.toString()).toBe(testStudent2._id.toString());
    expect(result2.student.toString()).toBe(testStudent2._id.toString());
    expect(result1.exam.toString()).not.toBe(result2.exam.toString());
  });

  it("should allow same exam to have results for different students", async () => {
    const result1Data = {
      exam: testExam1._id,
      student: testStudent1._id,
      score: 85,
    };

    const result2Data = {
      exam: testExam1._id,
      student: testStudent2._id,
      score: 90,
    };

    const result1 = await Result.create(result1Data);
    const result2 = await Result.create(result2Data);

    expect(result1._id).toBeDefined();
    expect(result2._id).toBeDefined();
    expect(result1.exam.toString()).toBe(testExam1._id.toString());
    expect(result2.exam.toString()).toBe(testExam1._id.toString());
    expect(result1.student.toString()).not.toBe(result2.student.toString());
  });

  it("should populate exam reference", async () => {
    const resultData = {
      exam: testExam1._id,
      student: testStudent1._id,
      score: 95,
    };

    const result = await Result.create(resultData);
    await result.populate("exam");

    expect(result.exam).toBeDefined();
    expect(result.exam._id.toString()).toBe(testExam1._id.toString());
    expect(result.exam.type).toBe("Quiz");
    expect(result.exam.maxMarks).toBe(100);
  });

  it("should populate student reference", async () => {
    const resultData = {
      exam: testExam1._id,
      student: testStudent1._id,
      score: 88,
    };

    const result = await Result.create(resultData);
    await result.populate("student");

    expect(result.student).toBeDefined();
    expect(result.student._id.toString()).toBe(testStudent1._id.toString());
    expect(result.student.name).toBe("Student");
    expect(result.student.lastname).toBe("One");
  });
});
