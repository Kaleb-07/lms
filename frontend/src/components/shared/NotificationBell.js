/**
 * NotificationBell Component
 * Real-time notification display with Socket.IO integration
 * Validates: Requirements 10.7, 13.5, 13.6
 */

import React, { useEffect, useState, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { selectUser } from '../../store/slices/authSlice';
import {
  selectUnreadCount,
  selectNotifications,
  addNotification,
  markAsRead,
  fetchNotificationsSuccess,
  setConnectionStatus,
} from '../../store/slices/notificationsSlice';
import axios from 'axios';
import { io } from 'socket.io-client';
import styled from 'styled-components';
import { FaBell } from 'react-icons/fa';

// Styled Components
const BellContainer = styled.div`
  position: relative;
  display: inline-block;
`;

const BellButton = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  position: relative;
  padding: 0.5rem;
  font-size: 1.5rem;
  color: #333;
  transition: color 0.2s;

  &:hover {
    color: #007bff;
  }

  &:focus {
    outline: 2px solid #007bff;
    outline-offset: 2px;
  }
`;

const Badge = styled.span`
  position: absolute;
  top: 0;
  right: 0;
  background: #dc3545;
  color: white;
  border-radius: 50%;
  padding: 0.2rem 0.4rem;
  font-size: 0.7rem;
  font-weight: bold;
  min-width: 1.2rem;
  text-align: center;
`;

const Dropdown = styled.div`
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 0.5rem;
  background: white;
  border: 1px solid #ddd;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  width: 350px;
  max-height: 500px;
  overflow-y: auto;
  z-index: 1000;
  display: ${(props) => (props.isOpen ? 'block' : 'none')};
`;

const DropdownHeader = styled.div`
  padding: 1rem;
  border-bottom: 1px solid #eee;
  font-weight: bold;
  font-size: 1.1rem;
  color: #333;
  position: sticky;
  top: 0;
  background: white;
  z-index: 1;
`;

const NotificationList = styled.ul`
  list-style: none;
  padding: 0;
  margin: 0;
`;

const NotificationItem = styled.li`
  padding: 1rem;
  border-bottom: 1px solid #eee;
  cursor: pointer;
  background: ${(props) => (props.isRead ? 'white' : '#f0f8ff')};
  transition: background 0.2s;

  &:hover {
    background: #e9ecef;
  }

  &:last-child {
    border-bottom: none;
  }
`;

const NotificationTitle = styled.div`
  font-weight: ${(props) => (props.isRead ? 'normal' : 'bold')};
  color: #333;
  margin-bottom: 0.25rem;
  font-size: 0.95rem;
`;

const NotificationBody = styled.div`
  color: #666;
  font-size: 0.85rem;
  margin-bottom: 0.25rem;
`;

const NotificationTime = styled.div`
  color: #999;
  font-size: 0.75rem;
`;

const EmptyMessage = styled.div`
  padding: 2rem;
  text-align: center;
  color: #999;
`;

const ConnectionStatus = styled.div`
  padding: 0.5rem 1rem;
  background: ${(props) => (props.connected ? '#d4edda' : '#fff3cd')};
  color: ${(props) => (props.connected ? '#155724' : '#856404')};
  font-size: 0.8rem;
  text-align: center;
  border-bottom: 1px solid #eee;
`;

/**
 * NotificationBell Component
 * Displays a bell icon with unread count badge
 * Connects to Socket.IO for real-time notifications
 * Falls back to polling every 30 seconds
 */
const NotificationBell = () => {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const unreadCount = useSelector(selectUnreadCount);
  const notifications = useSelector(selectNotifications);
  const [isOpen, setIsOpen] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef(null);
  const pollingIntervalRef = useRef(null);
  const dropdownRef = useRef(null);

  // Get JWT token from cookies
  const getTokenFromCookies = () => {
    const cookies = document.cookie.split(';');
    for (let cookie of cookies) {
      const [name, value] = cookie.trim().split('=');
      if (name === 'token') {
        return value;
      }
    }
    return null;
  };

  // Fetch notifications from API
  const fetchNotifications = async () => {
    try {
      const response = await axios.get(
        `${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/notifications?unread=true`,
        { withCredentials: true }
      );
      dispatch(fetchNotificationsSuccess(response.data));
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  // Mark notification as read
  const handleMarkAsRead = async (notificationId) => {
    try {
      await axios.patch(
        `${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/notifications/${notificationId}/read`,
        {},
        { withCredentials: true }
      );
      dispatch(markAsRead(notificationId));
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  // Format timestamp
  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  // Toggle dropdown
  const toggleDropdown = () => {
    setIsOpen(!isOpen);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Initialize Socket.IO connection
  useEffect(() => {
    if (!user || !user._id) return;

    const token = getTokenFromCookies();
    if (!token) {
      console.warn('No JWT token found for Socket.IO authentication');
      return;
    }

    // Connect to Socket.IO server
    const socket = io(process.env.REACT_APP_LOCALHOST_PUBLIC_API?.replace('/api', '') || 'http://localhost:8000', {
      auth: { token },
      withCredentials: true,
    });

    socketRef.current = socket;

    // Connection event handlers
    socket.on('connect', () => {
      console.log('Socket.IO connected');
      setIsConnected(true);
      dispatch(setConnectionStatus(true));
    });

    socket.on('disconnect', () => {
      console.log('Socket.IO disconnected');
      setIsConnected(false);
      dispatch(setConnectionStatus(false));
    });

    socket.on('connect_error', (error) => {
      console.error('Socket.IO connection error:', error);
      setIsConnected(false);
      dispatch(setConnectionStatus(false));
    });

    // Listen for incoming notifications
    socket.on('notification', (notification) => {
      console.log('Received notification:', notification);
      dispatch(addNotification(notification));
    });

    // Cleanup on unmount
    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, [user, dispatch]);

  // Set up polling fallback (every 30 seconds)
  useEffect(() => {
    if (!user || !user._id) return;

    // Initial fetch
    fetchNotifications();

    // Set up polling interval
    pollingIntervalRef.current = setInterval(() => {
      fetchNotifications();
    }, 30000); // 30 seconds

    // Cleanup on unmount
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, [user]);

  // Don't render if user is not authenticated
  if (!user) return null;

  return (
    <BellContainer ref={dropdownRef}>
      <BellButton onClick={toggleDropdown} aria-label="Notifications">
        <FaBell />
        {unreadCount > 0 && <Badge>{unreadCount > 99 ? '99+' : unreadCount}</Badge>}
      </BellButton>

      <Dropdown isOpen={isOpen}>
        <DropdownHeader>Notifications</DropdownHeader>
        
        {process.env.NODE_ENV === 'development' && (
          <ConnectionStatus connected={isConnected}>
            {isConnected ? '● Connected' : '○ Disconnected (using polling)'}
          </ConnectionStatus>
        )}

        {notifications.length === 0 ? (
          <EmptyMessage>No notifications</EmptyMessage>
        ) : (
          <NotificationList>
            {notifications.map((notification) => (
              <NotificationItem
                key={notification._id}
                isRead={notification.read}
                onClick={() => handleMarkAsRead(notification._id)}
              >
                <NotificationTitle isRead={notification.read}>
                  {notification.title}
                </NotificationTitle>
                <NotificationBody>{notification.body}</NotificationBody>
                <NotificationTime>
                  {formatTime(notification.createdAt)}
                </NotificationTime>
              </NotificationItem>
            ))}
          </NotificationList>
        )}
      </Dropdown>
    </BellContainer>
  );
};

export default NotificationBell;
