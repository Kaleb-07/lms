/**
 * Deadline Reminder Job
 * Runs every hour to notify students about upcoming assignment deadlines
 * Validates: Requirements 13.1
 */

import Assignment from '../models/assignment.js';
import Submission from '../models/submission.js';
import ClassSubject from '../models/classSubject.js';
import Class from '../models/class.js';
import { sendNotification } from '../utils/notifications.js';

/**
 * Find assignments with deadlines within the next 24 hours
 * and notify students who haven't submitted yet
 */
export const checkDeadlines = async () => {
  try {
    const now = new Date();
    const twentyFourHoursFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    console.log(`[Deadline Reminder] Running at ${now.toISOString()}`);

    // Find assignments with deadline within next 24 hours
    const upcomingAssignments = await Assignment.find({
      deadline: {
        $gte: now,
        $lte: twentyFourHoursFromNow,
      },
    }).populate('classSubject');

    console.log(`[Deadline Reminder] Found ${upcomingAssignments.length} upcoming assignments`);

    for (const assignment of upcomingAssignments) {
      try {
        // Get the class for this assignment
        const classSubject = await ClassSubject.findById(assignment.classSubject).populate('class');
        
        if (!classSubject || !classSubject.class) {
          console.warn(`[Deadline Reminder] ClassSubject or Class not found for assignment ${assignment._id}`);
          continue;
        }

        const classDoc = classSubject.class;

        // Get all students in the class
        const students = classDoc.students;

        // Find students who have already submitted
        const submissions = await Submission.find({
          assignment: assignment._id,
        }).select('student');

        const submittedStudentIds = new Set(
          submissions.map((sub) => String(sub.student))
        );

        // Filter students who haven't submitted
        const nonSubmitters = students.filter(
          (studentId) => !submittedStudentIds.has(String(studentId))
        );

        console.log(
          `[Deadline Reminder] Assignment "${assignment.title}": ${nonSubmitters.length} students need reminder`
        );

        // Send notification to each non-submitter
        for (const studentId of nonSubmitters) {
          await sendNotification(studentId, {
            type: 'deadline',
            title: 'Assignment Deadline Reminder',
            body: `The assignment "${assignment.title}" is due in less than 24 hours (${assignment.deadline.toLocaleString()})`,
            link: `/assignments/${assignment._id}`,
          });
        }
      } catch (error) {
        console.error(
          `[Deadline Reminder] Error processing assignment ${assignment._id}:`,
          error
        );
      }
    }

    console.log('[Deadline Reminder] Job completed');
  } catch (error) {
    console.error('[Deadline Reminder] Job failed:', error);
  }
};
