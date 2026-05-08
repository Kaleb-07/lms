import authReducer, {
  loginStart,
  loginSuccess,
  loginFailure,
  logout,
  updateUser,
  clearError,
} from './authSlice';

describe('authSlice', () => {
  const initialState = {
    user: null,
    isAuthenticated: false,
    loading: false,
    error: null,
  };

  beforeEach(() => {
    // Clear localStorage before each test
    window.localStorage.clear();
  });

  it('should return the initial state', () => {
    expect(authReducer(undefined, { type: 'unknown' })).toEqual(initialState);
  });

  it('should handle loginStart', () => {
    const actual = authReducer(initialState, loginStart());
    expect(actual.loading).toBe(true);
    expect(actual.error).toBe(null);
  });

  it('should handle loginSuccess', () => {
    const userData = {
      _id: '123',
      name: 'John',
      lastname: 'Doe',
      email: 'john@example.com',
      role: 'Student',
    };
    const actual = authReducer(initialState, loginSuccess(userData));
    expect(actual.loading).toBe(false);
    expect(actual.user).toEqual(userData);
    expect(actual.isAuthenticated).toBe(true);
    expect(actual.error).toBe(null);
    // Verify localStorage
    expect(window.localStorage.getItem('user')).toBe(JSON.stringify(userData));
  });

  it('should handle loginFailure', () => {
    const error = 'Invalid credentials';
    const actual = authReducer(initialState, loginFailure(error));
    expect(actual.loading).toBe(false);
    expect(actual.error).toBe(error);
    expect(actual.isAuthenticated).toBe(false);
    expect(actual.user).toBe(null);
  });

  it('should handle logout', () => {
    const loggedInState = {
      user: { _id: '123', name: 'John' },
      isAuthenticated: true,
      loading: false,
      error: null,
    };
    window.localStorage.setItem('user', JSON.stringify(loggedInState.user));
    
    const actual = authReducer(loggedInState, logout());
    expect(actual.user).toBe(null);
    expect(actual.isAuthenticated).toBe(false);
    expect(actual.loading).toBe(false);
    expect(actual.error).toBe(null);
    // Verify localStorage cleared
    expect(window.localStorage.getItem('user')).toBe(null);
  });

  it('should handle updateUser', () => {
    const currentState = {
      user: { _id: '123', name: 'John', email: 'john@example.com' },
      isAuthenticated: true,
      loading: false,
      error: null,
    };
    const updates = { name: 'Jane', lastname: 'Smith' };
    
    const actual = authReducer(currentState, updateUser(updates));
    expect(actual.user).toEqual({
      _id: '123',
      name: 'Jane',
      email: 'john@example.com',
      lastname: 'Smith',
    });
    // Verify localStorage updated
    const stored = JSON.parse(window.localStorage.getItem('user'));
    expect(stored.name).toBe('Jane');
    expect(stored.lastname).toBe('Smith');
  });

  it('should handle clearError', () => {
    const errorState = {
      ...initialState,
      error: 'Some error',
    };
    const actual = authReducer(errorState, clearError());
    expect(actual.error).toBe(null);
  });
});
