import React from 'react';
import { useSelector } from 'react-redux';
import { selectUser } from '../../store/slices/authSlice';

/**
 * RoleGuard component - renders children only if the authenticated user's role
 * is in the allowed roles list.
 * 
 * @param {Array<string>} roles - Array of allowed roles (e.g., ['Admin', 'Teacher'])
 * @param {React.ReactNode} children - Content to render if role matches
 * @param {React.ReactNode} fallback - Optional content to render if role doesn't match
 */
const RoleGuard = ({ roles, children, fallback = null }) => {
  const user = useSelector(selectUser);

  // If no user is authenticated, don't render anything
  if (!user) {
    return fallback;
  }

  // Check if user's role is in the allowed roles list
  if (roles.includes(user.role)) {
    return <>{children}</>;
  }

  // Role not allowed, render fallback
  return fallback;
};

export default RoleGuard;
