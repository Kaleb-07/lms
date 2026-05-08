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

const ClassItem = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
`;

const ClassName = styled.span`
  font-weight: 600;
  color: #333;
`;

const ClassDetails = styled.span`
  font-size: 0.9rem;
  color: #666;
`;

const SubmissionItem = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
`;

const SubmissionTitle = styled.span`
  font-weight: 600;
  color: #333;
`;

const SubmissionDetails = styled.span`
  font-size: 0.85rem;
  color: #666;
`;

const AttendanceItem = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const AttendanceClass = styled.span`
  color: #333;
`;

const AttendanceStats = styled.div`
  display: flex;
  gap: 0.5rem;
  font-size: 0.9rem;
`;

const AttendanceStat = styled.span`
  color: ${props => {
    if (props.type === 'present') return '#28a745';
    if (props.type === 'absent') return '#dc3545';
    if (props.type === 'late') return '#ffc107';
    return '#666';
  }};
  font-weight: 600;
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

const TeacherDashboard = () => {
  const user = useSelector(selectUser);
  const unreadCount = useSelector(selectUnreadCount);
  
  const [classes, setClasses] = useState([]);
  const [pendingSubmissions, setPendingSubmissions] = useState([]);
  const [todayAttendance, setTodayAttendance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Get today's date in YYYY-MM-DD format
        const today = new Date();
        const todayStr = today.toISOString().split('T')[0];

        // Fetch all data in parallel
        const [classesRes, submissionsRes] = await Promise.all([
          axios.get(`${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/classes`, {
            withCredentials: true,
          }),
          axios.get(`${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/submissions`, {
            withCredentials: true,
          }),
        ]);

        // Set classes (teacher's assigned classes)
        setClasses(classesRes.data || []);

        // Filter pending submissions (submissions without a grade)
        const pending = (submissionsRes.data || [])
          .filter(submission => submission.grade === undefined || submission.grade === null)
          .sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt))
          .slice(0, 10); // Show top 10 oldest pending
        setPendingSubmissions(pending);

        // Fetch today's attendance for teacher's classes
        const attendancePromises = (classesRes.data || []).map(cls =>
          axios.get(
            `${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/attendance/class/${cls._id}?startDate=${todayStr}&endDate=${todayStr}`,
            { withCredentials: true }
          ).catch(err => {
            console.error(`Error fetching attendance for class ${cls._id}:`, err);
            return { data: [] };
          })
        );

        const attendanceResults = await Promise.all(attendancePromises);
        
        // Aggregate attendance by class
        const attendanceByClass = (classesRes.data || []).map((cls, index) => {
          const records = attendanceResults[index]?.data || [];
          const present = records.filter(r => r.status === 'Present').length;
          const absent = records.filter(r => r.status === 'Absent').length;
          const late = records.filter(r => r.status === 'Late').length;
          
          return {
            classId: cls._id,
            className: `Grade ${cls.grade} - Section ${cls.section}`,
            present,
            absent,
            late,
            total: records.length,
          };
        }).filter(item => item.total > 0); // Only show classes with attendance recorded today

        setTodayAttendance(attendanceByClass);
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

  const formatSubmittedDate = (submittedAt) => {
    const date = new Date(submittedAt);
    const now = new Date();
    const diffTime = now - date;
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    const dateStr = date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    
    if (diffDays === 0) {
      return `${dateStr} (Today)`;
    } else if (diffDays === 1) {
      return `${dateStr} (Yesterday)`;
    } else if (diffDays <= 7) {
      return `${dateStr} (${diffDays} days ago)`;
    }
    return dateStr;
  };

  return (
    <DashboardContainer>
      <Header>
        <Title>Teacher Dashboard</Title>
        <Subtitle>Welcome, {user?.name} {user?.lastname}!</Subtitle>
      </Header>

      {loading ? (
        <LoadingMessage>Loading dashboard data...</LoadingMessage>
      ) : error ? (
        <ErrorMessage>{error}</ErrorMessage>
      ) : (
        <Grid>
          {/* Assigned Classes/Subjects */}
          <Card>
            <CardTitle>My Classes</CardTitle>
            {classes.length === 0 ? (
              <EmptyMessage>No assigned classes</EmptyMessage>
            ) : (
              <List>
                {classes.map((cls) => (
                  <ListItem key={cls._id}>
                    <ClassItem>
                      <ClassName>
                        Grade {cls.grade} - Section {cls.section}
                      </ClassName>
                      <ClassDetails>
                        {cls.stream && `${cls.stream} • `}
                        {cls.students?.length || 0} students
                      </ClassDetails>
                    </ClassItem>
                  </ListItem>
                ))}
              </List>
            )}
          </Card>

          {/* Pending Submissions to Grade */}
          <Card>
            <CardTitle>Pending Submissions</CardTitle>
            {pendingSubmissions.length === 0 ? (
              <EmptyMessage>No pending submissions</EmptyMessage>
            ) : (
              <List>
                {pendingSubmissions.map((submission) => (
                  <ListItem key={submission._id}>
                    <SubmissionItem>
                      <SubmissionTitle>
                        {submission.assignment?.title || 'Assignment'}
                      </SubmissionTitle>
                      <SubmissionDetails>
                        By: {submission.student?.name} {submission.student?.lastname}
                      </SubmissionDetails>
                      <SubmissionDetails>
                        Submitted: {formatSubmittedDate(submission.submittedAt)}
                      </SubmissionDetails>
                    </SubmissionItem>
                  </ListItem>
                ))}
              </List>
            )}
          </Card>

          {/* Today's Attendance Status */}
          <Card>
            <CardTitle>Today's Attendance</CardTitle>
            {todayAttendance.length === 0 ? (
              <EmptyMessage>No attendance recorded today</EmptyMessage>
            ) : (
              <List>
                {todayAttendance.map((item) => (
                  <ListItem key={item.classId}>
                    <AttendanceItem>
                      <AttendanceClass>{item.className}</AttendanceClass>
                      <AttendanceStats>
                        <AttendanceStat type="present">
                          P: {item.present}
                        </AttendanceStat>
                        <AttendanceStat type="absent">
                          A: {item.absent}
                        </AttendanceStat>
                        <AttendanceStat type="late">
                          L: {item.late}
                        </AttendanceStat>
                      </AttendanceStats>
                    </AttendanceItem>
                  </ListItem>
                ))}
              </List>
            )}
          </Card>

          {/* Notifications */}
          <Card>
            <CardTitle>Notifications</CardTitle>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem 0' }}>
              <NotificationBadge>{unreadCount}</NotificationBadge>
              <span style={{ color: '#666' }}>
                {unreadCount === 0 ? 'No unread notifications' : 
                 unreadCount === 1 ? '1 unread notification' : 
                 `${unreadCount} unread notifications`}
              </span>
            </div>
          </Card>
        </Grid>
      )}
    </DashboardContainer>
  );
};

export default TeacherDashboard;
