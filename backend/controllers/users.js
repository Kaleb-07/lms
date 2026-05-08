/**
 * User Management Controller
 * Handles CRUD operations for user accounts
 * Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5
 */

import User from '../models/user.js';
import { hashPassword } from '../utils/auth.js';
import { catchAsync } from '../middleware/catchAsync.js';

/**
 * Create a new user account
 * POST /api/v1/users
 * Validates: Requirements 2.1, 2.2, 2.3
 */
export const createUser = catchAsync(async (req, res) => {
	const { name, lastname, email, password, role, grade, classSection, assignedSubjects } = req.body;

	// Validate required fields
	if (!name || !lastname || !email || !password || !role) {
		return res.status(400).json({
			success: false,
			message: 'Name, lastname, email, password, and role are required',
		});
	}

	// Validate password length
	if (password.length < 6) {
		return res.status(400).json({
			success: false,
			message: 'Password must be at least 6 characters long',
		});
	}

	// Validate role
	const validRoles = ['Student', 'Teacher', 'Homeroom_Teacher', 'Admin'];
	if (!validRoles.includes(role)) {
		return res.status(400).json({
			success: false,
			message: `Role must be one of: ${validRoles.join(', ')}`,
		});
	}

	// Check if email already exists
	const existingUser = await User.findOne({ email });
	if (existingUser) {
		return res.status(409).json({
			success: false,
			message: 'Email already exists',
		});
	}

	// Hash password
	const hashedPassword = await hashPassword(password);

	// Build user object
	const userData = {
		name,
		lastname,
		email,
		password: hashedPassword,
		role,
	};

	// Add Student-specific fields (Requirement 2.2)
	if (role === 'Student') {
		if (grade) userData.grade = grade;
		if (classSection) userData.classSection = classSection;
	}

	// Add Teacher-specific fields (Requirement 2.3)
	if (role === 'Teacher' || role === 'Homeroom_Teacher') {
		if (assignedSubjects) userData.assignedSubjects = assignedSubjects;
	}

	// Create user
	const user = await User.create(userData);

	// Remove password from response
	const userResponse = user.toObject();
	delete userResponse.password;

	res.status(201).json({
		success: true,
		data: userResponse,
	});
});

/**
 * Get all users with optional role filter
 * GET /api/v1/users
 * Validates: Requirement 2.1
 */
export const getUsers = catchAsync(async (req, res) => {
	const { role } = req.query;

	// Build query
	const query = {};
	if (role) {
		query.role = role;
	}

	// Fetch users without populate for now (Phase 1)
	// TODO: Add populate for classSection and assignedSubjects in Phase 2
	const users = await User.find(query)
		.select('-password')
		.sort({ createdAt: -1 });

	res.status(200).json({
		success: true,
		count: users.length,
		data: users,
	});
});

/**
 * Get a single user by ID
 * GET /api/v1/users/:id
 * Validates: Requirement 2.1
 */
export const getUserById = catchAsync(async (req, res) => {
	// Fetch user without populate for now (Phase 1)
	// TODO: Add populate for classSection and assignedSubjects in Phase 2
	const user = await User.findById(req.params.id)
		.select('-password');

	if (!user) {
		return res.status(404).json({
			success: false,
			message: 'User not found',
		});
	}

	res.status(200).json({
		success: true,
		data: user,
	});
});

/**
 * Update a user's profile
 * PUT /api/v1/users/:id
 * Validates: Requirement 2.4
 */
export const updateUser = catchAsync(async (req, res) => {
	const { name, lastname, email, role, grade, classSection, assignedSubjects, picture } = req.body;

	// Find user
	const user = await User.findById(req.params.id);

	if (!user) {
		return res.status(404).json({
			success: false,
			message: 'User not found',
		});
	}

	// Update allowed fields (password is excluded per Requirement 2.4)
	if (name !== undefined) user.name = name;
	if (lastname !== undefined) user.lastname = lastname;
	if (email !== undefined) {
		// Check if new email already exists
		if (email !== user.email) {
			const existingUser = await User.findOne({ email });
			if (existingUser) {
				return res.status(409).json({
					success: false,
					message: 'Email already exists',
				});
			}
		}
		user.email = email;
	}
	if (role !== undefined) user.role = role;
	if (picture !== undefined) user.picture = picture;

	// Update role-specific fields
	if (user.role === 'Student') {
		if (grade !== undefined) user.grade = grade;
		if (classSection !== undefined) user.classSection = classSection;
	}

	if (user.role === 'Teacher' || user.role === 'Homeroom_Teacher') {
		if (assignedSubjects !== undefined) user.assignedSubjects = assignedSubjects;
	}

	// Save user
	await user.save();

	// Remove password from response
	const userResponse = user.toObject();
	delete userResponse.password;

	res.status(200).json({
		success: true,
		data: userResponse,
	});
});

/**
 * Deactivate a user account
 * PATCH /api/v1/users/:id/deactivate
 * Validates: Requirement 2.5
 */
export const deactivateUser = catchAsync(async (req, res) => {
	const user = await User.findById(req.params.id);

	if (!user) {
		return res.status(404).json({
			success: false,
			message: 'User not found',
		});
	}

	// Set isActive to false (preserves historical records)
	user.isActive = false;
	await user.save();

	// Remove password from response
	const userResponse = user.toObject();
	delete userResponse.password;

	res.status(200).json({
		success: true,
		message: 'User account deactivated successfully',
		data: userResponse,
	});
});
