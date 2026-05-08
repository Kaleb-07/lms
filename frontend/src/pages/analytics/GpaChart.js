import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import axios from 'axios';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import styled from 'styled-components';

const Container = styled.div`
  padding: 2rem;
  max-width: 1200px;
  margin: 0 auto;
`;

const Title = styled.h1`
  font-size: 2rem;
  margin-bottom: 1.5rem;
  color: #333;
`;

const ErrorMessage = styled.div`
  padding: 1rem;
  background-color: #fee;
  border: 1px solid #fcc;
  border-radius: 4px;
  color: #c33;
  margin-bottom: 1rem;
`;

const LoadingMessage = styled.div`
  padding: 2rem;
  text-align: center;
  font-size: 1.2rem;
  color: #666;
`;

const ChartContainer = styled.div`
  background: white;
  padding: 2rem;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
`;

const GpaChart = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const token = useSelector((state) => state.auth.token);

  useEffect(() => {
    const fetchGpaData = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await axios.get('/api/v1/analytics/gpa-by-class', {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        // Transform data for recharts
        const chartData = response.data.data.map(item => ({
          name: `Grade ${item.grade} - ${item.section}`,
          gpa: parseFloat(item.averageGpa.toFixed(2)),
          students: item.studentCount
        }));
        
        setData(chartData);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load GPA data');
      } finally {
        setLoading(false);
      }
    };

    fetchGpaData();
  }, [token]);

  if (loading) {
    return (
      <Container>
        <LoadingMessage>Loading GPA data...</LoadingMessage>
      </Container>
    );
  }

  if (error) {
    return (
      <Container>
        <Title>GPA by Class</Title>
        <ErrorMessage>{error}</ErrorMessage>
      </Container>
    );
  }

  return (
    <Container>
      <Title>GPA by Class</Title>
      <ChartContainer>
        <ResponsiveContainer width="100%" height={400}>
          <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis domain={[0, 4]} />
            <Tooltip />
            <Legend />
            <Bar dataKey="gpa" fill="#8884d8" name="Average GPA" />
          </BarChart>
        </ResponsiveContainer>
      </ChartContainer>
    </Container>
  );
};

export default GpaChart;
