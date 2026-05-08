/**
 * NotificationBell Component Tests
 * Tests real-time notification display with Socket.IO integration
 * Validates: Requirements 10.7, 13.5, 13.6
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import NotificationBell from './NotificationBell';
import authReducer from '../../store/slices/authSlice';
import notificationsReducer from '../../store/slices/notificationsSlice';
import axios from 'axios';
import { io } from 'socket.io-client';

// Mock axios
jest.mock('axios');

// Mock socket.io-client
jest.mock('socket.io-client');

// Mock react-toastify
jest.mock('react-toastify', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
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
        user: { _id: 'user123', name: 'Test', role: 'Student' },
        isAuthenticated: true,
        ...initialState.auth,
      },
      notifications: {
        notifications: [],
        unreadCount: 0,
        loading: false,
        error: null,
        connected: false,
        ...initialState.notifications,
      },
    },
  });
};

// Helper to render with providers
const renderWithProviders = (component, store) => {
  return render(<Provider store={store}>{component}</Provider>);
};

describe('NotificationBell Component', () => {
  let mockSocket;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();

    // Mock socket instance
    mockSocket = {
      on: jest.fn(),
      emit: jest.fn(),
      disconnect: jest.fn(),
    };

    io.mockReturnValue(mockSocket);

    // Mock document.cookie
    Object.defineProperty(document, 'cookie', {
      writable: true,
      value: 'token=mock-jwt-token',
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Rendering', () => {
    it('renders bell icon when user is authenticated', () => {
      const store = createMockStore();
      renderWithProviders(<NotificationBell />, store);

      const bellButton = screen.getByLabelText('Notifications');
      expect(bellButton).toBeInTheDocument();
    });

    it('does not render when user is not authenticated', () => {
      const store = createMockStore({
        auth: { user: null, isAuthenticated: false },
      });
      const { container } = renderWithProviders(<NotificationBell />, store);

      expect(container.firstChild).toBeNull();
    });

    it('displays unread count badge when there are unread notifications', () => {
      const store = createMockStore({
        notifications: { unreadCount: 5 },
      });
      renderWithProviders(<NotificationBell />, store);

      expect(screen.getByText('5')).toBeInTheDocument();
    });

    it('displays "99+" when unread count exceeds 99', () => {
      const store = createMockStore({
        notifications: { unreadCount: 150 },
      });
      renderWithProviders(<NotificationBell />, store);

      expect(screen.getByText('99+')).toBeInTheDocument();
    });

    it('does not display badge when unread count is 0', () => {
      const store = createMockStore({
        notifications: { unreadCount: 0 },
      });
      renderWithProviders(<NotificationBell />, store);

      expect(screen.queryByText('0')).not.toBeInTheDocument();
    });
  });

  describe('Dropdown Interaction', () => {
    it('opens dropdown when bell icon is clicked', () => {
      const store = createMockStore();
      renderWithProviders(<NotificationBell />, store);

      const bellButton = screen.getByLabelText('Notifications');
      fireEvent.click(bellButton);

      expect(screen.getByText('Notifications')).toBeInTheDocument();
    });

    it('closes dropdown when bell icon is clicked again', () => {
      const store = createMockStore();
      renderWithProviders(<NotificationBell />, store);

      const bellButton = screen.getByLabelText('Notifications');
      
      // Open dropdown
      fireEvent.click(bellButton);
      expect(screen.getByText('Notifications')).toBeInTheDocument();

      // Close dropdown
      fireEvent.click(bellButton);
      // Dropdown should still be in DOM but hidden (display: none)
      const dropdown = screen.getByText('Notifications').parentElement;
      expect(dropdown).toHaveStyle('display: none');
    });

    it('displays empty message when there are no notifications', () => {
      const store = createMockStore({
        notifications: { notifications: [] },
      });
      renderWithProviders(<NotificationBell />, store);

      const bellButton = screen.getByLabelText('Notifications');
      fireEvent.click(bellButton);

      expect(screen.getByText('No notifications')).toBeInTheDocument();
    });

    it('displays notification list when there are notifications', () => {
      const mockNotifications = [
        {
          _id: 'notif1',
          title: 'New Grade',
          body: 'Your assignment has been graded',
          read: false,
          createdAt: new Date().toISOString(),
        },
        {
          _id: 'notif2',
          title: 'Announcement',
          body: 'Class cancelled tomorrow',
          read: true,
          createdAt: new Date().toISOString(),
        },
      ];

      const store = createMockStore({
        notifications: { notifications: mockNotifications, unreadCount: 1 },
      });
      renderWithProviders(<NotificationBell />, store);

      const bellButton = screen.getByLabelText('Notifications');
      fireEvent.click(bellButton);

      expect(screen.getByText('New Grade')).toBeInTheDocument();
      expect(screen.getByText('Your assignment has been graded')).toBeInTheDocument();
      expect(screen.getByText('Announcement')).toBeInTheDocument();
      expect(screen.getByText('Class cancelled tomorrow')).toBeInTheDocument();
    });
  });

  describe('Socket.IO Integration', () => {
    it('connects to Socket.IO server on mount with JWT token', () => {
      const store = createMockStore();
      renderWithProviders(<NotificationBell />, store);

      expect(io).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          auth: { token: 'mock-jwt-token' },
          withCredentials: true,
        })
      );
    });

    it('registers Socket.IO event handlers', () => {
      const store = createMockStore();
      renderWithProviders(<NotificationBell />, store);

      expect(mockSocket.on).toHaveBeenCalledWith('connect', expect.any(Function));
      expect(mockSocket.on).toHaveBeenCalledWith('disconnect', expect.any(Function));
      expect(mockSocket.on).toHaveBeenCalledWith('connect_error', expect.any(Function));
      expect(mockSocket.on).toHaveBeenCalledWith('notification', expect.any(Function));
    });

    it('dispatches addNotification when receiving notification event', () => {
      const store = createMockStore();
      renderWithProviders(<NotificationBell />, store);

      // Get the notification handler
      const notificationHandler = mockSocket.on.mock.calls.find(
        (call) => call[0] === 'notification'
      )[1];

      const mockNotification = {
        _id: 'notif123',
        title: 'Test Notification',
        body: 'Test body',
        read: false,
        createdAt: new Date().toISOString(),
      };

      // Simulate receiving a notification
      notificationHandler(mockNotification);

      // Check that notification was added to store
      const state = store.getState();
      expect(state.notifications.notifications).toContainEqual(mockNotification);
    });

    it('disconnects socket on unmount', () => {
      const store = createMockStore();
      const { unmount } = renderWithProviders(<NotificationBell />, store);

      unmount();

      expect(mockSocket.disconnect).toHaveBeenCalled();
    });

    it('does not connect when user is not authenticated', () => {
      const store = createMockStore({
        auth: { user: null, isAuthenticated: false },
      });
      renderWithProviders(<NotificationBell />, store);

      expect(io).not.toHaveBeenCalled();
    });

    it('does not connect when JWT token is not available', () => {
      Object.defineProperty(document, 'cookie', {
        writable: true,
        value: '',
      });

      const store = createMockStore();
      renderWithProviders(<NotificationBell />, store);

      expect(io).not.toHaveBeenCalled();
    });
  });

  describe('Polling Fallback', () => {
    it('fetches notifications on mount', async () => {
      axios.get.mockResolvedValue({ data: [] });

      const store = createMockStore();
      renderWithProviders(<NotificationBell />, store);

      await waitFor(() => {
        expect(axios.get).toHaveBeenCalledWith(
          expect.stringContaining('/v1/notifications?unread=true'),
          expect.objectContaining({ withCredentials: true })
        );
      });
    });

    it('polls for notifications every 30 seconds', async () => {
      jest.useFakeTimers();
      axios.get.mockResolvedValue({ data: [] });

      const store = createMockStore();
      renderWithProviders(<NotificationBell />, store);

      // Initial fetch
      await waitFor(() => {
        expect(axios.get).toHaveBeenCalled();
      });

      const initialCallCount = axios.get.mock.calls.length;

      // Advance time by 30 seconds
      jest.advanceTimersByTime(30000);

      await waitFor(() => {
        expect(axios.get).toHaveBeenCalledTimes(initialCallCount + 1);
      });

      jest.useRealTimers();
    });

    it('clears polling interval on unmount', async () => {
      jest.useFakeTimers();
      axios.get.mockResolvedValue({ data: [] });

      const store = createMockStore();
      const { unmount } = renderWithProviders(<NotificationBell />, store);

      await waitFor(() => {
        expect(axios.get).toHaveBeenCalled();
      });

      const callCountBeforeUnmount = axios.get.mock.calls.length;

      unmount();

      // Advance time - should not trigger more calls
      jest.advanceTimersByTime(30000);

      expect(axios.get).toHaveBeenCalledTimes(callCountBeforeUnmount);

      jest.useRealTimers();
    });
  });

  describe('Mark as Read', () => {
    it('marks notification as read when clicked', async () => {
      axios.patch.mockResolvedValue({ data: { success: true } });

      const mockNotifications = [
        {
          _id: 'notif1',
          title: 'Test Notification',
          body: 'Test body',
          read: false,
          createdAt: new Date().toISOString(),
        },
      ];

      const store = createMockStore({
        notifications: { notifications: mockNotifications, unreadCount: 1 },
      });
      renderWithProviders(<NotificationBell />, store);

      // Open dropdown
      const bellButton = screen.getByLabelText('Notifications');
      fireEvent.click(bellButton);

      // Click notification
      const notification = screen.getByText('Test Notification');
      fireEvent.click(notification);

      await waitFor(() => {
        expect(axios.patch).toHaveBeenCalledWith(
          expect.stringContaining('/v1/notifications/notif1/read'),
          {},
          expect.objectContaining({ withCredentials: true })
        );
      });

      // Check that notification was marked as read in store
      const state = store.getState();
      const updatedNotification = state.notifications.notifications.find(
        (n) => n._id === 'notif1'
      );
      expect(updatedNotification.read).toBe(true);
    });

    it('handles mark as read error gracefully', async () => {
      axios.patch.mockRejectedValue(new Error('Network error'));

      const mockNotifications = [
        {
          _id: 'notif1',
          title: 'Test Notification',
          body: 'Test body',
          read: false,
          createdAt: new Date().toISOString(),
        },
      ];

      const store = createMockStore({
        notifications: { notifications: mockNotifications, unreadCount: 1 },
      });
      renderWithProviders(<NotificationBell />, store);

      // Open dropdown
      const bellButton = screen.getByLabelText('Notifications');
      fireEvent.click(bellButton);

      // Click notification
      const notification = screen.getByText('Test Notification');
      fireEvent.click(notification);

      await waitFor(() => {
        expect(axios.patch).toHaveBeenCalled();
      });

      // Component should not crash
      expect(screen.getByText('Test Notification')).toBeInTheDocument();
    });
  });

  describe('Time Formatting', () => {
    it('displays "Just now" for very recent notifications', () => {
      const mockNotifications = [
        {
          _id: 'notif1',
          title: 'Recent',
          body: 'Body',
          read: false,
          createdAt: new Date().toISOString(),
        },
      ];

      const store = createMockStore({
        notifications: { notifications: mockNotifications },
      });
      renderWithProviders(<NotificationBell />, store);

      const bellButton = screen.getByLabelText('Notifications');
      fireEvent.click(bellButton);

      expect(screen.getByText('Just now')).toBeInTheDocument();
    });

    it('displays minutes ago for notifications within an hour', () => {
      const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000);
      const mockNotifications = [
        {
          _id: 'notif1',
          title: 'Recent',
          body: 'Body',
          read: false,
          createdAt: thirtyMinsAgo.toISOString(),
        },
      ];

      const store = createMockStore({
        notifications: { notifications: mockNotifications },
      });
      renderWithProviders(<NotificationBell />, store);

      const bellButton = screen.getByLabelText('Notifications');
      fireEvent.click(bellButton);

      expect(screen.getByText('30m ago')).toBeInTheDocument();
    });

    it('displays hours ago for notifications within a day', () => {
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
      const mockNotifications = [
        {
          _id: 'notif1',
          title: 'Recent',
          body: 'Body',
          read: false,
          createdAt: twoHoursAgo.toISOString(),
        },
      ];

      const store = createMockStore({
        notifications: { notifications: mockNotifications },
      });
      renderWithProviders(<NotificationBell />, store);

      const bellButton = screen.getByLabelText('Notifications');
      fireEvent.click(bellButton);

      expect(screen.getByText('2h ago')).toBeInTheDocument();
    });

    it('displays days ago for notifications within a week', () => {
      const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
      const mockNotifications = [
        {
          _id: 'notif1',
          title: 'Recent',
          body: 'Body',
          read: false,
          createdAt: threeDaysAgo.toISOString(),
        },
      ];

      const store = createMockStore({
        notifications: { notifications: mockNotifications },
      });
      renderWithProviders(<NotificationBell />, store);

      const bellButton = screen.getByLabelText('Notifications');
      fireEvent.click(bellButton);

      expect(screen.getByText('3d ago')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('has proper aria-label for bell button', () => {
      const store = createMockStore();
      renderWithProviders(<NotificationBell />, store);

      const bellButton = screen.getByLabelText('Notifications');
      expect(bellButton).toBeInTheDocument();
    });

    it('bell button is keyboard accessible', () => {
      const store = createMockStore();
      renderWithProviders(<NotificationBell />, store);

      const bellButton = screen.getByLabelText('Notifications');
      bellButton.focus();

      expect(document.activeElement).toBe(bellButton);
    });
  });

  describe('Connection Status Display', () => {
    it('shows connection status in development mode when connected', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';

      // Simulate connected state by triggering the connect event
      const store = createMockStore();
      renderWithProviders(<NotificationBell />, store);

      // Get the connect handler and call it to simulate connection
      const connectHandler = mockSocket.on.mock.calls.find(
        (call) => call[0] === 'connect'
      )[1];
      connectHandler();

      const bellButton = screen.getByLabelText('Notifications');
      fireEvent.click(bellButton);

      expect(screen.getByText('● Connected')).toBeInTheDocument();

      process.env.NODE_ENV = originalEnv;
    });

    it('does not show connection status in production mode', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const store = createMockStore({
        notifications: { connected: true },
      });
      renderWithProviders(<NotificationBell />, store);

      const bellButton = screen.getByLabelText('Notifications');
      fireEvent.click(bellButton);

      expect(screen.queryByText('● Connected')).not.toBeInTheDocument();

      process.env.NODE_ENV = originalEnv;
    });
  });
});
