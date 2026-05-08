/**
 * Resource API Integration Tests
 * Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.6
 */

import "dotenv/config";
import mongoose from "mongoose";
import request from "supertest";
import express from "express";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import Resource from "../../models/resource.js";
import ClassSubject from "../../models/classSubject.js";
import User from "../../models/user.js";
import Class from "../../models/class.js";
import Subject from "../../models/subject.js";
import { requireAuth } from "../../middleware/auth.js";
import { requireRole, requireOwnership } from "../../middleware/rbac.js";
import { uploadPDF } from "../../middleware/upload.js";
import {
  createResource,
  getResources,
  updateResource,
  deleteResource,
} from "../../controllers/resources.js";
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
  "/api/v1/resources",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  uploadPDF.single("file"),
  createResource
);
app.get("/api/v1/resources", requireAuth, getResources);
app.put(
  "/api/v1/resources/:id",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  requireOwnership(Resource, "uploadedBy"),
  uploadPDF.single("file"),
  updateResource
);
app.delete(
  "/api/v1/resources/:id",
  requireAuth,
  requireRole("Teacher", "Homeroom_Teacher"),
  requireOwnership(Resource, "uploadedBy"),
  deleteResource
);

describe("Resource API Integration Tests", () => {
  let teacher;
  let otherTeacher;
  let student;
  let testClass;
  let testSubject;
  let testClassSubject;
  let teacherToken;
  let otherTeacherToken;
  let studentToken;
  let testPdfPath;

  beforeAll(async () => {
    // Connect to test database
    await mongoose.connect(process.env.DATABASE_TEST || "mongodb://localhost:27017/lms-test", {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  beforeEach(async () => {
    // Clean up test data
    await Resource.deleteMany({});
    await ClassSubject.deleteMany({});
    await Subject.deleteMany({});
    await Class.deleteMany({});
    await User.deleteMany({});

    // Create test PDF file
    const uploadsDir = path.join(__dirname, "../../uploads");
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    testPdfPath = path.join(uploadsDir, "test-resource.pdf");
    fs.writeFileSync(testPdfPath, "Test PDF content");

    // Create test users
    teacher = await User.create({
      name: "Resource",
      lastname: "Teacher",
      email: "resource.teacher@test.com",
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
      email: "resource.student@test.com",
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
    teacherToken = jwt.sign({ _id: teacher._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
    otherTeacherToken = jwt.sign({ _id: otherTeacher._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
    studentToken = jwt.sign({ _id: student._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
  });

  describe("POST /api/v1/resources - Create Resource", () => {
    it("should create a video resource with URL", async () => {
      const resourceData = {
        classSubjectId: testClassSubject._id.toString(),
        title: "Algebra Tutorial",
        type: "video",
        url: "https://youtube.com/watch?v=example",
      };

      const response = await request(app)
        .post("/api/v1/resources")
        .set("Cookie", [`token=${teacherToken}`])
        .send(resourceData);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe("Algebra Tutorial");
      expect(response.body.data.type).toBe("video");
      expect(response.body.data.url).toBe("https://youtube.com/watch?v=example");
      expect(response.body.data.uploadedBy._id).toBe(teacher._id.toString());
    });

    it("should create a link resource with URL", async () => {
      const resourceData = {
        classSubjectId: testClassSubject._id.toString(),
        title: "Khan Academy",
        type: "link",
        url: "https://khanacademy.org",
      };

      const response = await request(app)
        .post("/api/v1/resources")
        .set("Cookie", [`token=${teacherToken}`])
        .send(resourceData);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe("Khan Academy");
      expect(response.body.data.type).toBe("link");
      expect(response.body.data.url).toBe("https://khanacademy.org");
    });

    it("should create a PDF resource with file upload", async () => {
      const response = await request(app)
        .post("/api/v1/resources")
        .set("Cookie", [`token=${teacherToken}`])
        .field("classSubjectId", testClassSubject._id.toString())
        .field("title", "Chapter 1 Notes")
        .field("type", "PDF")
        .attach("file", testPdfPath);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe("Chapter 1 Notes");
      expect(response.body.data.type).toBe("PDF");
      expect(response.body.data.filePath).toBeDefined();
    });

    it("should fail when teacher is not assigned to the ClassSubject", async () => {
      const resourceData = {
        classSubjectId: testClassSubject._id.toString(),
        title: "Unauthorized Resource",
        type: "link",
        url: "https://example.com",
      };

      const response = await request(app)
        .post("/api/v1/resources")
        .set("Cookie", [`token=${otherTeacherToken}`])
        .send(resourceData);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it("should fail when student tries to create resource", async () => {
      const resourceData = {
        classSubjectId: testClassSubject._id.toString(),
        title: "Student Resource",
        type: "link",
        url: "https://example.com",
      };

      const response = await request(app)
        .post("/api/v1/resources")
        .set("Cookie", [`token=${studentToken}`])
        .send(resourceData);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it("should fail when required fields are missing", async () => {
      const resourceData = {
        title: "Incomplete Resource",
      };

      const response = await request(app)
        .post("/api/v1/resources")
        .set("Cookie", [`token=${teacherToken}`])
        .send(resourceData);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it("should fail when PDF type is missing file", async () => {
      const resourceData = {
        classSubjectId: testClassSubject._id.toString(),
        title: "PDF without file",
        type: "PDF",
      };

      const response = await request(app)
        .post("/api/v1/resources")
        .set("Cookie", [`token=${teacherToken}`])
        .send(resourceData);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("PDF file is required");
    });

    it("should fail when video/link type is missing URL", async () => {
      const resourceData = {
        classSubjectId: testClassSubject._id.toString(),
        title: "Video without URL",
        type: "video",
      };

      const response = await request(app)
        .post("/api/v1/resources")
        .set("Cookie", [`token=${teacherToken}`])
        .send(resourceData);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain("URL is required");
    });
  });

  describe("GET /api/v1/resources - Get Resources", () => {
    it("should get all resources sorted by createdAt descending", async () => {
      // Create test resources with delays to ensure different timestamps
      const resource1 = await Resource.create({
        classSubject: testClassSubject._id,
        title: "Resource 1",
        type: "link",
        url: "https://example1.com",
        uploadedBy: teacher._id,
      });

      await new Promise((resolve) => setTimeout(resolve, 10));

      const resource2 = await Resource.create({
        classSubject: testClassSubject._id,
        title: "Resource 2",
        type: "video",
        url: "https://example2.com",
        uploadedBy: teacher._id,
      });

      await new Promise((resolve) => setTimeout(resolve, 10));

      const resource3 = await Resource.create({
        classSubject: testClassSubject._id,
        title: "Resource 3",
        type: "link",
        url: "https://example3.com",
        uploadedBy: teacher._id,
      });

      const response = await request(app)
        .get("/api/v1/resources")
        .set("Cookie", [`token=${teacherToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.count).toBe(3);
      expect(response.body.data).toHaveLength(3);

      // Verify descending order by createdAt
      const dates = response.body.data.map((r) => new Date(r.createdAt).getTime());
      for (let i = 0; i < dates.length - 1; i++) {
        expect(dates[i]).toBeGreaterThanOrEqual(dates[i + 1]);
      }
    });

    it("should filter resources by classSubjectId", async () => {
      // Create resources for testClassSubject
      await Resource.create([
        {
          classSubject: testClassSubject._id,
          title: "Resource 1",
          type: "link",
          url: "https://example1.com",
          uploadedBy: teacher._id,
        },
        {
          classSubject: testClassSubject._id,
          title: "Resource 2",
          type: "video",
          url: "https://example2.com",
          uploadedBy: teacher._id,
        },
        {
          classSubject: testClassSubject._id,
          title: "Resource 3",
          type: "link",
          url: "https://example3.com",
          uploadedBy: teacher._id,
        },
      ]);

      // Create another ClassSubject and resource
      const anotherSubject = await Subject.create({
        name: "Physics",
        grades: [10],
      });

      const otherClassSubject = await ClassSubject.create({
        class: testClass._id,
        subject: anotherSubject._id,
        teacher: otherTeacher._id,
      });

      await Resource.create({
        classSubject: otherClassSubject._id,
        title: "Other Resource",
        type: "link",
        url: "https://other.com",
        uploadedBy: otherTeacher._id,
      });

      const response = await request(app)
        .get(`/api/v1/resources?classSubjectId=${testClassSubject._id}`)
        .set("Cookie", [`token=${teacherToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.count).toBe(3);
      expect(response.body.data.every((r) => r.classSubject._id === testClassSubject._id.toString())).toBe(true);
    });

    it("should allow students to view resources", async () => {
      const response = await request(app)
        .get("/api/v1/resources")
        .set("Cookie", [`token=${studentToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe("PUT /api/v1/resources/:id - Update Resource", () => {
    let resource;

    it("should update resource title", async () => {
      resource = await Resource.create({
        classSubject: testClassSubject._id,
        title: "Original Title",
        type: "link",
        url: "https://original.com",
        uploadedBy: teacher._id,
      });

      const response = await request(app)
        .put(`/api/v1/resources/${resource._id}`)
        .set("Cookie", [`token=${teacherToken}`])
        .send({ title: "Updated Title" });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe("Updated Title");
    });

    it("should update resource URL for video/link types", async () => {
      resource = await Resource.create({
        classSubject: testClassSubject._id,
        title: "Original Title",
        type: "link",
        url: "https://original.com",
        uploadedBy: teacher._id,
      });

      const response = await request(app)
        .put(`/api/v1/resources/${resource._id}`)
        .set("Cookie", [`token=${teacherToken}`])
        .send({ url: "https://updated.com" });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.url).toBe("https://updated.com");
    });

    it("should fail when non-owner tries to update", async () => {
      resource = await Resource.create({
        classSubject: testClassSubject._id,
        title: "Original Title",
        type: "link",
        url: "https://original.com",
        uploadedBy: teacher._id,
      });

      const response = await request(app)
        .put(`/api/v1/resources/${resource._id}`)
        .set("Cookie", [`token=${otherTeacherToken}`])
        .send({ title: "Unauthorized Update" });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it("should fail when student tries to update", async () => {
      resource = await Resource.create({
        classSubject: testClassSubject._id,
        title: "Original Title",
        type: "link",
        url: "https://original.com",
        uploadedBy: teacher._id,
      });

      const response = await request(app)
        .put(`/api/v1/resources/${resource._id}`)
        .set("Cookie", [`token=${studentToken}`])
        .send({ title: "Student Update" });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });
  });

  describe("DELETE /api/v1/resources/:id - Delete Resource", () => {
    let resource;

    it("should delete resource when owner", async () => {
      resource = await Resource.create({
        classSubject: testClassSubject._id,
        title: "To Delete",
        type: "link",
        url: "https://delete.com",
        uploadedBy: teacher._id,
      });

      const response = await request(app)
        .delete(`/api/v1/resources/${resource._id}`)
        .set("Cookie", [`token=${teacherToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);

      // Verify resource is deleted
      const deletedResource = await Resource.findById(resource._id);
      expect(deletedResource).toBeNull();
    });

    it("should fail when non-owner tries to delete", async () => {
      resource = await Resource.create({
        classSubject: testClassSubject._id,
        title: "To Delete",
        type: "link",
        url: "https://delete.com",
        uploadedBy: teacher._id,
      });

      const response = await request(app)
        .delete(`/api/v1/resources/${resource._id}`)
        .set("Cookie", [`token=${otherTeacherToken}`]);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);

      // Verify resource still exists
      const existingResource = await Resource.findById(resource._id);
      expect(existingResource).not.toBeNull();
    });

    it("should fail when student tries to delete", async () => {
      resource = await Resource.create({
        classSubject: testClassSubject._id,
        title: "To Delete",
        type: "link",
        url: "https://delete.com",
        uploadedBy: teacher._id,
      });

      const response = await request(app)
        .delete(`/api/v1/resources/${resource._id}`)
        .set("Cookie", [`token=${studentToken}`]);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });
  });
});
