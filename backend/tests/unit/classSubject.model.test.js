/**
 * Unit Tests for ClassSubject Model
 * Validates: Requirements 4.3, 4.4
 */

import mongoose from "mongoose";
import ClassSubject from "../../models/classSubject.js";
import Class from "../../models/class.js";
import Subject from "../../models/subject.js";
import User from "../../models/user.js";

describe("ClassSubject Model", () => {
  let testClass, testSubject, testTeacher;

  beforeAll(async () => {
    // Connect to test database
    await mongoose.connect(process.env.MONGO_URI || "mongodb://localhost:27017/lms-test");

    // Create test data
    testTeacher = await User.create({
      name: "John",
      lastname: "Doe",
      email: "teacher@test.com",
      password: "password123",
      role: "Teacher",
    });

    testClass = await Class.create({
      grade: 10,
      section: "A",
      academicYear: "2024",
    });

    testSubject = await Subject.create({
      name: "Mathematics",
      grades: [10, 11, 12],
    });
  });

  afterAll(async () => {
    // Clean up test data
    await ClassSubject.deleteMany({});
    await User.deleteMany({});
    await Class.deleteMany({});
    await Subject.deleteMany({});
    await mongoose.connection.close();
  });

  it("should create a ClassSubject with valid data", async () => {
    const classSubject = await ClassSubject.create({
      class: testClass._id,
      subject: testSubject._id,
      teacher: testTeacher._id,
    });

    expect(classSubject).toBeDefined();
    expect(classSubject.class.toString()).toBe(testClass._id.toString());
    expect(classSubject.subject.toString()).toBe(testSubject._id.toString());
    expect(classSubject.teacher.toString()).toBe(testTeacher._id.toString());
    expect(classSubject.createdAt).toBeDefined();
    expect(classSubject.updatedAt).toBeDefined();

    // Clean up
    await ClassSubject.deleteOne({ _id: classSubject._id });
  });

  it("should fail to create ClassSubject without required fields", async () => {
    try {
      await ClassSubject.create({
        class: testClass._id,
        subject: testSubject._id,
        // Missing teacher
      });
      fail("Should have thrown validation error");
    } catch (error) {
      expect(error.name).toBe("ValidationError");
    }
  });

  it("should enforce unique compound index on (class, subject)", async () => {
    // Create first assignment
    const classSubject1 = await ClassSubject.create({
      class: testClass._id,
      subject: testSubject._id,
      teacher: testTeacher._id,
    });

    // Create another teacher
    const anotherTeacher = await User.create({
      name: "Jane",
      lastname: "Smith",
      email: "teacher2@test.com",
      password: "password123",
      role: "Teacher",
    });

    // Try to create duplicate assignment with different teacher
    try {
      await ClassSubject.create({
        class: testClass._id,
        subject: testSubject._id,
        teacher: anotherTeacher._id,
      });
      fail("Should have thrown duplicate key error");
    } catch (error) {
      expect(error.code).toBe(11000); // MongoDB duplicate key error
    }

    // Clean up
    await ClassSubject.deleteOne({ _id: classSubject1._id });
    await User.deleteOne({ _id: anotherTeacher._id });
  });

  it("should allow same subject in different classes", async () => {
    const anotherClass = await Class.create({
      grade: 11,
      section: "B",
      stream: "Science",
      academicYear: "2024",
    });

    const classSubject1 = await ClassSubject.create({
      class: testClass._id,
      subject: testSubject._id,
      teacher: testTeacher._id,
    });

    const classSubject2 = await ClassSubject.create({
      class: anotherClass._id,
      subject: testSubject._id,
      teacher: testTeacher._id,
    });

    expect(classSubject1).toBeDefined();
    expect(classSubject2).toBeDefined();
    expect(classSubject1._id.toString()).not.toBe(classSubject2._id.toString());

    // Clean up
    await ClassSubject.deleteMany({ _id: { $in: [classSubject1._id, classSubject2._id] } });
    await Class.deleteOne({ _id: anotherClass._id });
  });

  it("should populate references correctly", async () => {
    // Create fresh test data for this test to avoid conflicts
    const freshTeacher = await User.create({
      name: "PopulateTest",
      lastname: "Teacher",
      email: "populate.teacher@test.com",
      password: "password123",
      role: "Teacher",
    });

    const freshClass = await Class.create({
      grade: 9,
      section: "C",
      academicYear: "2024",
    });

    const freshSubject = await Subject.create({
      name: "Physics",
      grades: [9, 10, 11, 12],
    });

    const classSubject = await ClassSubject.create({
      class: freshClass._id,
      subject: freshSubject._id,
      teacher: freshTeacher._id,
    });

    const populated = await ClassSubject.findById(classSubject._id)
      .populate("class")
      .populate("subject")
      .populate("teacher");

    expect(populated.class.grade).toBe(9);
    expect(populated.class.section).toBe("C");
    expect(populated.subject.name).toBe("Physics");
    expect(populated.teacher.name).toBe("PopulateTest");
    expect(populated.teacher.role).toBe("Teacher");

    // Clean up
    await ClassSubject.deleteOne({ _id: classSubject._id });
    await User.deleteOne({ _id: freshTeacher._id });
    await Class.deleteOne({ _id: freshClass._id });
    await Subject.deleteOne({ _id: freshSubject._id });
  });
});
