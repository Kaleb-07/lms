import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { BrowserRouter } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from 'axios';
import TeacherDashboard from './TeacherDashboard';
import authReducer from '../../store/slices/authSlice';
import notificationsReducer from '../../store/slices/notificationsSlice';
import classesReducer from '../../store/slices/classesSlice';

// Mock axios
jest.mock('axios');

// Mock react-toastify
jest.mock('react-toastify', () => ({
  toast: {
    error: jest.fn(),
    success: jest.fn(),
  },
}));

// Helper function to create a mock store
const createMockStore = (initialState = {}) => {
  return configureStore({
    reducer: {
      auth: authReducer,
      notifications: notificationsReducer,
      classes: classesReducer,
    },
    preloadedState: {
      auth: {
        user: {
          _id: 'teacher123',
          name: 'John',
          lastname: 'Doe',
          email: 'john.doe@school.com',
          role: 'Teacher',
        },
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
      classes: {
        classes: [],
        selectedClass: null,
        loading: false,
        error: null,
      },
      ...initialState,
    },
  });
};

// Helper function to render with providers
const renderWithProviders = (component, store) => {
  return render(
    <Provider store={store}>
      <BrowserRouter>
        {component}
      </BrowserRouter>
    </Provider>
  );
};

describe('TeacherDashboard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering and Layout', () => {
    it('should render the dashboard with correct title and greeting', async () => {
      const store = createMockStore();
      
      axios.get.mockResolvedValue({ data: [] });

      renderWithProviders(<TeacherDashboard />, store);

      expect(screen.getByText('Teacher Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Welcome, John Doe!')).toBeInTheDocument();
    });

    it('should render all four dashboard cards', async () => {
      const store = createMockStore();
      
      axios.get.mockResolvedValue({ data: [] });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        expect(screen.getByText('My Classes')).toBeInTheDocument();
        expect(screen.getByText('Pending Submissions')).toBeInTheDocument();
        expect(screen.getByText("Today's Attendance")).toBeInTheDocument();
        expect(screen.getByText('Notifications')).toBeInTheDocument();
      });
    });

    it('should display loading message while fetching data', () => {
      const store = createMockStore();
      
      axios.get.mockImplementation(() => new Promise(() => {})); // Never resolves

      renderWithProviders(<TeacherDashboard />, store);

      expect(screen.getByText('Loading dashboard data...')).toBeInTheDocument();
    });
  });

  describe('Assigned Classes Display (Requirement 11.2)', () => {
    it('should display assigned classes with correct information', async () => {
      const store = createMockStore();
      
      const mockClasses = [
        {
          _id: 'class1',
          grade: 10,
          section: 'A',
          stream: 'Science',
          students: ['student1', 'student2', 'student3'],
        },
        {
          _id: 'class2',
          grade: 11,
          section: 'B',
          stream: 'Social Studies',
          students: ['student4', 'student5'],
        },
      ];

      axios.get.mockImplementation((url) => {
        if (url.includes('/classes')) {
          return Promise.resolve({ data: mockClasses });
        }
        if (url.includes('/submissions')) {
          return Promise.resolve({ data: [] });
        }
        if (url.includes('/attendance')) {
          return Promise.resolve({ data: [] });
        }
        return Promise.resolve({ data: [] });
      });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        expect(screen.getByText('Grade 10 - Section A')).toBeInTheDocument();
        expect(screen.getByText('Science • 3 students')).toBeInTheDocument();
        expect(screen.getByText('Grade 11 - Section B')).toBeInTheDocument();
        expect(screen.getByText('Social Studies • 2 students')).toBeInTheDocument();
      });
    });

    it('should display empty message when no classes assigned', async () => {
      const store = createMockStore();
      
      axios.get.mockResolvedValue({ data: [] });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        expect(screen.getByText('No assigned classes')).toBeInTheDocument();
      });
    });

    it('should handle classes without stream', async () => {
      const store = createMockStore();
      
      const mockClasses = [
        {
          _id: 'class1',
          grade: 9,
          section: 'A',
          students: ['student1'],
        },
      ];

      axios.get.mockImplementation((url) => {
        if (url.includes('/classes')) {
          return Promise.resolve({ data: mockClasses });
        }
        return Promise.resolve({ data: [] });
      });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        expect(screen.getByText('Grade 9 - Section A')).toBeInTheDocument();
        expect(screen.getByText('1 students')).toBeInTheDocument();
      });
    });
  });

  describe('Pending Submissions Display (Requirement 11.2)', () => {
    it('should display pending submissions to grade', async () => {
      const store = createMockStore();
      
      const mockSubmissions = [
        {
          _id: 'sub1',
          assignment: { _id: 'assign1', title: 'Math Homework 1' },
          student: { _id: 'student1', name: 'Alice', lastname: 'Smith' },
          submittedAt: new Date().toISOString(),
          grade: null,
        },
        {
          _id: 'sub2',
          assignment: { _id: 'assign2', title: 'Physics Lab Report' },
          student: { _id: 'student2', name: 'Bob', lastname: 'Johnson' },
          submittedAt: new Date(Date.now() - 86400000).toISOString(), // Yesterday
          grade: undefined,
        },
      ];

      axios.get.mockImplementation((url) => {
        if (url.includes('/submissions')) {
          return Promise.resolve({ data: mockSubmissions });
        }
        return Promise.resolve({ data: [] });
      });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        expect(screen.getByText('Math Homework 1')).toBeInTheDocument();
        expect(screen.getByText('By: Alice Smith')).toBeInTheDocument();
        expect(screen.getByText('Physics Lab Report')).toBeInTheDocument();
        expect(screen.getByText('By: Bob Johnson')).toBeInTheDocument();
      });
    });

    it('should filter out graded submissions', async () => {
      const store = createMockStore();
      
      const mockSubmissions = [
        {
          _id: 'sub1',
          assignment: { _id: 'assign1', title: 'Graded Assignment' },
          student: { _id: 'student1', name: 'Alice', lastname: 'Smith' },
          submittedAt: new Date().toISOString(),
          grade: 85,
        },
        {
          _id: 'sub2',
          assignment: { _id: 'assign2', title: 'Pending Assignment' },
          student: { _id: 'student2', name: 'Bob', lastname: 'Johnson' },
          submittedAt: new Date().toISOString(),
          grade: null,
        },
      ];

      axios.get.mockImplementation((url) => {
        if (url.includes('/submissions')) {
          return Promise.resolve({ data: mockSubmissions });
        }
        return Promise.resolve({ data: [] });
      });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        expect(screen.queryByText('Graded Assignment')).not.toBeInTheDocument();
        expect(screen.getByText('Pending Assignment')).toBeInTheDocument();
      });
    });

    it('should display empty message when no pending submissions', async () => {
      const store = createMockStore();
      
      axios.get.mockImplementation((url) => {
        if (url.includes('/submissions')) {
          return Promise.resolve({ data: [] });
        }
        return Promise.resolve({ data: [] });
      });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        expect(screen.getByText('No pending submissions')).toBeInTheDocument();
      });
    });

    it('should sort pending submissions by oldest first', async () => {
      const store = createMockStore();
      
      const mockSubmissions = [
        {
          _id: 'sub1',
          assignment: { _id: 'assign1', title: 'Recent Submission' },
          student: { _id: 'student1', name: 'Alice', lastname: 'Smith' },
          submittedAt: new Date().toISOString(),
          grade: null,
        },
        {
          _id: 'sub2',
          assignment: { _id: 'assign2', title: 'Old Submission' },
          student: { _id: 'student2', name: 'Bob', lastname: 'Johnson' },
          submittedAt: new Date(Date.now() - 172800000).toISOString(), // 2 days ago
          grade: null,
        },
      ];

      axios.get.mockImplementation((url) => {
        if (url.includes('/submissions')) {
          return Promise.resolve({ data: mockSubmissions });
        }
        return Promise.resolve({ data: [] });
      });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        expect(screen.getByText('Old Submission')).toBeInTheDocument();
        expect(screen.getByText('Recent Submission')).toBeInTheDocument();
      });

      // Verify order by checking list items
      const listItems = screen.getAllByRole('listitem');
      const submissionItems = listItems.filter(item => 
        item.textContent.includes('Old Submission') || item.textContent.includes('Recent Submission')
      );
      
      // Old submission should appear before recent submission
      expect(submissionItems[0].textContent).toContain('Old Submission');
      expect(submissionItems[1].textContent).toContain('Recent Submission');
    });
  });

  describe("Today's Attendance Display (Requirement 11.2)", () => {
    it('should display today\'s attendance status for classes', async () => {
      const store = createMockStore();
      
      const mockClasses = [
        { _id: 'class1', grade: 10, section: 'A', students: [] },
      ];

      const mockAttendance = [
        { _id: 'att1', status: 'Present', student: 'student1' },
        { _id: 'att2', status: 'Present', student: 'student2' },
        { _id: 'att3', status: 'Absent', student: 'student3' },
        { _id: 'att4', status: 'Late', student: 'student4' },
      ];

      axios.get.mockImplementation((url) => {
        if (url.includes('/classes')) {
          return Promise.resolve({ data: mockClasses });
        }
        if (url.includes('/submissions')) {
          return Promise.resolve({ data: [] });
        }
        if (url.includes('/attendance')) {
          return Promise.resolve({ data: mockAttendance });
        }
        return Promise.resolve({ data: [] });
      });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        // Use getAllByText since the class name appears in both sections
        const classNames = screen.getAllByText(/Grade 10 - Section A/);
        expect(classNames.length).toBeGreaterThan(0);
        expect(screen.getByText('P: 2')).toBeInTheDocument();
        expect(screen.getByText('A: 1')).toBeInTheDocument();
        expect(screen.getByText('L: 1')).toBeInTheDocument();
      });
    });

    it('should display empty message when no attendance recorded today', async () => {
      const store = createMockStore();
      
      const mockClasses = [
        { _id: 'class1', grade: 10, section: 'A', students: [] },
      ];

      axios.get.mockImplementation((url) => {
        if (url.includes('/classes')) {
          return Promise.resolve({ data: mockClasses });
        }
        if (url.includes('/attendance')) {
          return Promise.resolve({ data: [] });
        }
        return Promise.resolve({ data: [] });
      });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        expect(screen.getByText('No attendance recorded today')).toBeInTheDocument();
      });
    });

    it('should handle attendance fetch errors gracefully', async () => {
      const store = createMockStore();
      
      const mockClasses = [
        { _id: 'class1', grade: 10, section: 'A', students: [] },
      ];

      axios.get.mockImplementation((url) => {
        if (url.includes('/classes')) {
          return Promise.resolve({ data: mockClasses });
        }
        if (url.includes('/submissions')) {
          return Promise.resolve({ data: [] });
        }
        if (url.includes('/attendance')) {
          return Promise.reject(new Error('Attendance fetch failed'));
        }
        return Promise.resolve({ data: [] });
      });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        // Should not crash and should show empty message
        expect(screen.getByText('No attendance recorded today')).toBeInTheDocument();
      });
    });
  });

  describe('Notifications Display (Requirement 11.2)', () => {
    it('should display unread notification count', async () => {
      const store = createMockStore({
        notifications: {
          notifications: [],
          unreadCount: 5,
          loading: false,
          error: null,
          connected: false,
        },
      });
      
      axios.get.mockResolvedValue({ data: [] });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        expect(screen.getByText('5')).toBeInTheDocument();
        expect(screen.getByText('5 unread notifications')).toBeInTheDocument();
      });
    });

    it('should display correct message for zero notifications', async () => {
      const store = createMockStore({
        notifications: {
          notifications: [],
          unreadCount: 0,
          loading: false,
          error: null,
          connected: false,
        },
      });
      
      axios.get.mockResolvedValue({ data: [] });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        expect(screen.getByText('No unread notifications')).toBeInTheDocument();
      });
    });

    it('should display correct message for one notification', async () => {
      const store = createMockStore({
        notifications: {
          notifications: [],
          unreadCount: 1,
          loading: false,
          error: null,
          connected: false,
        },
      });
      
      axios.get.mockResolvedValue({ data: [] });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        expect(screen.getByText('1 unread notification')).toBeInTheDocument();
      });
    });
  });

  describe('Error Handling', () => {
    it('should display error message when API calls fail', async () => {
      const store = createMockStore();
      
      axios.get.mockRejectedValue(new Error('Network error'));

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        expect(screen.getByText('Failed to load dashboard data')).toBeInTheDocument();
        expect(toast.error).toHaveBeenCalledWith('Failed to load dashboard data');
      });
    });

    it('should handle partial API failures gracefully', async () => {
      const store = createMockStore();
      
      axios.get.mockImplementation((url) => {
        if (url.includes('/classes')) {
          return Promise.resolve({ data: [] });
        }
        if (url.includes('/submissions')) {
          return Promise.reject(new Error('Submissions fetch failed'));
        }
        return Promise.resolve({ data: [] });
      });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        expect(screen.getByText('Failed to load dashboard data')).toBeInTheDocument();
      });
    });
  });

  describe('Mobile Responsiveness (Requirement 11.5)', () => {
    it('should render with responsive grid layout', async () => {
      const store = createMockStore();
      
      axios.get.mockResolvedValue({ data: [] });

      const { container } = renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        // Check that the grid container exists by looking for the styled component
        const gridElements = container.querySelectorAll('[class*="huLkTJ"]');
        expect(gridElements.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Data Fetching', () => {
    it('should fetch all required data in parallel', async () => {
      const store = createMockStore();
      
      axios.get.mockResolvedValue({ data: [] });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        // Should call classes and submissions endpoints
        expect(axios.get).toHaveBeenCalledWith(
          expect.stringContaining('/classes'),
          expect.any(Object)
        );
        expect(axios.get).toHaveBeenCalledWith(
          expect.stringContaining('/submissions'),
          expect.any(Object)
        );
      });
    });

    it('should include credentials in all API calls', async () => {
      const store = createMockStore();
      
      axios.get.mockResolvedValue({ data: [] });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        const calls = axios.get.mock.calls;
        calls.forEach(call => {
          expect(call[1]).toEqual(expect.objectContaining({
            withCredentials: true,
          }));
        });
      });
    });

    it('should fetch today\'s attendance with correct date format', async () => {
      const store = createMockStore();
      
      const mockClasses = [
        { _id: 'class1', grade: 10, section: 'A', students: [] },
      ];

      axios.get.mockImplementation((url) => {
        if (url.includes('/classes')) {
          return Promise.resolve({ data: mockClasses });
        }
        return Promise.resolve({ data: [] });
      });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        const todayStr = new Date().toISOString().split('T')[0];
        expect(axios.get).toHaveBeenCalledWith(
          expect.stringContaining(`startDate=${todayStr}&endDate=${todayStr}`),
          expect.any(Object)
        );
      });
    });
  });

  describe('Date Formatting', () => {
    it('should format submission date as "Today" for today\'s submissions', async () => {
      const store = createMockStore();
      
      const mockSubmissions = [
        {
          _id: 'sub1',
          assignment: { _id: 'assign1', title: 'Today Assignment' },
          student: { _id: 'student1', name: 'Alice', lastname: 'Smith' },
          submittedAt: new Date().toISOString(),
          grade: null,
        },
      ];

      axios.get.mockImplementation((url) => {
        if (url.includes('/submissions')) {
          return Promise.resolve({ data: mockSubmissions });
        }
        return Promise.resolve({ data: [] });
      });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        // Look for the specific submission date text
        expect(screen.getByText(/Submitted:.*\(Today\)/)).toBeInTheDocument();
      });
    });

    it('should format submission date as "Yesterday" for yesterday\'s submissions', async () => {
      const store = createMockStore();
      
      const yesterday = new Date(Date.now() - 86400000);
      const mockSubmissions = [
        {
          _id: 'sub1',
          assignment: { _id: 'assign1', title: 'Yesterday Assignment' },
          student: { _id: 'student1', name: 'Alice', lastname: 'Smith' },
          submittedAt: yesterday.toISOString(),
          grade: null,
        },
      ];

      axios.get.mockImplementation((url) => {
        if (url.includes('/submissions')) {
          return Promise.resolve({ data: mockSubmissions });
        }
        return Promise.resolve({ data: [] });
      });

      renderWithProviders(<TeacherDashboard />, store);

      await waitFor(() => {
        // Look for the specific submission date text
        expect(screen.getByText(/Submitted:.*\(Yesterday\)/)).toBeInTheDocument();
      });
    });
  });
});
