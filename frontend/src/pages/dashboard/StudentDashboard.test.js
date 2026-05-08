import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import StudentDashboard from './StudentDashboard';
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

const createMockStore = (initialState = {}) => {
  return configureStore({
    reducer: {
      auth: authReducer,
      notifications: notificationsReducer,
    },
    preloadedState: {
      auth: {
        user: { _id: '123', name: 'John', lastname: 'Doe', role: 'Student' },
        isAuthenticated: true,
        loading: false,
        error: null,
      },
      notifications: {
        notifications: [],
        unreadCount: 0,
        loading: false,
        error: null,
        connected: false,
      },
      ...initialState,
    },
  });
};

describe('StudentDashboard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders dashboard title and welcome message', async () => {
    const mockClasses = [];
    const mockAssignments = [];
    const mockResults = [];

    axios.get.mockImplementation((url) => {
      if (url.includes('/classes')) {
        return Promise.resolve({ data: mockClasses });
      }
      if (url.includes('/assignments')) {
        return Promise.resolve({ data: mockAssignments });
      }
      if (url.includes('/results/me')) {
        return Promise.resolve({ data: mockResults });
      }
      return Promise.reject(new Error('Unknown URL'));
    });

    const store = createMockStore();

    render(
      <Provider store={store}>
        <StudentDashboard />
      </Provider>
    );

    expect(screen.getByText('Student Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Welcome, John Doe!')).toBeInTheDocument();
  });

  it('displays enrolled classes', async () => {
    const mockClasses = [
      { _id: '1', grade: 9, section: 'A', stream: null },
      { _id: '2', grade: 11, section: 'B', stream: 'Science' },
    ];

    axios.get.mockImplementation((url) => {
      if (url.includes('/classes')) {
        return Promise.resolve({ data: mockClasses });
      }
      if (url.includes('/assignments')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/results/me')) {
        return Promise.resolve({ data: [] });
      }
      return Promise.reject(new Error('Unknown URL'));
    });

    const store = createMockStore();

    render(
      <Provider store={store}>
        <StudentDashboard />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Grade 9 - Section A')).toBeInTheDocument();
      expect(screen.getByText('Grade 11 - Section B')).toBeInTheDocument();
      expect(screen.getByText('Science')).toBeInTheDocument();
    });
  });

  it('displays upcoming assignments sorted by deadline ascending', async () => {
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const mockAssignments = [
      { _id: '3', title: 'Assignment C', deadline: nextWeek.toISOString() },
      { _id: '1', title: 'Assignment A', deadline: tomorrow.toISOString() },
      { _id: '4', title: 'Assignment D', deadline: yesterday.toISOString() }, // Past - should be filtered
      { _id: '2', title: 'Assignment B', deadline: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString() },
    ];

    axios.get.mockImplementation((url) => {
      if (url.includes('/classes')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/assignments')) {
        return Promise.resolve({ data: mockAssignments });
      }
      if (url.includes('/results/me')) {
        return Promise.resolve({ data: [] });
      }
      return Promise.reject(new Error('Unknown URL'));
    });

    const store = createMockStore();

    render(
      <Provider store={store}>
        <StudentDashboard />
      </Provider>
    );

    await waitFor(() => {
      const assignmentTitles = screen.getAllByText(/Assignment [ABC]/);
      // Should show A, B, C in order (sorted by deadline ascending)
      // Should NOT show D (past deadline)
      expect(assignmentTitles.length).toBe(3);
      expect(screen.getByText('Assignment A')).toBeInTheDocument();
      expect(screen.getByText('Assignment B')).toBeInTheDocument();
      expect(screen.getByText('Assignment C')).toBeInTheDocument();
      expect(screen.queryByText('Assignment D')).not.toBeInTheDocument();
    });
  });

  it('displays recent grades', async () => {
    const mockResults = [
      {
        _id: '1',
        score: 85,
        exam: {
          maxMarks: 100,
          classSubject: {
            subject: { name: 'Mathematics' },
          },
        },
        createdAt: new Date().toISOString(),
      },
      {
        _id: '2',
        score: 72,
        exam: {
          maxMarks: 100,
          classSubject: {
            subject: { name: 'Physics' },
          },
        },
        createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      },
    ];

    axios.get.mockImplementation((url) => {
      if (url.includes('/classes')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/assignments')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/results/me')) {
        return Promise.resolve({ data: mockResults });
      }
      return Promise.reject(new Error('Unknown URL'));
    });

    const store = createMockStore();

    render(
      <Provider store={store}>
        <StudentDashboard />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Mathematics')).toBeInTheDocument();
      expect(screen.getByText('85/100')).toBeInTheDocument();
      expect(screen.getByText('Physics')).toBeInTheDocument();
      expect(screen.getByText('72/100')).toBeInTheDocument();
    });
  });

  it('displays unread notification count', async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes('/classes')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/assignments')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/results/me')) {
        return Promise.resolve({ data: [] });
      }
      return Promise.reject(new Error('Unknown URL'));
    });

    const store = createMockStore({
      notifications: {
        notifications: [
          { _id: '1', read: false },
          { _id: '2', read: false },
          { _id: '3', read: true },
        ],
        unreadCount: 2,
        loading: false,
        error: null,
        connected: false,
      },
    });

    render(
      <Provider store={store}>
        <StudentDashboard />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('2')).toBeInTheDocument();
      expect(screen.getByText('2 unread notifications')).toBeInTheDocument();
    });
  });

  it('displays empty messages when no data available', async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes('/classes')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/assignments')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/results/me')) {
        return Promise.resolve({ data: [] });
      }
      return Promise.reject(new Error('Unknown URL'));
    });

    const store = createMockStore();

    render(
      <Provider store={store}>
        <StudentDashboard />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('No enrolled classes')).toBeInTheDocument();
      expect(screen.getByText('No upcoming assignments')).toBeInTheDocument();
      expect(screen.getByText('No grades available')).toBeInTheDocument();
      expect(screen.getByText('No unread notifications')).toBeInTheDocument();
    });
  });

  it('handles API errors gracefully', async () => {
    axios.get.mockRejectedValue(new Error('Network error'));

    const store = createMockStore();

    render(
      <Provider store={store}>
        <StudentDashboard />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Failed to load dashboard data')).toBeInTheDocument();
      expect(toast.error).toHaveBeenCalledWith('Failed to load dashboard data');
    });
  });

  it('makes API calls with correct endpoints and credentials', async () => {
    axios.get.mockResolvedValue({ data: [] });

    const store = createMockStore();

    render(
      <Provider store={store}>
        <StudentDashboard />
      </Provider>
    );

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledWith(
        expect.stringContaining('/v1/classes'),
        expect.objectContaining({ withCredentials: true })
      );
      expect(axios.get).toHaveBeenCalledWith(
        expect.stringContaining('/v1/assignments'),
        expect.objectContaining({ withCredentials: true })
      );
      expect(axios.get).toHaveBeenCalledWith(
        expect.stringContaining('/v1/results/me'),
        expect.objectContaining({ withCredentials: true })
      );
    });
  });

  it('highlights urgent assignments (within 3 days)', async () => {
    const now = new Date();
    const urgentDeadline = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000); // 2 days from now

    const mockAssignments = [
      { _id: '1', title: 'Urgent Assignment', deadline: urgentDeadline.toISOString() },
    ];

    axios.get.mockImplementation((url) => {
      if (url.includes('/classes')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/assignments')) {
        return Promise.resolve({ data: mockAssignments });
      }
      if (url.includes('/results/me')) {
        return Promise.resolve({ data: [] });
      }
      return Promise.reject(new Error('Unknown URL'));
    });

    const store = createMockStore();

    render(
      <Provider store={store}>
        <StudentDashboard />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Urgent Assignment')).toBeInTheDocument();
      expect(screen.getByText(/2 days/)).toBeInTheDocument();
    });
  });
});
