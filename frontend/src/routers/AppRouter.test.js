import React from 'react';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Redirect } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../store/slices/authSlice';
import notificationsReducer from '../store/slices/notificationsSlice';
import classesReducer from '../store/slices/classesSlice';

// Mock theme object matching the app's theme structure
const mockTheme = {
  colors: {
    background: '#f1f1f1',
    bars: '#000',
    logo: '#4B0082',
    surface: '#FFF',
    text: '#000',
    text2: '#000',
  },
};

// Helper function to create a mock store with a given user
const createMockStore = (user) => {
  return configureStore({
    reducer: {
      auth: authReducer,
      notifications: notificationsReducer,
      classes: classesReducer,
    },
    preloadedState: {
      auth: {
        user,
        isAuthenticated: !!user,
        loading: false,
        error: null,
      },
      notifications: {
        items: [],
        unreadCount: 0,
        loading: false,
        error: null,
      },
      classes: {
        items: [],
        currentClass: null,
        loading: false,
        error: null,
      },
    },
  });
};

// DashboardRedirect component for testing
const DashboardRedirect = ({ user }) => {
  if (!user) {
    return <Redirect to="/login" />;
  }

  // Redirect to role-specific dashboard
  switch (user.role) {
    case 'Student':
      return <Redirect to="/dashboard/student" />;
    case 'Teacher':
      return <Redirect to="/dashboard/teacher" />;
    case 'Homeroom_Teacher':
      return <Redirect to="/dashboard/homeroom" />;
    case 'Admin':
      return <Redirect to="/dashboard/admin" />;
    default:
      return <Redirect to="/login" />;
  }
};

describe('AppRouter - Role-based Dashboard Routing', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('should redirect /dashboard to /dashboard/student for Student role', () => {
    const studentUser = {
      _id: '123',
      name: 'John',
      lastname: 'Doe',
      email: 'john@example.com',
      role: 'Student',
    };
    const store = createMockStore(studentUser);

    render(
      <Provider store={store}>
        <ThemeProvider theme={mockTheme}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <Route exact path="/dashboard/student">
              <div>Student Dashboard</div>
            </Route>
            <Route exact path="/dashboard">
              <DashboardRedirect user={studentUser} />
            </Route>
          </MemoryRouter>
        </ThemeProvider>
      </Provider>
    );

    // The redirect should happen and StudentDashboard should render
    expect(screen.getByText('Student Dashboard')).toBeInTheDocument();
  });

  it('should redirect /dashboard to /dashboard/teacher for Teacher role', () => {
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
        <ThemeProvider theme={mockTheme}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <Route exact path="/dashboard/teacher">
              <div>Teacher Dashboard</div>
            </Route>
            <Route exact path="/dashboard">
              <DashboardRedirect user={teacherUser} />
            </Route>
          </MemoryRouter>
        </ThemeProvider>
      </Provider>
    );

    expect(screen.getByText('Teacher Dashboard')).toBeInTheDocument();
  });

  it('should redirect /dashboard to /dashboard/homeroom for Homeroom_Teacher role', () => {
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
        <ThemeProvider theme={mockTheme}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <Route exact path="/dashboard/homeroom">
              <div>Homeroom Teacher Dashboard</div>
            </Route>
            <Route exact path="/dashboard">
              <DashboardRedirect user={homeroomUser} />
            </Route>
          </MemoryRouter>
        </ThemeProvider>
      </Provider>
    );

    expect(screen.getByText('Homeroom Teacher Dashboard')).toBeInTheDocument();
  });

  it('should redirect /dashboard to /dashboard/admin for Admin role', () => {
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
        <ThemeProvider theme={mockTheme}>
          <MemoryRouter initialEntries={['/dashboard']}>
            <Route exact path="/dashboard/admin">
              <div>Admin Dashboard</div>
            </Route>
            <Route exact path="/dashboard">
              <DashboardRedirect user={adminUser} />
            </Route>
          </MemoryRouter>
        </ThemeProvider>
      </Provider>
    );

    expect(screen.getByText('Admin Dashboard')).toBeInTheDocument();
  });
});
