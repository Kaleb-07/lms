import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import axios from 'axios';
import GpaChart from './GpaChart';

jest.mock('axios');

const mockStore = configureStore([]);

describe('GpaChart', () => {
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

  it('renders loading state initially', () => {
    axios.get.mockImplementation(() => new Promise(() => {}));
    render(
      <Provider store={store}>
        <GpaChart />
      </Provider>
    );
    expect(screen.getByText(/loading gpa data/i)).toBeInTheDocument();
  });

  it('renders GPA chart with data', async () => {
    const mockData = {
      data: {
        data: [
          { grade: 9, section: 'A', averageGpa: 3.5, studentCount: 25 },
          { grade: 10, section: 'B', averageGpa: 3.2, studentCount: 30 }
        ]
      }
    };

    axios.get.mockResolvedValue(mockData);

    render(
      <Provider store={store}>
        <GpaChart />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('GPA by Class')).toBeInTheDocument();
    });

    expect(axios.get).toHaveBeenCalledWith(
      '/api/v1/analytics/gpa-by-class',
      { headers: { Authorization: 'Bearer test-token' } }
    );
  });

  it('renders error message on API failure', async () => {
    axios.get.mockRejectedValue({
      response: { data: { message: 'Failed to fetch data' } }
    });

    render(
      <Provider store={store}>
        <GpaChart />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText(/failed to fetch data/i)).toBeInTheDocument();
    });
  });

  it('renders generic error message when no specific error provided', async () => {
    axios.get.mockRejectedValue(new Error('Network error'));

    render(
      <Provider store={store}>
        <GpaChart />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText(/failed to load gpa data/i)).toBeInTheDocument();
    });
  });
});
