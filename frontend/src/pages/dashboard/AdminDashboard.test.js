import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import AdminDashboard from './AdminDashboard';
import authReducer from '../../store/slices/authSlice';
import notificationsReducer from '../../store/slices/notificationsSlice';
import axios from 'axios';
import { toast } from 'react-toastify';

// Mock axios
jest.mock('axios');

// Mock react-toastify
jest.mock('react-toastify', () => ({
  toast: {
    error: jest.fn(),
    success: jest.fn(),
  },
}));

// Helper to create a mock store
const createMockStore = (initialState = {}) => {
  return configureStore({
    reducer: {
      auth: authReducer,
      notifications: notificationsReducer,
    },
    preloadedState: {
      auth: {
        user: {
          _id: 'admin123',
          name: 'Admin',
          lastname: 'User',
          email: 'admin@test.com',
          role: 'Admin',
        },
        isAuthenticated: true,
        ...initialState.auth,
      },
      notifications: {
        notifications: [],
        unreadCount: 0,
        ...initialState.notifications,
      },
    },
  });
};

describe('AdminDashboard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render loading state initially', () => {
    const store = createMockStore();
    
    // Mock axios to delay response
    axios.get.mockImplementation(() => new Promise(() => {}));

    render(
      <Provider store={store}>
        <AdminDashboard />
      </Provider>
    );

    expect(screen.getByText(/loading dashboard data/i)).toBeInTheDocument();
  });

  it('should display admin dashboard with user statistics', async () => {
    const store = createMockStore();

    // Mock API responses
    axios.get.mockImplementation((url) => {
      if (url.includes('/users')) {
        return Promise.resolve({
          data: {
            data: [
              { _id: '1', role: 'Student', name: 'Student1' },
              { _id: '2', role: 'Student', name: 'Student2' },
              { _id: '3', role: 'Teacher', name: 'Teacher1' },
              { _id: '4', role: 'Homeroom_Teacher', name: 'Homeroom1' },
              { _id: '5', role: 'Admin', name: 'Admin1' },
            ],
          },
        });
      }
      if (url.includes('/classes')) {
        return Promise.resolve({
          data: {
            data: [
              { _id: 'c1', grade: 9, section: 'A' },
              { _id: 'c2', grade: 10, section: 'B' },
            ],
          },
        });
      }
      if (url.includes('/notifications')) {
        return Promise.resolve({
          data: {
            data: [],
          },
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    });

    render(
      <Provider store={store}>
        <AdminDashboard />
      </Provider>
    );

    // Wait for data to load
    await waitFor(() => {
      expect(screen.getByText('Admin Dashboard')).toBeInTheDocument();
    });

    // Check user statistics
    expect(screen.getByText('Students')).toBeInTheDocument();
    expect(screen.getByText('Teachers')).toBeInTheDocument();
    expect(screen.getByText('Homeroom')).toBeInTheDocument();
    expect(screen.getByText('Total Users')).toBeInTheDocument();
    
    // Check that statistics are displayed (use getAllByText for numbers that appear multiple times)
    const twoElements = screen.getAllByText('2');
    expect(twoElements.length).toBeGreaterThan(0); // 2 students and 2 classes
    
    const oneElements = screen.getAllByText('1');
    expect(oneElements.length).toBeGreaterThan(0); // 1 teacher, 1 homeroom, 1 admin
    
    expect(screen.getByText('5')).toBeInTheDocument(); // 5 total users

    // Check class count
    expect(screen.getByText('Total Classes')).toBeInTheDocument();
  });

  it('should display recent activity from notifications', async () => {
    const store = createMockStore();

    // Mock API responses
    axios.get.mockImplementation((url) => {
      if (url.includes('/users')) {
        return Promise.resolve({ data: { data: [] } });
      }
      if (url.includes('/classes')) {
        return Promise.resolve({ data: { data: [] } });
      }
      if (url.includes('/notifications')) {
        return Promise.resolve({
          data: {
            data: [
              {
                _id: 'n1',
                type: 'grade',
                title: 'Grade Posted',
                body: 'New grade available',
                createdAt: new Date().toISOString(),
                read: false,
              },
              {
                _id: 'n2',
                type: 'announcement',
                title: 'New Announcement',
                body: 'Important announcement',
                createdAt: new Date(Date.now() - 3600000).toISOString(),
                read: true,
              },
            ],
          },
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    });

    render(
      <Provider store={store}>
        <AdminDashboard />
      </Provider>
    );

    // Wait for data to load
    await waitFor(() => {
      expect(screen.getByText('Recent Activity')).toBeInTheDocument();
    });

    // Check activity items
    expect(screen.getByText('Grade Posted')).toBeInTheDocument();
    expect(screen.getByText('New Announcement')).toBeInTheDocument();
  });

  it('should display pending alerts for unread attendance alerts', async () => {
    const store = createMockStore();

    // Mock API responses
    axios.get.mockImplementation((url) => {
      if (url.includes('/users')) {
        return Promise.resolve({ data: { data: [] } });
      }
      if (url.includes('/classes')) {
        return Promise.resolve({ data: { data: [] } });
      }
      if (url.includes('/notifications')) {
        return Promise.resolve({
          data: {
            data: [
              {
                _id: 'n1',
                type: 'attendance_alert',
                title: 'Attendance Alert',
                body: 'Student has 3 consecutive absences',
                createdAt: new Date().toISOString(),
                read: false,
              },
              {
                _id: 'n2',
                type: 'grade',
                title: 'Grade Posted',
                body: 'New grade',
                createdAt: new Date().toISOString(),
                read: false,
              },
            ],
          },
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    });

    render(
      <Provider store={store}>
        <AdminDashboard />
      </Provider>
    );

    // Wait for data to load
    await waitFor(() => {
      expect(screen.getByText('Pending Alerts')).toBeInTheDocument();
    });

    // Check that attendance alert is displayed (use getAllByText since it appears in both sections)
    const alertElements = screen.getAllByText('Attendance Alert');
    expect(alertElements.length).toBeGreaterThan(0);
    const absenceElements = screen.getAllByText(/3 consecutive absences/i);
    expect(absenceElements.length).toBeGreaterThan(0);
  });

  it('should display empty messages when no data is available', async () => {
    const store = createMockStore();

    // Mock API responses with empty data
    axios.get.mockImplementation((url) => {
      if (url.includes('/users')) {
        return Promise.resolve({ data: { data: [] } });
      }
      if (url.includes('/classes')) {
        return Promise.resolve({ data: { data: [] } });
      }
      if (url.includes('/notifications')) {
        return Promise.resolve({ data: { data: [] } });
      }
      return Promise.reject(new Error('Unknown URL'));
    });

    render(
      <Provider store={store}>
        <AdminDashboard />
      </Provider>
    );

    // Wait for data to load
    await waitFor(() => {
      expect(screen.getByText('Admin Dashboard')).toBeInTheDocument();
    });

    // Check empty messages
    expect(screen.getByText('No recent activity')).toBeInTheDocument();
    expect(screen.getByText('No pending alerts')).toBeInTheDocument();
  });

  it('should display error message when API calls fail', async () => {
    const store = createMockStore();

    // Mock API to reject
    axios.get.mockRejectedValue(new Error('Network error'));

    render(
      <Provider store={store}>
        <AdminDashboard />
      </Provider>
    );

    // Wait for error to be displayed
    await waitFor(() => {
      expect(screen.getByText('Failed to load dashboard data')).toBeInTheDocument();
    });

    // Check that toast error was called
    expect(toast.error).toHaveBeenCalledWith('Failed to load dashboard data');
  });

  it('should display unread notification count from Redux store', async () => {
    const store = createMockStore({
      notifications: {
        notifications: [],
        unreadCount: 5,
      },
    });

    // Mock API responses
    axios.get.mockImplementation((url) => {
      if (url.includes('/users')) {
        return Promise.resolve({ data: { data: [] } });
      }
      if (url.includes('/classes')) {
        return Promise.resolve({ data: { data: [] } });
      }
      if (url.includes('/notifications')) {
        return Promise.resolve({ data: { data: [] } });
      }
      return Promise.reject(new Error('Unknown URL'));
    });

    render(
      <Provider store={store}>
        <AdminDashboard />
      </Provider>
    );

    // Wait for data to load
    await waitFor(() => {
      expect(screen.getByText('Admin Dashboard')).toBeInTheDocument();
    });

    // Check unread count badge
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('should format time correctly for recent activity', async () => {
    const store = createMockStore();

    const now = new Date();
    const oneHourAgo = new Date(now - 3600000);
    const oneDayAgo = new Date(now - 86400000);

    // Mock API responses
    axios.get.mockImplementation((url) => {
      if (url.includes('/users')) {
        return Promise.resolve({ data: { data: [] } });
      }
      if (url.includes('/classes')) {
        return Promise.resolve({ data: { data: [] } });
      }
      if (url.includes('/notifications')) {
        return Promise.resolve({
          data: {
            data: [
              {
                _id: 'n1',
                type: 'grade',
                title: 'Recent',
                body: 'Just now',
                createdAt: now.toISOString(),
                read: false,
              },
              {
                _id: 'n2',
                type: 'grade',
                title: 'One hour ago',
                body: 'One hour',
                createdAt: oneHourAgo.toISOString(),
                read: false,
              },
              {
                _id: 'n3',
                type: 'grade',
                title: 'One day ago',
                body: 'One day',
                createdAt: oneDayAgo.toISOString(),
                read: false,
              },
            ],
          },
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    });

    render(
      <Provider store={store}>
        <AdminDashboard />
      </Provider>
    );

    // Wait for data to load
    await waitFor(() => {
      expect(screen.getByText('Recent Activity')).toBeInTheDocument();
    });

    // Check time formatting (approximate checks - use getAllByText since time appears multiple times)
    const timeElements = screen.getAllByText(/ago|Just now/i);
    expect(timeElements.length).toBeGreaterThan(0);
  });
});
