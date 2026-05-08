/**
 * ReportCardDownload Component Tests
 * Tests for report card download functionality
 */

import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import axios from 'axios';
import ReportCardDownload from './ReportCardDownload';
import authReducer from '../../store/slices/authSlice';
import { toast } from 'react-toastify';

// Mock axios
jest.mock('axios');

// Mock react-toastify
jest.mock('react-toastify', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    warning: jest.fn(),
  },
}));

// Helper function to create a mock store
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

// Helper function to render with Redux
const renderWithRedux = (component, store) => {
  return render(<Provider store={store}>{component}</Provider>);
};

describe('ReportCardDownload Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Admin User', () => {
    const adminUser = {
      _id: 'admin123',
      name: 'Admin',
      lastname: 'User',
      email: 'admin@test.com',
      role: 'Admin',
    };

    const mockStudents = [
      {
        _id: 'student1',
        name: 'John',
        lastname: 'Doe',
        email: 'john@test.com',
        role: 'Student',
        grade: 10,
        classSection: { _id: 'class1', grade: 10, section: 'A' },
      },
      {
        _id: 'student2',
        name: 'Jane',
        lastname: 'Smith',
        email: 'jane@test.com',
        role: 'Student',
        grade: 11,
        classSection: { _id: 'class2', grade: 11, section: 'B' },
      },
    ];

    it('should render the component for admin', async () => {
      axios.get.mockResolvedValueOnce({
        data: { data: [...mockStudents, adminUser] },
      });

      const store = createMockStore(adminUser);
      renderWithRedux(<ReportCardDownload />, store);

      await waitFor(() => {
        expect(
          screen.getByRole('heading', { name: /Download Report Card/i })
        ).toBeInTheDocument();
      });

      expect(
        screen.getByText(/Generate and download PDF report cards/i)
      ).toBeInTheDocument();
    });

    it('should load all students for admin', async () => {
      axios.get.mockResolvedValueOnce({
        data: { data: [...mockStudents, adminUser] },
      });

      const store = createMockStore(adminUser);
      renderWithRedux(<ReportCardDownload />, store);

      await waitFor(() => {
        expect(screen.getByLabelText('Select Student')).toBeInTheDocument();
      });

      const select = screen.getByLabelText('Select Student');
      expect(select.children.length).toBe(3); // 1 placeholder + 2 students
    });

    it('should display student info when selected', async () => {
      axios.get.mockResolvedValueOnce({
        data: { data: [...mockStudents, adminUser] },
      });

      const store = createMockStore(adminUser);
      renderWithRedux(<ReportCardDownload />, store);

      await waitFor(() => {
        expect(screen.getByLabelText('Select Student')).toBeInTheDocument();
      });

      const select = screen.getByLabelText('Select Student');
      fireEvent.change(select, { target: { value: 'student1' } });

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument();
        expect(screen.getByText('john@test.com')).toBeInTheDocument();
        expect(screen.getByText('10')).toBeInTheDocument();
      });
    });

    it('should download report card when button clicked', async () => {
      axios.get.mockResolvedValueOnce({
        data: { data: [...mockStudents, adminUser] },
      });

      const mockBlob = new Blob(['PDF content'], { type: 'application/pdf' });
      axios.get.mockResolvedValueOnce({ data: mockBlob });

      // Mock URL.createObjectURL and revokeObjectURL
      global.URL.createObjectURL = jest.fn(() => 'blob:mock-url');
      global.URL.revokeObjectURL = jest.fn();

      const store = createMockStore(adminUser);
      renderWithRedux(<ReportCardDownload />, store);

      await waitFor(() => {
        expect(screen.getByLabelText('Select Student')).toBeInTheDocument();
      });

      const select = screen.getByLabelText('Select Student');
      fireEvent.change(select, { target: { value: 'student1' } });

      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /Download Report Card/i })
        ).toBeInTheDocument();
      });

      const downloadButton = screen.getByRole('button', {
        name: /Download Report Card/i,
      });
      fireEvent.click(downloadButton);

      await waitFor(() => {
        expect(axios.get).toHaveBeenCalledWith(
          expect.stringContaining('/reports/student1'),
          expect.objectContaining({
            withCredentials: true,
            responseType: 'blob',
          })
        );
      });

      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledWith(
          'Report card downloaded successfully!'
        );
      });
    });

    it('should handle download error', async () => {
      axios.get.mockResolvedValueOnce({
        data: { data: [...mockStudents, adminUser] },
      });

      axios.get.mockRejectedValueOnce({
        response: { data: { message: 'Student not found' } },
      });

      const store = createMockStore(adminUser);
      renderWithRedux(<ReportCardDownload />, store);

      await waitFor(() => {
        expect(screen.getByLabelText('Select Student')).toBeInTheDocument();
      });

      const select = screen.getByLabelText('Select Student');
      fireEvent.change(select, { target: { value: 'student1' } });

      const downloadButton = screen.getByRole('button', {
        name: /Download Report Card/i,
      });
      fireEvent.click(downloadButton);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalled();
      });
    });
  });

  describe('Homeroom Teacher User', () => {
    const homeroomTeacher = {
      _id: 'teacher123',
      name: 'Teacher',
      lastname: 'User',
      email: 'teacher@test.com',
      role: 'Homeroom_Teacher',
    };

    const mockClass = {
      _id: 'class1',
      grade: 10,
      section: 'A',
      homeroomTeacher: { _id: 'teacher123' },
      students: [{ _id: 'student1' }, { _id: 'student2' }],
    };

    const mockStudents = [
      {
        _id: 'student1',
        name: 'John',
        lastname: 'Doe',
        email: 'john@test.com',
        role: 'Student',
        grade: 10,
      },
      {
        _id: 'student2',
        name: 'Jane',
        lastname: 'Smith',
        email: 'jane@test.com',
        role: 'Student',
        grade: 10,
      },
      {
        _id: 'student3',
        name: 'Other',
        lastname: 'Student',
        email: 'other@test.com',
        role: 'Student',
        grade: 11,
      },
    ];

    it('should load only homeroom class students', async () => {
      axios.get
        .mockResolvedValueOnce({
          data: { data: [mockClass] },
        })
        .mockResolvedValueOnce({
          data: { data: mockStudents },
        });

      const store = createMockStore(homeroomTeacher);
      renderWithRedux(<ReportCardDownload />, store);

      await waitFor(() => {
        expect(screen.getByLabelText('Select Student')).toBeInTheDocument();
      });

      const select = screen.getByLabelText('Select Student');
      // Should have 1 placeholder + 2 students (not 3)
      expect(select.children.length).toBe(3);
    });

    it('should show message when homeroom teacher has no class', async () => {
      axios.get
        .mockResolvedValueOnce({
          data: { data: [] }, // No classes
        })
        .mockResolvedValueOnce({
          data: { data: mockStudents },
        });

      const store = createMockStore(homeroomTeacher);
      renderWithRedux(<ReportCardDownload />, store);

      await waitFor(() => {
        expect(
          screen.getByText(/No students found in your homeroom class/i)
        ).toBeInTheDocument();
      });
    });
  });

  describe('Loading and Error States', () => {
    const adminUser = {
      _id: 'admin123',
      name: 'Admin',
      lastname: 'User',
      email: 'admin@test.com',
      role: 'Admin',
    };

    it('should show loading message initially', () => {
      axios.get.mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      const store = createMockStore(adminUser);
      renderWithRedux(<ReportCardDownload />, store);

      expect(screen.getByText('Loading students...')).toBeInTheDocument();
    });

    it('should handle fetch error', async () => {
      axios.get.mockRejectedValueOnce(new Error('Network error'));

      const store = createMockStore(adminUser);
      renderWithRedux(<ReportCardDownload />, store);

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Failed to load students');
      });
    });
  });
});
