/**
 * Role-Based Access Control (RBAC) Middleware
 * Validates: Requirements 1.2, 1.3
 */

/**
 * Factory function to create middleware that requires specific roles
 * @param {...string} roles - One or more role names (e.g., 'admin', 'teacher', 'student')
 * @returns {Function} Express middleware function
 */
export const requireRole = (...roles) => {
	return (req, res, next) => {
		// Check if user is authenticated
		if (!req.user) {
			return res.status(401).json({
				success: false,
				message: 'Authentication required',
			});
		}

		// Check if user has one of the required roles
		if (!roles.includes(req.user.role)) {
			return res.status(403).json({
				success: false,
				message: `Access denied. Required role: ${roles.join(' or ')}`,
			});
		}

		next();
	};
};

/**
 * Middleware to verify resource ownership
 * @param {Model} Model - Mongoose model to query
 * @param {string} field - Field name that contains the user ID (default: 'user')
 * @returns {Function} Express middleware function
 */
export const requireOwnership = (Model, field = 'user') => {
	return async (req, res, next) => {
		try {
			// Check if user is authenticated
			if (!req.user) {
				return res.status(401).json({
					success: false,
					message: 'Authentication required',
				});
			}

			// Get resource ID from request params
			const resourceId = req.params.id;
			if (!resourceId) {
				return res.status(400).json({
					success: false,
					message: 'Resource ID is required',
				});
			}

			// Find the resource
			const resource = await Model.findById(resourceId);
			if (!resource) {
				return res.status(404).json({
					success: false,
					message: 'Resource not found',
				});
			}

			// Check ownership
			const ownerId = resource[field]?.toString() || resource[field];
			const userId = req.user._id?.toString() || req.user._id;

			if (ownerId !== userId) {
				return res.status(403).json({
					success: false,
					message: 'Access denied. You do not own this resource',
				});
			}

			// Attach resource to request for use in route handler
			req.resource = resource;
			next();
		} catch (error) {
			return res.status(500).json({
				success: false,
				message: 'Error verifying ownership',
				error: error.message,
			});
		}
	};
};
