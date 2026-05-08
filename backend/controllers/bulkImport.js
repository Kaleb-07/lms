/**
 * Bulk Import Controller
 * Handles bulk import of student accounts from Excel files
 * Validates: Requirements 2.6, 2.7
 */

import ExcelJS from 'exceljs';
import User from '../models/user.js';
import { hashPassword } from '../utils/auth.js';
import { catchAsync } from '../middleware/catchAsync.js';
import fs from 'fs';

/**
 * Import students from uploaded Excel file
 * POST /api/v1/users/import
 * Validates: Requirements 2.6, 2.7
 * 
 * Expected Excel columns: name, lastname, email, grade, classSection
 * Returns: { created: N, errors: [...] }
 */
export const importStudents = catchAsync(async (req, res) => {
	// Check if file was uploaded
	if (!req.file) {
		return res.status(400).json({
			success: false,
			message: 'No file uploaded. Please upload an Excel (.xlsx) file.',
		});
	}

	const filePath = req.file.path;
	const errors = [];
	const created = [];

	try {
		// Create workbook and read the uploaded file
		const workbook = new ExcelJS.Workbook();
		await workbook.xlsx.readFile(filePath);

		// Get the first worksheet
		const worksheet = workbook.worksheets[0];

		if (!worksheet) {
			return res.status(400).json({
				success: false,
				message: 'Excel file is empty or invalid.',
			});
		}

		// Process each row (skip header row)
		const rows = [];
		worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
			if (rowNumber === 1) return; // Skip header row
			rows.push({ row, rowNumber });
		});

		// Process rows sequentially to handle duplicates correctly
		for (const { row, rowNumber } of rows) {
			try {
				// Extract values from row (assuming columns: name, lastname, email, grade, classSection)
				const values = row.values;
				
				// ExcelJS row.values is 1-indexed, so values[1] is first column
				const name = values[1]?.toString().trim();
				const lastname = values[2]?.toString().trim();
				const email = values[3]?.toString().trim().toLowerCase();
				const grade = values[4] ? parseInt(values[4]) : null;
				const classSection = values[5]?.toString().trim() || null;

				// Validate required fields
				if (!name || !lastname || !email) {
					errors.push({
						row: rowNumber,
						email: email || 'N/A',
						reason: 'Missing required fields (name, lastname, or email)',
					});
					continue;
				}

				// Validate email format (basic check)
				const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
				if (!emailRegex.test(email)) {
					errors.push({
						row: rowNumber,
						email: email,
						reason: 'Invalid email format',
					});
					continue;
				}

				// Validate grade if provided
				if (grade && ![9, 10, 11, 12].includes(grade)) {
					errors.push({
						row: rowNumber,
						email: email,
						reason: 'Invalid grade (must be 9, 10, 11, or 12)',
					});
					continue;
				}

				// Check if email already exists (Requirement 2.7)
				const existingUser = await User.findOne({ email });
				if (existingUser) {
					errors.push({
						row: rowNumber,
						email: email,
						reason: 'Duplicate email',
					});
					continue;
				}

				// Generate a default password (in production, this should be sent via email)
				const defaultPassword = 'Student@123';
				const hashedPassword = await hashPassword(defaultPassword);

				// Create student user
				const userData = {
					name,
					lastname,
					email,
					password: hashedPassword,
					role: 'Student',
				};

				// Add optional fields
				if (grade) userData.grade = grade;
				if (classSection) userData.classSection = classSection;

				// Create the user
				const user = await User.create(userData);
				created.push(email);

			} catch (rowError) {
				// Handle any unexpected errors for this row
				errors.push({
					row: rowNumber,
					email: 'N/A',
					reason: `Error processing row: ${rowError.message}`,
				});
			}
		}

		// Clean up: delete the uploaded file
		fs.unlinkSync(filePath);

		// Return results
		res.status(200).json({
			success: true,
			created: created.length,
			errors: errors,
			message: `Successfully imported ${created.length} student(s). ${errors.length} error(s) encountered.`,
		});

	} catch (error) {
		// Clean up file if it exists
		if (fs.existsSync(filePath)) {
			fs.unlinkSync(filePath);
		}

		throw error; // Let catchAsync handle it
	}
});
