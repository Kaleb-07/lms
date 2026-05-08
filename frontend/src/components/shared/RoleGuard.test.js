import React from 'react';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import RoleGuard from './RoleGuard';
import authReducer from '../../store/slices/authSlice';

// Helper function to create a mock store with a given user
const createMockStore = (user) => {
  return configureStore({
    reducer: {
      auth: authReducer,
    },
    preloadedState: {
      auth: {
        user,
        isAuthenticated: !!user,
        loading: false,
        error: null,
      },
    },
  });
};

describe('RoleGuard', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('should render children when user role matches allowed roles', () => {
    const user = {
      _id: '123',
      name: 'John',
      lastname: 'Doe',
      email: 'john@example.com',
      role: 'Student',
    };
    const store = createMockStore(user);

    render(
      <Provider store={store}>
        <RoleGuard roles={['Student', 'Teacher']}>
          <div>Protected Content</div>
        </RoleGuard>
      </Provider>
    );

    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });

  it('should not render children when user role does not match allowed roles', () => {
    const user = {
      _id: '123',
      name: 'John',
      lastname: 'Doe',
      email: 'john@example.com',
      role: 'Student',
    };
    const store = createMockStore(user);

    render(
      <Provider store={store}>
        <RoleGuard roles={['Admin', 'Teacher']}>
          <div>Protected Content</div>
        </RoleGuard>
      </Provider>
    );

    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
  });

  it('should not render children when user is not authenticated', () => {
    const store = createMockStore(null);

    render(
      <Provider store={store}>
        <RoleGuard roles={['Student']}>
          <div>Protected Content</div>
        </RoleGuard>
      </Provider>
    );

    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
  });

  it('should render fallback when user role does not match', () => {
    const user = {
      _id: '123',
      name: 'John',
      lastname: 'Doe',
      email: 'john@example.com',
      role: 'Student',
    };
    const store = createMockStore(user);

    render(
      <Provider store={store}>
        <RoleGuard roles={['Admin']} fallback={<div>Access Denied</div>}>
          <div>Protected Content</div>
        </RoleGuard>
      </Provider>
    );

    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    expect(screen.getByText('Access Denied')).toBeInTheDocument();
  });

  it('should render fallback when user is not authenticated', () => {
    const store = createMockStore(null);

    render(
      <Provider store={store}>
        <RoleGuard roles={['Student']} fallback={<div>Please Login</div>}>
          <div>Protected Content</div>
        </RoleGuard>
      </Provider>
    );

    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    expect(screen.getByText('Please Login')).toBeInTheDocument();
  });

  it('should handle multiple allowed roles correctly', () => {
    const teacherUser = {
      _id: '123',
      name: 'Jane',
      lastname: 'Smith',
      email: 'jane@example.com',
      role: 'Teacher',
    };
    const store = createMockStore(teacherUser);

    render(
      <Provider store={store}>
        <RoleGuard roles={['Teacher', 'Homeroom_Teacher', 'Admin']}>
          <div>Teacher Content</div>
        </RoleGuard>
      </Provider>
    );

    expect(screen.getByText('Teacher Content')).toBeInTheDocument();
  });

  it('should handle Homeroom_Teacher role', () => {
    const homeroomUser = {
      _id: '123',
      name: 'Bob',
      lastname: 'Johnson',
      email: 'bob@example.com',
      role: 'Homeroom_Teacher',
    };
    const store = createMockStore(homeroomUser);

    render(
      <Provider store={store}>
        <RoleGuard roles={['Homeroom_Teacher']}>
          <div>Homeroom Content</div>
        </RoleGuard>
      </Provider>
    );

    expect(screen.getByText('Homeroom Content')).toBeInTheDocument();
  });

  it('should handle Admin role', () => {
    const adminUser = {
      _id: '123',
      name: 'Alice',
      lastname: 'Admin',
      email: 'alice@example.com',
      role: 'Admin',
    };
    const store = createMockStore(adminUser);

    render(
      <Provider store={store}>
        <RoleGuard roles={['Admin']}>
          <div>Admin Content</div>
        </RoleGuard>
      </Provider>
    );

    expect(screen.getByText('Admin Content')).toBeInTheDocument();
  });
});
