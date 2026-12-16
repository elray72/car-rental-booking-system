import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';

import axiosInstance from '../axiosConfig';
import Locations from './Locations';

const testLocations = [
  {
    _id: '1',
    code: 'BNE',
    name: 'Brisbane Airport',
    address: '1 Airport Drive',
  },
];

jest.mock('../axiosConfig', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
}));

const mockUser = { role: 'admin' };

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: mockUser,
  }),
}));

function renderLocationsPage() {
  render(
    <MemoryRouter>
      <Locations />
    </MemoryRouter>,
  );
}

describe('Locations page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUser.role = 'admin';
  });

  it('should show the locations for an admin', async () => {
    axiosInstance.get.mockResolvedValue({ data: testLocations });
    renderLocationsPage();

    expect(screen.getByRole('heading', { name: /locations/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('BNE')).toBeInTheDocument();
    });

    expect(screen.getByText('Brisbane Airport')).toBeInTheDocument();
    expect(screen.getByText('1 Airport Drive')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /add location/i })).toHaveAttribute(
      'href',
      '/locations/create',
    );
    expect(screen.getByRole('link', { name: /edit/i })).toHaveAttribute(
      'href',
      '/locations/1/edit',
    );
    expect(axiosInstance.get).toHaveBeenCalledWith('/api/locations');
  });

  it('should hide add and edit for staff', async () => {
    mockUser.role = 'staff';
    axiosInstance.get.mockResolvedValue({ data: testLocations });
    renderLocationsPage();

    await waitFor(() => {
      expect(screen.getByText('BNE')).toBeInTheDocument();
    });

    expect(screen.queryByRole('link', { name: /add location/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /edit/i })).not.toBeInTheDocument();
  });

  it('should hide add and edit for a customer', async () => {
    mockUser.role = 'customer';
    axiosInstance.get.mockResolvedValue({ data: testLocations });
    renderLocationsPage();

    await waitFor(() => {
      expect(screen.getByText('BNE')).toBeInTheDocument();
    });

    expect(screen.queryByRole('link', { name: /add location/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /edit/i })).not.toBeInTheDocument();
  });

  it('should show a message when there are no locations', async () => {
    axiosInstance.get.mockResolvedValue({ data: [] });
    renderLocationsPage();

    await waitFor(() => {
      expect(screen.getByText(/no locations yet/i)).toBeInTheDocument();
    });
  });

  it('should show an error when locations cannot be loaded', async () => {
    axiosInstance.get.mockRejectedValue(new Error('Network error'));
    renderLocationsPage();

    await waitFor(() => {
      expect(screen.getByText(/network error/i)).toBeInTheDocument();
    });
  });
});
