/**
 * Announcement Management Controller
 * Handles creation and retrieval of announcements
 * Validates: Requirements 10.1, 10.2, 10.3, 10.4
 */

import Announcement from "../models/announcement.js";
import User from "../models/user.js";
import Class from "../models/class.js";
import { catchAsync } from "../middleware/catchAsync.js";
import { sendNotification } from "../utils/notifications.js";

/**
 * Resolve target audience based on announcement targeting
 * @param {Object} announcement - The announcement document
 * @returns {Promise<Array>} Array of user IDs
 */
const resolveTargetAudience = async (announcement) => {
  let userIds = [];

  switch (announcement.targetType) {
    case "all":
      // Target all active users
      const allUsers = await User.find({ isActive: true }).select("_id");
      userIds = allUsers.map((user) => String(user._id));
      break;

    case "grade":
      // Target all students in a specific grade
      const gradeUsers = await User.find({
        isActive: true,
        role: "Student",
        grade: announcement.targetGrade,
      }).select("_id");
      userIds = gradeUsers.map((user) => String(user._id));
      break;

    case "class":
      // Target all students in a specific class
      const classDoc = await Class.findById(announcement.targetClass).populate(
        "students"
      );
      if (classDoc) {
        userIds = classDoc.students
          .filter((student) => student.isActive)
          .map((student) => String(student._id));
      }
      break;

    case "role":
      // Target all users with a specific role
      const roleUsers = await User.find({
        isActive: true,
        role: announcement.targetRole,
      }).select("_id");
      userIds = roleUsers.map((user) => String(user._id));
      break;

    default:
      break;
  }

  return userIds;
};

/**
 * Create a new announcement
 * POST /api/v1/announcements
 * Body: { title, body, targetType, targetGrade?, targetClass?, targetRole? }
 * Validates: Requirements 10.1, 10.2, 10.3, 10.4
 */
export const createAnnouncement = catchAsync(async (req, res) => {
  const { title, body, targetType, targetGrade, targetClass, targetRole } =
    req.body;

  // Validate required fields
  if (!title || !body || !targetType) {
    return res.status(400).json({
      success: false,
      message: "title, body, and targetType are required",
    });
  }

  // Validate targetType-specific fields
  if (targetType === "grade" && !targetGrade) {
    return res.status(400).json({
      success: false,
      message: "targetGrade is required when targetType is 'grade'",
    });
  }

  if (targetType === "class" && !targetClass) {
    return res.status(400).json({
      success: false,
      message: "targetClass is required when targetType is 'class'",
    });
  }

  if (targetType === "role" && !targetRole) {
    return res.status(400).json({
      success: false,
      message: "targetRole is required when targetType is 'role'",
    });
  }

  // Authorization checks based on user role
  const userRole = req.user.role;

  // Teachers can only target classes they are assigned to
  if (userRole === "Teacher" && targetType !== "class") {
    return res.status(403).json({
      success: false,
      message: "Teachers can only create announcements for specific classes",
    });
  }

  // Homeroom Teachers can only target their own class
  if (userRole === "Homeroom_Teacher" && targetType !== "class") {
    return res.status(403).json({
      success: false,
      message:
        "Homeroom Teachers can only create announcements for their class",
    });
  }

  // If targeting a class, verify the user has permission
  if (targetType === "class") {
    const classDoc = await Class.findById(targetClass);
    if (!classDoc) {
      return res.status(404).json({
        success: false,
        message: "Class not found",
      });
    }

    // Homeroom Teacher must be the homeroom teacher of the class
    if (
      userRole === "Homeroom_Teacher" &&
      String(classDoc.homeroomTeacher) !== String(req.user._id)
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only create announcements for your homeroom class",
      });
    }

    // Teacher must be assigned to the class (check via ClassSubject)
    // For now, we'll allow any teacher to post to any class
    // In a full implementation, we'd check ClassSubject assignments
  }

  // Build announcement data
  const announcementData = {
    title,
    body,
    createdBy: req.user._id,
    targetType,
  };

  if (targetGrade) announcementData.targetGrade = targetGrade;
  if (targetClass) announcementData.targetClass = targetClass;
  if (targetRole) announcementData.targetRole = targetRole;

  // Create the announcement
  const announcement = await Announcement.create(announcementData);

  // Populate references for response
  await announcement.populate("createdBy targetClass");

  // Resolve target audience and send notifications
  const targetUserIds = await resolveTargetAudience(announcement);

  // Send notification to each targeted user
  const notificationPromises = targetUserIds.map((userId) =>
    sendNotification(userId, {
      type: "announcement",
      title: `New Announcement: ${announcement.title}`,
      body: announcement.body.substring(0, 100), // Truncate for notification
      link: `/announcements/${announcement._id}`,
    })
  );

  await Promise.all(notificationPromises);

  res.status(201).json({
    success: true,
    data: announcement,
    notificationsSent: targetUserIds.length,
  });
});

/**
 * Get announcements for the current user
 * GET /api/v1/announcements
 * Returns announcements targeted at the current user
 * Validates: Requirements 10.1, 10.2, 10.3
 */
export const getAnnouncements = catchAsync(async (req, res) => {
  const user = req.user;

  // Build query to find announcements targeted at this user
  const query = {
    $or: [
      { targetType: "all" },
      { targetType: "role", targetRole: user.role },
    ],
  };

  // Add grade-specific targeting for students
  if (user.role === "Student" && user.grade) {
    query.$or.push({ targetType: "grade", targetGrade: user.grade });
  }

  // Add class-specific targeting for students
  if (user.role === "Student" && user.classSection) {
    query.$or.push({ targetType: "class", targetClass: user.classSection });
  }

  // Add class-specific targeting for homeroom teachers
  if (user.role === "Homeroom_Teacher") {
    // Find the class where this user is the homeroom teacher
    const homeroomClass = await Class.findOne({ homeroomTeacher: user._id });
    if (homeroomClass) {
      query.$or.push({ targetType: "class", targetClass: homeroomClass._id });
    }
  }

  // Fetch announcements sorted by most recent first
  const announcements = await Announcement.find(query)
    .sort({ createdAt: -1 })
    .populate("createdBy targetClass");

  res.status(200).json({
    success: true,
    count: announcements.length,
    data: announcements,
  });
});
