import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { selectUser } from '../../store/slices/authSlice';
import { selectUnreadCount } from '../../store/slices/notificationsSlice';
import axios from 'axios';
import styled from 'styled-components';
import { toast } from 'react-toastify';

const DashboardContainer = styled.div`
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
`;

const Header = styled.div`
  margin-bottom: 2rem;
`;

const Title = styled.h1`
  font-size: 2rem;
  margin-bottom: 0.5rem;
  color: #333;
`;

const Subtitle = styled.p`
  font-size: 1.1rem;
  color: #666;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1.5rem;
  margin-bottom: 2rem;

  @media (max-width: 768px) {
    grid-template-columns: 1fr;
  }
`;

const Card = styled.div`
  background: white;
  border-radius: 8px;
  padding: 1.5rem;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
`;

const CardTitle = styled.h2`
  font-size: 1.3rem;
  margin-bottom: 1rem;
  color: #333;
  border-bottom: 2px solid #007bff;
  padding-bottom: 0.5rem;
`;

const StatGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1rem;
`;

const StatItem = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 1rem;
  background: #f8f9fa;
  border-radius: 6px;
`;

const StatLabel = styled.span`
  font-size: 0.9rem;
  color: #666;
  margin-bottom: 0.5rem;
`;

const StatValue = styled.span`
  font-size: 2rem;
  font-weight: 700;
  color: #007bff;
`;

const List = styled.ul`
  list-style: none;
  padding: 0;
  margin: 0;
`;

const ListItem = styled.li`
  padding: 0.75rem 0;
  border-bottom: 1px solid #eee;
  
  &:last-child {
    border-bottom: none;
  }
`;

const ActivityItem = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
`;

const ActivityTitle = styled.span`
  font-weight: 600;
  color: #333;
  font-size: 0.95rem;
`;

const ActivityDetails = styled.span`
  font-size: 0.85rem;
  color: #666;
`;

const ActivityTime = styled.span`
  font-size: 0.8rem;
  color: #999;
`;

const AlertItem = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.75rem;
  background: ${props => props.urgent ? '#fff3cd' : '#f8f9fa'};
  border-left: 3px solid ${props => props.urgent ? '#ffc107' : '#6c757d'};
  border-radius: 4px;
  margin-bottom: 0.5rem;
`;

const AlertTitle = styled.span`
  font-weight: 600;
  color: #333;
  font-size: 0.95rem;
`;

const AlertBody = styled.span`
  font-size: 0.85rem;
  color: #666;
`;

const AlertTime = styled.span`
  font-size: 0.8rem;
  color: #999;
`;

const NotificationBadge = styled.div`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #dc3545;
  color: white;
  border-radius: 50%;
  width: 2rem;
  height: 2rem;
  font-weight: 600;
  font-size: 0.9rem;
`;

const EmptyMessage = styled.p`
  color: #999;
  font-style: italic;
  text-align: center;
  padding: 1rem 0;
`;

const LoadingMessage = styled.p`
  color: #666;
  text-align: center;
  padding: 1rem 0;
`;

const ErrorMessage = styled.p`
  color: #dc3545;
  text-align: center;
  padding: 1rem 0;
`;

const AdminDashboard = () => {
  const user = useSelector(selectUser);
  const unreadCount = useSelector(selectUnreadCount);
  
  const [userStats, setUserStats] = useState({
    students: 0,
    teachers: 0,
    homeroomTeachers: 0,
    admins: 0,
    total: 0,
  });
  const [classCount, setClassCount] = useState(0);
  const [recentActivity, setRecentActivity] = useState([]);
  const [pendingAlerts, setPendingAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch all data in parallel
        const [usersRes, classesRes, notificationsRes] = await Promise.all([
          axios.get(`${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/users`, {
            withCredentials: true,
          }),
          axios.get(`${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/classes`, {
            withCredentials: true,
          }),
          axios.get(`${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/notifications`, {
            withCredentials: true,
          }),
        ]);

        // Calculate user statistics by role
        const users = usersRes.data.data || [];
        const stats = {
          students: users.filter(u => u.role === 'Student').length,
          teachers: users.filter(u => u.role === 'Teacher').length,
          homeroomTeachers: users.filter(u => u.role === 'Homeroom_Teacher').length,
          admins: users.filter(u => u.role === 'Admin').length,
          total: users.length,
        };
        setUserStats(stats);

        // Set class count
        const classes = classesRes.data.data || classesRes.data || [];
        setClassCount(classes.length);

        // Process recent activity (all notifications, sorted by most recent)
        const notifications = notificationsRes.data.data || [];
        const recentActivities = notifications
          .slice(0, 10) // Show top 10 most recent
          .map(notif => ({
            id: notif._id,
            title: notif.title || getNotificationTitle(notif.type),
            body: notif.body || '',
            type: notif.type,
            time: notif.createdAt,
          }));
        setRecentActivity(recentActivities);

        // Filter pending alerts (unread attendance alerts and other critical notifications)
        const alerts = notifications
          .filter(notif => !notif.read && (
            notif.type === 'attendance_alert' || 
            notif.type === 'deadline' ||
            notif.title?.toLowerCase().includes('alert') ||
            notif.title?.toLowerCase().includes('urgent')
          ))
          .slice(0, 5) // Show top 5 pending alerts
          .map(notif => ({
            id: notif._id,
            title: notif.title || getNotificationTitle(notif.type),
            body: notif.body || '',
            type: notif.type,
            time: notif.createdAt,
            urgent: notif.type === 'attendance_alert',
          }));
        setPendingAlerts(alerts);

        setLoading(false);
      } catch (err) {
        console.error('Error fetching dashboard data:', err);
        setError('Failed to load dashboard data');
        toast.error('Failed to load dashboard data');
        setLoading(false);
      }
    };

    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  const getNotificationTitle = (type) => {
    const titles = {
      grade: 'Grade Posted',
      announcement: 'New Announcement',
      deadline: 'Deadline Reminder',
      attendance_alert: 'Attendance Alert',
      message: 'New Message',
    };
    return titles[type] || 'Notification';
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffTime = now - date;
    const diffMinutes = Math.floor(diffTime / (1000 * 60));
    const diffHours = Math.floor(diffTime / (1000 * 60 * 60));
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffMinutes < 1) {
      return 'Just now';
    } else if (diffMinutes < 60) {
      return `${diffMinutes} minute${diffMinutes > 1 ? 's' : ''} ago`;
    } else if (diffHours < 24) {
      return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    } else if (diffDays < 7) {
      return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    } else {
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
      });
    }
  };

  return (
    <DashboardContainer>
      <Header>
        <Title>Admin Dashboard</Title>
        <Subtitle>Welcome, {user?.name} {user?.lastname}!</Subtitle>
      </Header>

      {loading ? (
        <LoadingMessage>Loading dashboard data...</LoadingMessage>
      ) : error ? (
        <ErrorMessage>{error}</ErrorMessage>
      ) : (
        <Grid>
          {/* Total Users by Role */}
          <Card>
            <CardTitle>Users by Role</CardTitle>
            <StatGrid>
              <StatItem>
                <StatLabel>Students</StatLabel>
                <StatValue>{userStats.students}</StatValue>
              </StatItem>
              <StatItem>
                <StatLabel>Teachers</StatLabel>
                <StatValue>{userStats.teachers}</StatValue>
              </StatItem>
              <StatItem>
                <StatLabel>Homeroom</StatLabel>
                <StatValue>{userStats.homeroomTeachers}</StatValue>
              </StatItem>
              <StatItem>
                <StatLabel>Admins</StatLabel>
                <StatValue>{userStats.admins}</StatValue>
              </StatItem>
            </StatGrid>
            <div style={{ marginTop: '1rem', textAlign: 'center', paddingTop: '1rem', borderTop: '1px solid #eee' }}>
              <StatLabel>Total Users</StatLabel>
              <StatValue style={{ fontSize: '1.5rem' }}>{userStats.total}</StatValue>
            </div>
          </Card>

          {/* Class Count */}
          <Card>
            <CardTitle>System Overview</CardTitle>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <StatItem>
                <StatLabel>Total Classes</StatLabel>
                <StatValue>{classCount}</StatValue>
              </StatItem>
              <StatItem>
                <StatLabel>Unread Notifications</StatLabel>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <NotificationBadge>{unreadCount}</NotificationBadge>
                </div>
              </StatItem>
            </div>
          </Card>

          {/* Recent Activity Log */}
          <Card>
            <CardTitle>Recent Activity</CardTitle>
            {recentActivity.length === 0 ? (
              <EmptyMessage>No recent activity</EmptyMessage>
            ) : (
              <List>
                {recentActivity.map((activity) => (
                  <ListItem key={activity.id}>
                    <ActivityItem>
                      <ActivityTitle>{activity.title}</ActivityTitle>
                      {activity.body && (
                        <ActivityDetails>
                          {activity.body.length > 80 
                            ? `${activity.body.substring(0, 80)}...` 
                            : activity.body}
                        </ActivityDetails>
                      )}
                      <ActivityTime>{formatTime(activity.time)}</ActivityTime>
                    </ActivityItem>
                  </ListItem>
                ))}
              </List>
            )}
          </Card>

          {/* Pending Alerts */}
          <Card>
            <CardTitle>Pending Alerts</CardTitle>
            {pendingAlerts.length === 0 ? (
              <EmptyMessage>No pending alerts</EmptyMessage>
            ) : (
              <div>
                {pendingAlerts.map((alert) => (
                  <AlertItem key={alert.id} urgent={alert.urgent}>
                    <AlertTitle>{alert.title}</AlertTitle>
                    {alert.body && (
                      <AlertBody>
                        {alert.body.length > 100 
                          ? `${alert.body.substring(0, 100)}...` 
                          : alert.body}
                      </AlertBody>
                    )}
                    <AlertTime>{formatTime(alert.time)}</AlertTime>
                  </AlertItem>
                ))}
              </div>
            )}
          </Card>
        </Grid>
      )}
    </DashboardContainer>
  );
};

export default AdminDashboard;
