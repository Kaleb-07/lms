/**
 * Authentication Middleware
 * Validates JWT token and attaches user to request
 */

import jwt from 'jsonwebtoken';
import User from '../models/user.js';

/**
 * Middleware to verify JWT token and attach user to request
 * Validates: Requirements 1.2, 2.5
 */
export const requireAuth = async (req, res, next) => {
	try {
		// Extract token from cookie
		const token = req.cookies.token;

		if (!token) {
			return res.status(401).json({
				success: false,
				message: 'Authentication required',
			});
		}

		// Verify token
		const decoded = jwt.verify(token, process.env.JWT_SECRET);

		// Find user
		const user = await User.findById(decoded._id).select('-password');

		if (!user) {
			return res.status(401).json({
				success: false,
				message: 'User not found',
			});
		}

		// Check if user is active (Requirement 2.5)
		if (!user.isActive) {
			return res.status(403).json({
				success: false,
				message: 'Account is deactivated',
			});
		}

		// Attach user to request
		req.user = user;
		next();
	} catch (error) {
		return res.status(401).json({
			success: false,
			message: 'Invalid or expired token',
		});
	}
};
