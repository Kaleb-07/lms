/**
 * Async Error Handler Wrapper
 * Wraps async route handlers to catch errors and pass them to Express error handler
 */

/**
 * Wraps an async function to catch any errors and pass them to next()
 * @param {Function} fn - Async function to wrap
 * @returns {Function} Express middleware function
 */
export const catchAsync = (fn) => {
	return (req, res, next) => {
		Promise.resolve(fn(req, res, next)).catch(next);
	};
};
