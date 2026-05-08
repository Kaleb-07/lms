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
  justify-content: space-between;
  align-items: center;
`;

const ClassName = styled.span`
  font-weight: 600;
  color: #333;
`;

const ClassDetails = styled.span`
  font-size: 0.9rem;
  color: #666;
`;

const AssignmentItem = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
`;

const AssignmentTitle = styled.span`
  font-weight: 600;
  color: #333;
`;

const AssignmentDeadline = styled.span`
  font-size: 0.85rem;
  color: ${props => props.urgent ? '#dc3545' : '#666'};
  font-weight: ${props => props.urgent ? '600' : 'normal'};
`;

const GradeItem = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const GradeSubject = styled.span`
  color: #333;
`;

const GradeScore = styled.span`
  font-weight: 600;
  font-size: 1.1rem;
  color: ${props => props.score >= 70 ? '#28a745' : props.score >= 50 ? '#ffc107' : '#dc3545'};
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

const StudentDashboard = () => {
  const user = useSelector(selectUser);
  const unreadCount = useSelector(selectUnreadCount);
  
  const [classes, setClasses] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch all data in parallel
        const [classesRes, assignmentsRes, resultsRes] = await Promise.all([
          axios.get(`${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/classes`, {
            withCredentials: true,
          }),
          axios.get(`${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/assignments`, {
            withCredentials: true,
          }),
          axios.get(`${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/results/me`, {
            withCredentials: true,
          }),
        ]);

        setClasses(classesRes.data || []);
        
        // Filter and sort assignments: only upcoming, sorted by deadline ascending
        const now = new Date();
        const upcomingAssignments = (assignmentsRes.data || [])
          .filter(assignment => new Date(assignment.deadline) > now)
          .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
          .slice(0, 5); // Show only top 5 upcoming
        setAssignments(upcomingAssignments);
        
        // Show recent results (last 5)
        const recentResults = (resultsRes.data || [])
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .slice(0, 5);
        setResults(recentResults);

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

  const formatDeadline = (deadline) => {
    const date = new Date(deadline);
    const now = new Date();
    const diffTime = date - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    const dateStr = date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    
    if (diffDays === 0) {
      return `${dateStr} (Today!)`;
    } else if (diffDays === 1) {
      return `${dateStr} (Tomorrow)`;
    } else if (diffDays <= 3) {
      return `${dateStr} (${diffDays} days)`;
    }
    return dateStr;
  };

  const isUrgent = (deadline) => {
    const date = new Date(deadline);
    const now = new Date();
    const diffDays = Math.ceil((date - now) / (1000 * 60 * 60 * 24));
    return diffDays <= 3;
  };

  return (
    <DashboardContainer>
      <Header>
        <Title>Student Dashboard</Title>
        <Subtitle>Welcome, {user?.name} {user?.lastname}!</Subtitle>
      </Header>

      {loading ? (
        <LoadingMessage>Loading dashboard data...</LoadingMessage>
      ) : error ? (
        <ErrorMessage>{error}</ErrorMessage>
      ) : (
        <Grid>
          {/* Enrolled Classes */}
          <Card>
            <CardTitle>My Classes</CardTitle>
            {classes.length === 0 ? (
              <EmptyMessage>No enrolled classes</EmptyMessage>
            ) : (
              <List>
                {classes.map((cls) => (
                  <ListItem key={cls._id}>
                    <ClassItem>
                      <ClassName>
                        Grade {cls.grade} - Section {cls.section}
                      </ClassName>
                      <ClassDetails>
                        {cls.stream && `${cls.stream}`}
                      </ClassDetails>
                    </ClassItem>
                  </ListItem>
                ))}
              </List>
            )}
          </Card>

          {/* Upcoming Assignments */}
          <Card>
            <CardTitle>Upcoming Assignments</CardTitle>
            {assignments.length === 0 ? (
              <EmptyMessage>No upcoming assignments</EmptyMessage>
            ) : (
              <List>
                {assignments.map((assignment) => (
                  <ListItem key={assignment._id}>
                    <AssignmentItem>
                      <AssignmentTitle>{assignment.title}</AssignmentTitle>
                      <AssignmentDeadline urgent={isUrgent(assignment.deadline)}>
                        Due: {formatDeadline(assignment.deadline)}
                      </AssignmentDeadline>
                    </AssignmentItem>
                  </ListItem>
                ))}
              </List>
            )}
          </Card>

          {/* Recent Grades */}
          <Card>
            <CardTitle>Recent Grades</CardTitle>
            {results.length === 0 ? (
              <EmptyMessage>No grades available</EmptyMessage>
            ) : (
              <List>
                {results.map((result) => (
                  <ListItem key={result._id}>
                    <GradeItem>
                      <GradeSubject>
                        {result.exam?.classSubject?.subject?.name || 'Subject'}
                      </GradeSubject>
                      <GradeScore score={result.score}>
                        {result.score}/{result.exam?.maxMarks || 100}
                      </GradeScore>
                    </GradeItem>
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

export default StudentDashboard;
