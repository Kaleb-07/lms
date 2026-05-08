/**
 * Unit tests for Announcement model
 * Validates: Requirements 10.1, 10.2, 10.3
 */

import mongoose from "mongoose";
import Announcement from "../../models/announcement.js";

describe("Announcement Model", () => {
  describe("Schema Validation", () => {
    it("should have targetType field with correct enum values", () => {
      const targetTypeEnum = Announcement.schema.path("targetType").enumValues;
      expect(targetTypeEnum).toEqual(["all", "grade", "class", "role"]);
    });

    it("should require targetType field", () => {
      const targetTypeRequired =
        Announcement.schema.path("targetType").isRequired;
      expect(targetTypeRequired).toBe(true);
    });

    it("should require title field", () => {
      const titleRequired = Announcement.schema.path("title").isRequired;
      expect(titleRequired).toBe(true);
    });

    it("should require body field", () => {
      const bodyRequired = Announcement.schema.path("body").isRequired;
      expect(bodyRequired).toBe(true);
    });

    it("should require createdBy field", () => {
      const createdByRequired =
        Announcement.schema.path("createdBy").isRequired;
      expect(createdByRequired).toBe(true);
    });

    it("should have targetGrade field with correct enum values", () => {
      const targetGradeEnum =
        Announcement.schema.path("targetGrade").options.enum;
      expect(targetGradeEnum).toEqual([9, 10, 11, 12]);
    });

    it("should have targetClass field referencing Class model", () => {
      const targetClass = Announcement.schema.path("targetClass");
      expect(targetClass.instance).toBe("ObjectID");
      expect(targetClass.options.ref).toBe("Class");
    });

    it("should have targetRole field with correct enum values", () => {
      const targetRoleEnum =
        Announcement.schema.path("targetRole").options.enum;
      expect(targetRoleEnum).toEqual([
        "Student",
        "Teacher",
        "Homeroom_Teacher",
        "Admin",
      ]);
    });

    it("should have createdBy field referencing User model", () => {
      const createdBy = Announcement.schema.path("createdBy");
      expect(createdBy.instance).toBe("ObjectID");
      expect(createdBy.options.ref).toBe("User");
    });

    it("should have timestamps enabled", () => {
      expect(Announcement.schema.options.timestamps).toBe(true);
    });
  });

  describe("Announcement Creation", () => {
    it("should create a valid announcement with targetType 'all'", () => {
      const announcementData = {
        title: "School Holiday",
        body: "School will be closed next Monday",
        createdBy: new mongoose.Types.ObjectId(),
        targetType: "all",
      };

      const announcement = new Announcement(announcementData);
      const validationError = announcement.validateSync();
      expect(validationError).toBeUndefined();
      expect(announcement.targetType).toBe("all");
    });

    it("should create a valid announcement with targetType 'grade'", () => {
      const announcementData = {
        title: "Grade 10 Assembly",
        body: "All grade 10 students report to auditorium",
        createdBy: new mongoose.Types.ObjectId(),
        targetType: "grade",
        targetGrade: 10,
      };

      const announcement = new Announcement(announcementData);
      const validationError = announcement.validateSync();
      expect(validationError).toBeUndefined();
      expect(announcement.targetType).toBe("grade");
      expect(announcement.targetGrade).toBe(10);
    });

    it("should create a valid announcement with targetType 'class'", () => {
      const announcementData = {
        title: "Class Trip",
        body: "Field trip next Friday",
        createdBy: new mongoose.Types.ObjectId(),
        targetType: "class",
        targetClass: new mongoose.Types.ObjectId(),
      };

      const announcement = new Announcement(announcementData);
      const validationError = announcement.validateSync();
      expect(validationError).toBeUndefined();
      expect(announcement.targetType).toBe("class");
    });

    it("should create a valid announcement with targetType 'role'", () => {
      const announcementData = {
        title: "Teacher Meeting",
        body: "All teachers meeting at 3 PM",
        createdBy: new mongoose.Types.ObjectId(),
        targetType: "role",
        targetRole: "Teacher",
      };

      const announcement = new Announcement(announcementData);
      const validationError = announcement.validateSync();
      expect(validationError).toBeUndefined();
      expect(announcement.targetType).toBe("role");
      expect(announcement.targetRole).toBe("Teacher");
    });

    it("should fail validation when title is missing", () => {
      const announcementData = {
        body: "Test body",
        createdBy: new mongoose.Types.ObjectId(),
        targetType: "all",
      };

      const announcement = new Announcement(announcementData);
      const validationError = announcement.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.title).toBeDefined();
    });

    it("should fail validation when body is missing", () => {
      const announcementData = {
        title: "Test",
        createdBy: new mongoose.Types.ObjectId(),
        targetType: "all",
      };

      const announcement = new Announcement(announcementData);
      const validationError = announcement.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.body).toBeDefined();
    });

    it("should fail validation when createdBy is missing", () => {
      const announcementData = {
        title: "Test",
        body: "Test body",
        targetType: "all",
      };

      const announcement = new Announcement(announcementData);
      const validationError = announcement.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.createdBy).toBeDefined();
    });

    it("should fail validation when targetType is missing", () => {
      const announcementData = {
        title: "Test",
        body: "Test body",
        createdBy: new mongoose.Types.ObjectId(),
      };

      const announcement = new Announcement(announcementData);
      const validationError = announcement.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.targetType).toBeDefined();
    });

    it("should fail validation with invalid targetType", () => {
      const announcementData = {
        title: "Test",
        body: "Test body",
        createdBy: new mongoose.Types.ObjectId(),
        targetType: "invalid",
      };

      const announcement = new Announcement(announcementData);
      const validationError = announcement.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.targetType).toBeDefined();
    });

    it("should fail validation with invalid targetGrade", () => {
      const announcementData = {
        title: "Test",
        body: "Test body",
        createdBy: new mongoose.Types.ObjectId(),
        targetType: "grade",
        targetGrade: 8, // Invalid grade
      };

      const announcement = new Announcement(announcementData);
      const validationError = announcement.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.targetGrade).toBeDefined();
    });

    it("should fail validation with invalid targetRole", () => {
      const announcementData = {
        title: "Test",
        body: "Test body",
        createdBy: new mongoose.Types.ObjectId(),
        targetType: "role",
        targetRole: "InvalidRole",
      };

      const announcement = new Announcement(announcementData);
      const validationError = announcement.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.targetRole).toBeDefined();
    });
  });
});
