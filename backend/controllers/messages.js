/**
 * Message Management Controller
 * Handles direct messaging between students and teachers
 * Validates: Requirements 10.5, 10.6, 10.8
 */

import Message from "../models/message.js";
import User from "../models/user.js";
import Class from "../models/class.js";
import ClassSubject from "../models/classSubject.js";
import { catchAsync } from "../middleware/catchAsync.js";
import { sendNotification } from "../utils/notifications.js";

/**
 * Check if a student is enrolled in a class where the recipient teacher is assigned
 * @param {ObjectId} studentId - The student's user ID
 * @param {ObjectId} teacherId - The teacher's user ID
 * @returns {Promise<boolean>} True if student can message teacher
 */
const canStudentMessageTeacher = async (studentId, teacherId) => {
  // Find the student's class
  const student = await User.findById(studentId);
  if (!student || !student.classSection) {
    return false;
  }

  // Check if the teacher is assigned to any subject in the student's class
  const classSubject = await ClassSubject.findOne({
    class: student.classSection,
    teacher: teacherId,
  });

  return !!classSubject;
};

/**
 * Check if a teacher can message a student
 * @param {ObjectId} teacherId - The teacher's user ID
 * @param {ObjectId} studentId - The student's user ID
 * @returns {Promise<boolean>} True if teacher can message student
 */
const canTeacherMessageStudent = async (teacherId, studentId) => {
  // Find the student's class
  const student = await User.findById(studentId);
  if (!student || !student.classSection) {
    return false;
  }

  // Check if the teacher is assigned to any subject in the student's class
  const classSubject = await ClassSubject.findOne({
    class: student.classSection,
    teacher: teacherId,
  });

  return !!classSubject;
};

/**
 * Send a new message
 * POST /api/v1/messages
 * Body: { recipient, body }
 * Validates: Requirements 10.5, 10.8
 */
export const sendMessage = catchAsync(async (req, res) => {
  const { recipient, body } = req.body;

  // Validate required fields
  if (!recipient || !body) {
    return res.status(400).json({
      success: false,
      message: "recipient and body are required",
    });
  }

  // Validate recipient exists
  const recipientUser = await User.findById(recipient);
  if (!recipientUser || !recipientUser.isActive) {
    return res.status(404).json({
      success: false,
      message: "Recipient not found or inactive",
    });
  }

  const sender = req.user;

  // Authorization checks based on roles
  if (sender.role === "Student") {
    // Students can only message teachers in their classes
    if (
      recipientUser.role !== "Teacher" &&
      recipientUser.role !== "Homeroom_Teacher"
    ) {
      return res.status(403).json({
        success: false,
        message: "Students can only message teachers",
      });
    }

    // Check if student is enrolled in a class where the teacher is assigned
    const canMessage = await canStudentMessageTeacher(sender._id, recipient);
    if (!canMessage) {
      return res.status(403).json({
        success: false,
        message:
          "You can only message teachers who teach your class",
      });
    }
  } else if (
    sender.role === "Teacher" ||
    sender.role === "Homeroom_Teacher"
  ) {
    // Teachers can message students in their classes
    if (recipientUser.role === "Student") {
      const canMessage = await canTeacherMessageStudent(
        sender._id,
        recipient
      );
      if (!canMessage) {
        return res.status(403).json({
          success: false,
          message: "You can only message students in your classes",
        });
      }
    }
    // Teachers can also message other teachers and admins (no restriction)
  }
  // Admins can message anyone (no restriction)

  // Create the message
  const message = await Message.create({
    sender: sender._id,
    recipient,
    body,
    parentMessage: null,
  });

  // Populate sender and recipient for response
  await message.populate("sender recipient");

  // Send notification to recipient
  await sendNotification(String(recipient), {
    type: "message",
    title: `New message from ${sender.name} ${sender.lastname}`,
    body: body.substring(0, 100), // Truncate for notification
    link: `/messages/${message._id}`,
  });

  res.status(201).json({
    success: true,
    data: message,
  });
});

/**
 * Reply to a message
 * POST /api/v1/messages/:messageId/reply
 * Body: { body }
 * Validates: Requirements 10.6
 */
export const replyMessage = catchAsync(async (req, res) => {
  const { messageId } = req.params;
  const { body } = req.body;

  // Validate required fields
  if (!body) {
    return res.status(400).json({
      success: false,
      message: "body is required",
    });
  }

  // Find the parent message
  const parentMessage = await Message.findById(messageId);
  if (!parentMessage) {
    return res.status(404).json({
      success: false,
      message: "Parent message not found",
    });
  }

  const sender = req.user;

  // Determine the recipient (the other party in the conversation)
  let recipient;
  if (String(parentMessage.sender) === String(sender._id)) {
    recipient = parentMessage.recipient;
  } else if (String(parentMessage.recipient) === String(sender._id)) {
    recipient = parentMessage.sender;
  } else {
    return res.status(403).json({
      success: false,
      message: "You are not part of this conversation",
    });
  }

  // Validate recipient still exists and is active
  const recipientUser = await User.findById(recipient);
  if (!recipientUser || !recipientUser.isActive) {
    return res.status(404).json({
      success: false,
      message: "Recipient not found or inactive",
    });
  }

  // Create the reply message
  const message = await Message.create({
    sender: sender._id,
    recipient,
    body,
    parentMessage: messageId,
  });

  // Populate sender and recipient for response
  await message.populate("sender recipient");

  // Send notification to recipient
  await sendNotification(String(recipient), {
    type: "message",
    title: `Reply from ${sender.name} ${sender.lastname}`,
    body: body.substring(0, 100), // Truncate for notification
    link: `/messages/${messageId}`,
  });

  res.status(201).json({
    success: true,
    data: message,
  });
});

/**
 * Get a message thread
 * GET /api/v1/messages/:messageId/thread
 * Returns the root message and all replies in chronological order
 * Validates: Requirements 10.6
 */
export const getThread = catchAsync(async (req, res) => {
  const { messageId } = req.params;

  // Find the message
  const message = await Message.findById(messageId).populate(
    "sender recipient"
  );
  if (!message) {
    return res.status(404).json({
      success: false,
      message: "Message not found",
    });
  }

  const userId = req.user._id;

  // Verify user is part of the conversation
  if (
    String(message.sender._id) !== String(userId) &&
    String(message.recipient._id) !== String(userId)
  ) {
    return res.status(403).json({
      success: false,
      message: "You are not part of this conversation",
    });
  }

  // Find the root message (if this is a reply, traverse up)
  let rootMessage = message;
  if (message.parentMessage) {
    rootMessage = await Message.findById(message.parentMessage).populate(
      "sender recipient"
    );
  }

  // Find all replies to the root message
  const replies = await Message.find({ parentMessage: rootMessage._id })
    .sort({ createdAt: 1 })
    .populate("sender recipient");

  // Build the thread
  const thread = [rootMessage, ...replies];

  res.status(200).json({
    success: true,
    count: thread.length,
    data: thread,
  });
});
