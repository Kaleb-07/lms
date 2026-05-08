/**
 * Authentication Middleware Tests
 * Validates: Requirements 1.2, 2.5
 * 
 * Note: These tests verify the middleware logic.
 * Full integration tests with database are in tests/integration/users.test.js
 */

describe('requireAuth Middleware Logic', () => {
	it('should be defined and exported', async () => {
		const { requireAuth } = await import('../../middleware/auth.js');
		expect(requireAuth).toBeDefined();
		expect(typeof requireAuth).toBe('function');
	});

	it('should check for token in cookies', async () => {
		const { requireAuth } = await import('../../middleware/auth.js');
		
		const req = { cookies: {} };
		const res = {
			statusCode: null,
			body: null,
			status: function (code) {
				this.statusCode = code;
				return this;
			},
			json: function (data) {
				this.body = data;
				return this;
			},
		};
		const next = { called: false, call: function () { this.called = true; } };

		await requireAuth(req, res, next.call.bind(next));

		expect(res.statusCode).toBe(401);
		expect(res.body.success).toBe(false);
		expect(res.body.message).toContain('Authentication required');
		expect(next.called).toBe(false);
	});

	it('should reject invalid tokens', async () => {
		const { requireAuth } = await import('../../middleware/auth.js');
		
		const req = { cookies: { token: 'invalid-token' } };
		const res = {
			statusCode: null,
			body: null,
			status: function (code) {
				this.statusCode = code;
				return this;
			},
			json: function (data) {
				this.body = data;
				return this;
			},
		};
		const next = { called: false, call: function () { this.called = true; } };

		await requireAuth(req, res, next.call.bind(next));

		expect(res.statusCode).toBe(401);
		expect(res.body.success).toBe(false);
		expect(res.body.message).toContain('Invalid or expired token');
		expect(next.called).toBe(false);
	});
});
