/**
 * Resource Model Unit Tests
 * Validates: Requirements 5.1, 5.2
 */

import mongoose from "mongoose";
import Resource from "../../models/resource.js";
import ClassSubject from "../../models/classSubject.js";
import User from "../../models/user.js";
import Class from "../../models/class.js";
import Subject from "../../models/subject.js";

describe("Resource Model", () => {
  describe("Schema Validation", () => {
    it("should have classSubject field referencing ClassSubject model", () => {
      const classSubject = Resource.schema.path("classSubject");
      expect(classSubject.instance).toBe("ObjectID");
      expect(classSubject.options.ref).toBe("ClassSubject");
      expect(classSubject.isRequired).toBe(true);
    });

    it("should have title field as required string", () => {
      const title = Resource.schema.path("title");
      expect(title.instance).toBe("String");
      expect(title.isRequired).toBe(true);
    });

    it("should have type field with correct enum values", () => {
      const typeEnum = Resource.schema.path("type").enumValues;
      expect(typeEnum).toEqual(["PDF", "video", "link"]);
    });

    it("should require type field", () => {
      const typeRequired = Resource.schema.path("type").isRequired;
      expect(typeRequired).toBe(true);
    });

    it("should have url field as string", () => {
      const url = Resource.schema.path("url");
      expect(url.instance).toBe("String");
    });

    it("should have filePath field as string", () => {
      const filePath = Resource.schema.path("filePath");
      expect(filePath.instance).toBe("String");
    });

    it("should have uploadedBy field referencing User model", () => {
      const uploadedBy = Resource.schema.path("uploadedBy");
      expect(uploadedBy.instance).toBe("ObjectID");
      expect(uploadedBy.options.ref).toBe("User");
      expect(uploadedBy.isRequired).toBe(true);
    });

    it("should have timestamps enabled", () => {
      expect(Resource.schema.options.timestamps).toBe(true);
    });
  });

  describe("Resource Creation", () => {
    it("should create a valid PDF resource", () => {
      const resourceData = {
        classSubject: new mongoose.Types.ObjectId(),
        title: "Chapter 1 Notes",
        type: "PDF",
        filePath: "/uploads/chapter1.pdf",
        uploadedBy: new mongoose.Types.ObjectId(),
      };

      const resource = new Resource(resourceData);
      const validationError = resource.validateSync();
      expect(validationError).toBeUndefined();
      expect(resource.type).toBe("PDF");
      expect(resource.filePath).toBe("/uploads/chapter1.pdf");
    });

    it("should create a valid video resource", () => {
      const resourceData = {
        classSubject: new mongoose.Types.ObjectId(),
        title: "Algebra Tutorial",
        type: "video",
        url: "https://youtube.com/watch?v=example",
        uploadedBy: new mongoose.Types.ObjectId(),
      };

      const resource = new Resource(resourceData);
      const validationError = resource.validateSync();
      expect(validationError).toBeUndefined();
      expect(resource.type).toBe("video");
      expect(resource.url).toBe("https://youtube.com/watch?v=example");
    });

    it("should create a valid link resource", () => {
      const resourceData = {
        classSubject: new mongoose.Types.ObjectId(),
        title: "Khan Academy",
        type: "link",
        url: "https://khanacademy.org",
        uploadedBy: new mongoose.Types.ObjectId(),
      };

      const resource = new Resource(resourceData);
      const validationError = resource.validateSync();
      expect(validationError).toBeUndefined();
      expect(resource.type).toBe("link");
      expect(resource.url).toBe("https://khanacademy.org");
    });

    it("should fail validation when required fields are missing", () => {
      const resourceData = {
        title: "Incomplete Resource",
        type: "PDF",
      };

      const resource = new Resource(resourceData);
      const validationError = resource.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.classSubject).toBeDefined();
      expect(validationError.errors.uploadedBy).toBeDefined();
    });

    it("should fail validation with invalid type", () => {
      const resourceData = {
        classSubject: new mongoose.Types.ObjectId(),
        title: "Invalid Type",
        type: "audio",
        uploadedBy: new mongoose.Types.ObjectId(),
      };

      const resource = new Resource(resourceData);
      const validationError = resource.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.type).toBeDefined();
    });

    it("should trim whitespace from title", () => {
      const resourceData = {
        classSubject: new mongoose.Types.ObjectId(),
        title: "  Whitespace Test  ",
        type: "link",
        url: "https://example.com",
        uploadedBy: new mongoose.Types.ObjectId(),
      };

      const resource = new Resource(resourceData);
      expect(resource.title).toBe("Whitespace Test");
    });
  });
});
