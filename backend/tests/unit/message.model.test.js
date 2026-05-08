/**
 * Message Model Unit Tests
 * Tests the Message model schema and validation
 * Validates: Requirements 10.5, 10.6
 */

import mongoose from "mongoose";
import Message from "../../models/message.js";

describe("Message Model", () => {
  describe("Schema Validation", () => {
    it("should require sender field", () => {
      const senderRequired = Message.schema.path("sender").isRequired;
      expect(senderRequired).toBe(true);
    });

    it("should require recipient field", () => {
      const recipientRequired = Message.schema.path("recipient").isRequired;
      expect(recipientRequired).toBe(true);
    });

    it("should require body field", () => {
      const bodyRequired = Message.schema.path("body").isRequired;
      expect(bodyRequired).toBe(true);
    });

    it("should have sender field referencing User model", () => {
      const sender = Message.schema.path("sender");
      expect(sender.instance).toBe("ObjectID");
      expect(sender.options.ref).toBe("User");
    });

    it("should have recipient field referencing User model", () => {
      const recipient = Message.schema.path("recipient");
      expect(recipient.instance).toBe("ObjectID");
      expect(recipient.options.ref).toBe("User");
    });

    it("should have parentMessage field referencing Message model", () => {
      const parentMessage = Message.schema.path("parentMessage");
      expect(parentMessage.instance).toBe("ObjectID");
      expect(parentMessage.options.ref).toBe("Message");
    });

    it("should have readAt field as Date type", () => {
      const readAt = Message.schema.path("readAt");
      expect(readAt.instance).toBe("Date");
    });

    it("should have timestamps enabled", () => {
      expect(Message.schema.options.timestamps).toBe(true);
    });

    it("should have parentMessage default to null", () => {
      const parentMessage = Message.schema.path("parentMessage");
      expect(parentMessage.options.default).toBe(null);
    });

    it("should have readAt default to null", () => {
      const readAt = Message.schema.path("readAt");
      expect(readAt.options.default).toBe(null);
    });
  });

  describe("Message Creation", () => {
    it("should create a valid message with all required fields", () => {
      const messageData = {
        sender: new mongoose.Types.ObjectId(),
        recipient: new mongoose.Types.ObjectId(),
        body: "Hello, I have a question about the assignment.",
      };

      const message = new Message(messageData);
      const validationError = message.validateSync();
      expect(validationError).toBeUndefined();
      expect(message.body).toBe(messageData.body);
      expect(message.parentMessage).toBeNull();
      expect(message.readAt).toBeNull();
    });

    it("should fail validation when sender is missing", () => {
      const messageData = {
        recipient: new mongoose.Types.ObjectId(),
        body: "This should fail",
      };

      const message = new Message(messageData);
      const validationError = message.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.sender).toBeDefined();
    });

    it("should fail validation when recipient is missing", () => {
      const messageData = {
        sender: new mongoose.Types.ObjectId(),
        body: "This should fail",
      };

      const message = new Message(messageData);
      const validationError = message.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.recipient).toBeDefined();
    });

    it("should fail validation when body is missing", () => {
      const messageData = {
        sender: new mongoose.Types.ObjectId(),
        recipient: new mongoose.Types.ObjectId(),
      };

      const message = new Message(messageData);
      const validationError = message.validateSync();
      expect(validationError).toBeDefined();
      expect(validationError.errors.body).toBeDefined();
    });

    it("should create a reply message with parentMessage reference", () => {
      const parentMessageId = new mongoose.Types.ObjectId();
      const messageData = {
        sender: new mongoose.Types.ObjectId(),
        recipient: new mongoose.Types.ObjectId(),
        body: "Reply to your message",
        parentMessage: parentMessageId,
      };

      const message = new Message(messageData);
      const validationError = message.validateSync();
      expect(validationError).toBeUndefined();
      expect(String(message.parentMessage)).toBe(String(parentMessageId));
    });

    it("should allow setting readAt timestamp", () => {
      const readTime = new Date();
      const messageData = {
        sender: new mongoose.Types.ObjectId(),
        recipient: new mongoose.Types.ObjectId(),
        body: "Test message",
        readAt: readTime,
      };

      const message = new Message(messageData);
      const validationError = message.validateSync();
      expect(validationError).toBeUndefined();
      expect(message.readAt).toBeDefined();
      expect(message.readAt.getTime()).toBe(readTime.getTime());
    });

    it("should trim whitespace from body", () => {
      const messageData = {
        sender: new mongoose.Types.ObjectId(),
        recipient: new mongoose.Types.ObjectId(),
        body: "  Message with whitespace  ",
      };

      const message = new Message(messageData);
      expect(message.body).toBe("Message with whitespace");
    });
  });
});
