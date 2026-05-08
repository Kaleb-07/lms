import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { BrowserRouter } from 'react-router-dom';
import axios from 'axios';
import HomeroomDashboard from './HomeroomDashboard';
import authReducer from '../../store/slices/authSlice';
import notificationsReducer from '../../store/slices/notificationsSlice';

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
        user: {
          _id: 'homeroom-teacher-1',
          name: 'John',
          lastname: 'Doe',
          email: 'homeroom@test.com',
          role: 'Homeroom_Teacher',
        },
        isAuthenticated: true,
        ...initialState.auth,
      },
      notifications: {
        notifications: [],
        unreadCount: 3,
        ...initialState.notifications,
      },
    },
  });
};

const renderWithProviders = (component, store) => {
  return render(
    <Provider store={store}>
      <BrowserRouter>
        {component}
      </BrowserRouter>
    </Provider>
  );
};

describe('HomeroomDashboard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const mockHomeroomClass = {
    _id: 'class-1',
    grade: 10,
    section: 'A',
    stream: 'Science',
    homeroomTeacher: 'homeroom-teacher-1',
    students: ['student-1', 'student-2', 'student-3'],
  };

  const mockClasses = [
    mockHomeroomClass,
    {
      _id: 'class-2',
      grade: 10,
      section: 'B',
      stream: 'Social Studies',
      students: ['student-4', 'student-5'],
    },
  ];

  const mockSubmissions = [
    {
      _id: 'sub-1',
      assignment: { _id: 'assign-1', title: 'Math Homework' },
      student: { _id: 'student-1', name: 'Alice', lastname: 'Smith' },
      submittedAt: new Date().toISOString(),
      grade: null,
    },
  ];

  const mockAttendanceRecords = [
    { _id: 'att-1', status: 'Present', date: new Date().toISOString() },
    { _id: 'att-2', status: 'Present', date: new Date().toISOString() },
    { _id: 'att-3', status: 'Absent', date: new Date().toISOString() },
    { _id: 'att-4', status: 'Late', date: new Date().toISOString() },
  ];

  const mockHomeroomResults = [
    {
      student: { _id: 'student-1', name: 'Alice', lastname: 'Smith' },
      gpa: 3.8,
    },
    {
      student: { _id: 'student-2', name: 'Bob', lastname: 'Johnson' },
      gpa: 3.5,
    },
    {
      student: { _id: 'student-3', name: 'Charlie', lastname: 'Brown' },
      gpa: 2.9,
    },
  ];

  it('should render loading state initially', () => {
    const store = createMockStore();
    
    // Mock axios to delay response
    axios.get.mockImplementation(() => new Promise(() => {}));

    renderWithProviders(<HomeroomDashboard />, store);

    expect(screen.getByText(/loading dashboard data/i)).toBeInTheDocument();
  });

  it('should render homeroom teacher dashboard with all sections', async () => {
    const store = createMockStore();
    
    const today = new Date().toISOString().split('T')[0];

    // Mock API responses
    axios.get.mockImplementation((url) => {
      if (url.includes('/v1/classes')) {
        return Promise.resolve({ data: mockClasses });
      }
      if (url.includes('/v1/submissions')) {
        return Promise.resolve({ data: mockSubmissions });
      }
      if (url.includes('/v1/attendance/class/') && url.includes(`startDate=${today}`)) {
        return Promise.resolve({ data: mockAttendanceRecords });
      }
      if (url.includes('/v1/results/class/')) {
        return Promise.resolve({ data: mockHomeroomResults });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithProviders(<HomeroomDashboard />, store);

    await waitFor(() => {
      expect(screen.getByText(/homeroom teacher dashboard/i)).toBeInTheDocument();
    });

    // Check header
    expect(screen.getByText(/welcome, john doe!/i)).toBeInTheDocument();
    expect(screen.getByText(/homeroom class: grade 10 - section a \(science\)/i)).toBeInTheDocument();

    // Check standard teacher sections
    expect(screen.getByText(/my classes/i)).toBeInTheDocument();
    expect(screen.getByText(/pending submissions/i)).toBeInTheDocument();
    expect(screen.getByText(/today's attendance/i)).toBeInTheDocument();
    expect(screen.getByText(/notifications/i)).toBeInTheDocument();

    // Check homeroom-specific sections
    expect(screen.getByText(/class attendance overview/i)).toBeInTheDocument();
    expect(screen.getByText(/class gpa summary/i)).toBeInTheDocument();
  });

  it('should display class attendance overview with correct statistics', async () => {
    const store = createMockStore();

    // Mock 30 days of attendance data
    const mockThirtyDaysAttendance = [
      ...Array(20).fill({ status: 'Present' }),
      ...Array(5).fill({ status: 'Absent' }),
      ...Array(3).fill({ status: 'Late' }),
    ].map((record, index) => ({ _id: `att-${index}`, ...record }));

    axios.get.mockImplementation((url) => {
      if (url.includes('/v1/classes')) {
        return Promise.resolve({ data: mockClasses });
      }
      if (url.includes('/v1/submissions')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/v1/attendance/class/') && url.includes('startDate=')) {
        // For 30-day overview
        if (!url.includes(new Date().toISOString().split('T')[0])) {
          return Promise.resolve({ data: mockThirtyDaysAttendance });
        }
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/v1/results/class/')) {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithProviders(<HomeroomDashboard />, store);

    await waitFor(() => {
      expect(screen.getByText(/class attendance overview/i)).toBeInTheDocument();
    });

    // Check attendance statistics
    expect(screen.getByText('71.4%')).toBeInTheDocument(); // Attendance rate (20/28)
    expect(screen.getByText('20')).toBeInTheDocument(); // Present count
    expect(screen.getByText('5')).toBeInTheDocument(); // Absent count
    expect(screen.getByText('3')).toBeInTheDocument(); // Late count
  });

  it('should display class GPA summary sorted by GPA descending', async () => {
    const store = createMockStore();

    axios.get.mockImplementation((url) => {
      if (url.includes('/v1/classes')) {
        return Promise.resolve({ data: mockClasses });
      }
      if (url.includes('/v1/submissions')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/v1/attendance/class/')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/v1/results/class/')) {
        return Promise.resolve({ data: mockHomeroomResults });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithProviders(<HomeroomDashboard />, store);

    await waitFor(() => {
      expect(screen.getByText(/class gpa summary/i)).toBeInTheDocument();
    });

    // Check students are displayed in order
    expect(screen.getByText(/1\. alice smith/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. bob johnson/i)).toBeInTheDocument();
    expect(screen.getByText(/3\. charlie brown/i)).toBeInTheDocument();

    // Check GPA values
    expect(screen.getByText('3.80')).toBeInTheDocument();
    expect(screen.getByText('3.50')).toBeInTheDocument();
    expect(screen.getByText('2.90')).toBeInTheDocument();
  });

  it('should display pending submissions', async () => {
    const store = createMockStore();

    axios.get.mockImplementation((url) => {
      if (url.includes('/v1/classes')) {
        return Promise.resolve({ data: mockClasses });
      }
      if (url.includes('/v1/submissions')) {
        return Promise.resolve({ data: mockSubmissions });
      }
      if (url.includes('/v1/attendance/class/')) {
        return Promise.resolve({ data: [] });
      }
      if (url.includes('/v1/results/class/')) {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithProviders(<HomeroomDashboard />, store);

    await waitFor(() => {
      expect(screen.getByText(/pending submissions/i)).toBeInTheDocument();
    });

    expect(screen.getByText('Math Homework')).toBeInTheDocument();
    expect(screen.getByText(/by: alice smith/i)).toBeInTheDocument();
  });

  it('should display unread notification count', async () => {
    const store = createMockStore({
      notifications: {
        notifications: [],
        unreadCount: 5,
      },
    });

    axios.get.mockImplementation((url) => {
      if (url.includes('/v1/classes')) {
        return Promise.resolve({ data: mockClasses });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithProviders(<HomeroomDashboard />, store);

    await waitFor(() => {
      expect(screen.getByText(/5 unread notifications/i)).toBeInTheDocument();
    });

    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('should handle error when fetching dashboard data', async () => {
    const store = createMockStore();

    axios.get.mockRejectedValue(new Error('Network error'));

    renderWithProviders(<HomeroomDashboard />, store);

    await waitFor(() => {
      expect(screen.getByText(/failed to load dashboard data/i)).toBeInTheDocument();
    });
  });

  it('should display empty messages when no data is available', async () => {
    const store = createMockStore();

    axios.get.mockImplementation(() => Promise.resolve({ data: [] }));

    renderWithProviders(<HomeroomDashboard />, store);

    await waitFor(() => {
      expect(screen.getByText(/no assigned classes/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/no pending submissions/i)).toBeInTheDocument();
    expect(screen.getByText(/no attendance recorded today/i)).toBeInTheDocument();
  });

  it('should not display homeroom sections when user is not a homeroom teacher', async () => {
    const store = createMockStore();

    // Mock classes without homeroom assignment
    const classesWithoutHomeroom = [
      {
        _id: 'class-2',
        grade: 10,
        section: 'B',
        stream: 'Social Studies',
        homeroomTeacher: 'different-teacher-id',
        students: ['student-4', 'student-5'],
      },
    ];

    axios.get.mockImplementation((url) => {
      if (url.includes('/v1/classes')) {
        return Promise.resolve({ data: classesWithoutHomeroom });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithProviders(<HomeroomDashboard />, store);

    await waitFor(() => {
      expect(screen.getByText(/homeroom teacher dashboard/i)).toBeInTheDocument();
    });

    // Should not display homeroom-specific sections
    expect(screen.queryByText(/class attendance overview/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/class gpa summary/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/homeroom class:/i)).not.toBeInTheDocument();
  });

  it('should format submitted dates correctly', async () => {
    const store = createMockStore();

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const submissionsWithDates = [
      {
        _id: 'sub-1',
        assignment: { _id: 'assign-1', title: 'Assignment 1' },
        student: { _id: 'student-1', name: 'Alice', lastname: 'Smith' },
        submittedAt: new Date().toISOString(),
        grade: null,
      },
      {
        _id: 'sub-2',
        assignment: { _id: 'assign-2', title: 'Assignment 2' },
        student: { _id: 'student-2', name: 'Bob', lastname: 'Johnson' },
        submittedAt: yesterday.toISOString(),
        grade: null,
      },
    ];

    axios.get.mockImplementation((url) => {
      if (url.includes('/v1/classes')) {
        return Promise.resolve({ data: mockClasses });
      }
      if (url.includes('/v1/submissions')) {
        return Promise.resolve({ data: submissionsWithDates });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithProviders(<HomeroomDashboard />, store);

    await waitFor(() => {
      expect(screen.getByText(/\(today\)/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/\(yesterday\)/i)).toBeInTheDocument();
  });
});
