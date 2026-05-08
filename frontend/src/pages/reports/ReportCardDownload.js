/**
 * ReportCardDownload Component
 * Student selector + download button that hits /api/v1/reports/:studentId
 * Accessible to Admin and Homeroom_Teacher
 * Validates: Requirements 8.1, 8.2
 */

import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { selectUser } from '../../store/slices/authSlice';
import axios from 'axios';
import styled from 'styled-components';
import { toast } from 'react-toastify';
import { FaDownload, FaFileAlt, FaSpinner } from 'react-icons/fa';

// Styled Components
const Container = styled.div`
  max-width: 900px;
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

const Description = styled.p`
  font-size: 1rem;
  color: #666;
  margin-bottom: 1.5rem;
`;

const Card = styled.div`
  background: white;
  border-radius: 8px;
  padding: 2rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
`;

const FormGroup = styled.div`
  margin-bottom: 1.5rem;
`;

const Label = styled.label`
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 600;
  color: #333;
  font-size: 0.95rem;
`;

const Select = styled.select`
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #dee2e6;
  border-radius: 4px;
  font-size: 1rem;
  background: white;
  color: #333;
  cursor: pointer;
  transition: border-color 0.2s;

  &:focus {
    outline: none;
    border-color: #007bff;
    box-shadow: 0 0 0 3px rgba(0, 123, 255, 0.1);
  }

  &:disabled {
    background: #f8f9fa;
    cursor: not-allowed;
    opacity: 0.6;
  }
`;

const ButtonGroup = styled.div`
  display: flex;
  gap: 1rem;
  margin-top: 2rem;
`;

const Button = styled.button`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1.5rem;
  background: ${(props) => (props.disabled ? '#6c757d' : '#007bff')};
  color: white;
  border: none;
  border-radius: 4px;
  font-size: 1rem;
  font-weight: 600;
  cursor: ${(props) => (props.disabled ? 'not-allowed' : 'pointer')};
  transition: background 0.2s;
  opacity: ${(props) => (props.disabled ? 0.6 : 1)};

  &:hover:not(:disabled) {
    background: #0056b3;
  }

  &:focus {
    outline: 2px solid #007bff;
    outline-offset: 2px;
  }
`;

const LoadingMessage = styled.div`
  text-align: center;
  padding: 2rem;
  color: #666;
  font-size: 1rem;
`;

const ErrorMessage = styled.div`
  background: #f8d7da;
  border: 1px solid #f5c6cb;
  border-radius: 4px;
  padding: 1rem;
  color: #721c24;
  margin-bottom: 1rem;
`;

const InfoMessage = styled.div`
  background: #d1ecf1;
  border: 1px solid #bee5eb;
  border-radius: 4px;
  padding: 1rem;
  color: #0c5460;
  margin-bottom: 1rem;
`;

const StudentInfo = styled.div`
  background: #f8f9fa;
  border-radius: 4px;
  padding: 1rem;
  margin-top: 1rem;
`;

const InfoRow = styled.div`
  display: flex;
  justify-content: space-between;
  padding: 0.5rem 0;
  border-bottom: 1px solid #dee2e6;

  &:last-child {
    border-bottom: none;
  }
`;

const InfoLabel = styled.span`
  font-weight: 600;
  color: #666;
`;

const InfoValue = styled.span`
  color: #333;
`;

const ReportCardDownload = () => {
  const user = useSelector(selectUser);
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState(null);

  // Fetch students based on user role
  useEffect(() => {
    const fetchStudents = async () => {
      try {
        setLoading(true);
        setError(null);

        if (user.role === 'Admin') {
          // Admin can see all students
          const response = await axios.get(
            `${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/users`,
            { withCredentials: true }
          );

          const allUsers = response.data.data || [];
          const studentList = allUsers.filter((u) => u.role === 'Student');
          setStudents(studentList);
        } else if (user.role === 'Homeroom_Teacher') {
          // Homeroom teacher can only see students in their class
          // First, find the class where this user is the homeroom teacher
          const classesResponse = await axios.get(
            `${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/classes`,
            { withCredentials: true }
          );

          const classes = classesResponse.data.data || classesResponse.data || [];
          const myClass = classes.find(
            (c) => c.homeroomTeacher && c.homeroomTeacher._id === user._id
          );

          if (myClass && myClass.students) {
            // Fetch full student details
            const usersResponse = await axios.get(
              `${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/users`,
              { withCredentials: true }
            );

            const allUsers = usersResponse.data.data || [];
            const myStudents = allUsers.filter(
              (u) =>
                u.role === 'Student' &&
                myClass.students.some((s) => s._id === u._id || s === u._id)
            );
            setStudents(myStudents);
          } else {
            setStudents([]);
          }
        }

        setLoading(false);
      } catch (err) {
        console.error('Error fetching students:', err);
        setError('Failed to load students');
        toast.error('Failed to load students');
        setLoading(false);
      }
    };

    if (user) {
      fetchStudents();
    }
  }, [user]);

  // Update selected student info when selection changes
  useEffect(() => {
    if (selectedStudentId) {
      const student = students.find((s) => s._id === selectedStudentId);
      setSelectedStudent(student || null);
    } else {
      setSelectedStudent(null);
    }
  }, [selectedStudentId, students]);

  // Handle download report card
  const handleDownload = async () => {
    if (!selectedStudentId) {
      toast.error('Please select a student');
      return;
    }

    try {
      setDownloading(true);

      // Make request to download PDF
      const response = await axios.get(
        `${process.env.REACT_APP_LOCALHOST_PUBLIC_API}/v1/reports/${selectedStudentId}`,
        {
          withCredentials: true,
          responseType: 'blob', // Important for binary data
        }
      );

      // Create a blob from the PDF data
      const blob = new Blob([response.data], { type: 'application/pdf' });

      // Create a temporary URL for the blob
      const url = window.URL.createObjectURL(blob);

      // Create a temporary anchor element and trigger download
      const link = document.createElement('a');
      link.href = url;
      link.download = `report-card-${selectedStudent?.name || 'student'}-${
        selectedStudent?.lastname || ''
      }.pdf`;
      document.body.appendChild(link);
      link.click();

      // Clean up
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success('Report card downloaded successfully!');
      setDownloading(false);
    } catch (err) {
      console.error('Error downloading report card:', err);
      const errorMessage =
        err.response?.data?.message ||
        'Failed to download report card. Please try again.';
      setError(errorMessage);
      toast.error(errorMessage);
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <Container>
        <LoadingMessage>Loading students...</LoadingMessage>
      </Container>
    );
  }

  return (
    <Container>
      <Header>
        <Title>
          <FaFileAlt style={{ marginRight: '0.5rem' }} />
          Download Report Card
        </Title>
        <Description>
          Generate and download PDF report cards for students. Report cards
          include academic performance, GPA, and attendance summary.
        </Description>
      </Header>

      {error && <ErrorMessage>{error}</ErrorMessage>}

      {students.length === 0 ? (
        <InfoMessage>
          {user.role === 'Homeroom_Teacher'
            ? 'No students found in your homeroom class. Please contact an administrator.'
            : 'No students found in the system. Please create student accounts first.'}
        </InfoMessage>
      ) : (
        <Card>
          <FormGroup>
            <Label htmlFor="studentSelect">Select Student</Label>
            <Select
              id="studentSelect"
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              disabled={downloading}
            >
              <option value="">-- Select a student --</option>
              {students.map((student) => (
                <option key={student._id} value={student._id}>
                  {student.name} {student.lastname} ({student.email})
                  {student.grade ? ` - Grade ${student.grade}` : ''}
                </option>
              ))}
            </Select>
          </FormGroup>

          {selectedStudent && (
            <StudentInfo>
              <InfoRow>
                <InfoLabel>Name:</InfoLabel>
                <InfoValue>
                  {selectedStudent.name} {selectedStudent.lastname}
                </InfoValue>
              </InfoRow>
              <InfoRow>
                <InfoLabel>Email:</InfoLabel>
                <InfoValue>{selectedStudent.email}</InfoValue>
              </InfoRow>
              {selectedStudent.grade && (
                <InfoRow>
                  <InfoLabel>Grade:</InfoLabel>
                  <InfoValue>{selectedStudent.grade}</InfoValue>
                </InfoRow>
              )}
              {selectedStudent.classSection && (
                <InfoRow>
                  <InfoLabel>Class:</InfoLabel>
                  <InfoValue>
                    {typeof selectedStudent.classSection === 'object'
                      ? `${selectedStudent.classSection.grade}${selectedStudent.classSection.section}`
                      : 'Enrolled'}
                  </InfoValue>
                </InfoRow>
              )}
            </StudentInfo>
          )}

          <ButtonGroup>
            <Button
              onClick={handleDownload}
              disabled={!selectedStudentId || downloading}
            >
              {downloading ? (
                <>
                  <FaSpinner className="fa-spin" />
                  Generating PDF...
                </>
              ) : (
                <>
                  <FaDownload />
                  Download Report Card
                </>
              )}
            </Button>
          </ButtonGroup>
        </Card>
      )}
    </Container>
  );
};

export default ReportCardDownload;
