import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import axios from 'axios';
import AttendanceTrendChart from './AttendanceTrendChart';

jest.mock('axios');

const mockStore = configureStore([]);

describe('AttendanceTrendChart', () => {
  let store;

  beforeEach(() => {
    store = mockStore({
      auth: {
        token: 'test-token',
        user: { role: 'Admin' }
      }
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('renders with default date range', async () => {
    const mockData = {
      data: {
        data: [
          { date: '2026-05-01', attendanceRate: 0.95, presentCount: 95, totalCount: 100 },
          { date: '2026-05-02', attendanceRate: 0.92, presentCount: 92, totalCount: 100 }
        ]
      }
    };

    axios.get.mockResolvedValue(mockData);

    render(
      <Provider store={store}>
        <AttendanceTrendChart />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Attendance Trend')).toBeInTheDocument();
    });

    expect(axios.get).toHaveBeenCalledWith(
      '/api/v1/analytics/attendance-trend',
      expect.objectContaining({
        params: expect.objectContaining({
          startDate: expect.any(String),
          endDate: expect.any(String)
        }),
        headers: { Authorization: 'Bearer test-token' }
      })
    );
  });

  it('updates chart when date range changes', async () => {
    const mockData = {
      data: {
        data: [
          { date: '2026-04-01', attendanceRate: 0.90, presentCount: 90, totalCount: 100 }
        ]
      }
    };

    axios.get.mockResolvedValue(mockData);

    render(
      <Provider store={store}>
        <AttendanceTrendChart />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Attendance Trend')).toBeInTheDocument();
    });

    const startDateInput = screen.getByLabelText(/start date/i);
    const endDateInput = screen.getByLabelText(/end date/i);
    const updateButton = screen.getByRole('button', { name: /update chart/i });

    fireEvent.change(startDateInput, { target: { value: '2026-04-01' } });
    fireEvent.change(endDateInput, { target: { value: '2026-04-30' } });
    fireEvent.click(updateButton);

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(2);
    });
  });

  it('renders error message on API failure', async () => {
    axios.get.mockRejectedValue({
      response: { data: { message: 'Unauthorized access' } }
    });

    render(
      <Provider store={store}>
        <AttendanceTrendChart />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText(/unauthorized access/i)).toBeInTheDocument();
    });
  });

  it('shows loading state while fetching data', async () => {
    axios.get.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));

    render(
      <Provider store={store}>
        <AttendanceTrendChart />
      </Provider>
    );

    expect(screen.getByText(/loading attendance data/i)).toBeInTheDocument();
  });

  it('shows message when no data available', async () => {
    axios.get.mockResolvedValue({ data: { data: [] } });

    render(
      <Provider store={store}>
        <AttendanceTrendChart />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText(/no attendance data available/i)).toBeInTheDocument();
    });
  });

  it('disables update button while loading', async () => {
    axios.get.mockImplementation(() => new Promise(() => {}));

    render(
      <Provider store={store}>
        <AttendanceTrendChart />
      </Provider>
    );

    const updateButton = screen.getByRole('button', { name: /loading/i });
    expect(updateButton).toBeDisabled();
  });
});
