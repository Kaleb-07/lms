/**
 * Attendance Utilities
 * Validates: Requirements 9.5
 */

import AttendanceRecord from '../models/attendanceRecord.js';
import User from '../models/user.js';
import Class from '../models/class.js';
import { sendNotification } from './notifications.js';

/**
 * Check for consecutive absences and send alerts if threshold is met
 * Validates: Requirement 9.5
 * 
 * @param {string} studentId - The ID of the student to check
 * @param {string} classId - The ID of the class
 * @returns {Promise<Object>} - Result object with alert status
 */
export const checkConsecutiveAbsences = async (studentId, classId) => {
	try {
		// Fetch all attendance records for this student in this class, sorted by date descending
		const records = await AttendanceRecord.find({
			student: studentId,
			class: classId,
		})
			.sort({ date: -1 })
			.lean();

		if (records.length === 0) {
			return { alertTriggered: false, consecutiveAbsences: 0 };
		}

		// Count consecutive absences from the most recent record
		let consecutiveAbsences = 0;
		for (const record of records) {
			if (record.status === 'Absent') {
				consecutiveAbsences++;
			} else {
				// Break on first non-absent record
				break;
			}
		}

		// If 3 or more consecutive absences, trigger alert
		if (consecutiveAbsences >= 3) {
			// Get class details to find homeroom teacher
			const classDoc = await Class.findById(classId)
				.populate('homeroomTeacher', '_id name lastname email')
				.lean();

			// Get student details for notification message
			const student = await User.findById(studentId)
				.select('name lastname')
				.lean();

			// Find all admins
			const admins = await User.find({ role: 'Admin' }).select('_id').lean();

			// Prepare notification payload
			const notificationPayload = {
				type: 'attendance_alert',
				title: 'Consecutive Absence Alert',
				body: `Student ${student.name} ${student.lastname} has ${consecutiveAbsences} consecutive absences in class ${classDoc.grade}${classDoc.section}.`,
				link: `/attendance/student/${studentId}`,
			};

			// Send notification to homeroom teacher if assigned
			if (classDoc.homeroomTeacher) {
				await sendNotification(
					classDoc.homeroomTeacher._id.toString(),
					notificationPayload
				);
			}

			// Send notification to all admins
			for (const admin of admins) {
				await sendNotification(admin._id.toString(), notificationPayload);
			}

			return {
				alertTriggered: true,
				consecutiveAbsences,
				notifiedUsers: [
					classDoc.homeroomTeacher?._id,
					...admins.map((a) => a._id),
				].filter(Boolean),
			};
		}

		return { alertTriggered: false, consecutiveAbsences };
	} catch (error) {
		console.error('Error checking consecutive absences:', error);
		throw error;
	}
};
