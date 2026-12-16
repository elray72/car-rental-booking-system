import { MemoryRouter } from 'react-router-dom';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import axiosInstance from '../axiosConfig';
import Cars from './Cars';

const carId = 'test-car-id';
const locationId = 'test-location-id';

const testLocations = [
  {
    _id: locationId,
    code: 'BNE',
    name: 'Brisbane Airport',
  },
];

const testCars = [
  {
    _id: carId,
    make: 'Toyota',
    model: 'Corolla',
    year: 2020,
    nickname: 'Sunny',
    rego: 'ABC123',
    color: 'White',
    dailyRate: 50,
    location: { _id: locationId, code: 'BNE', name: 'Brisbane Airport' },
    tags: ['small'],
    status: 'Active',
  },
];

jest.mock('../axiosConfig', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
}));

const mockUser = { role: 'admin', token: 'token123' };

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: mockUser,
  }),
}));

function mockCarList(cars = testCars) {
  axiosInstance.get.mockImplementation((url) => {
    if (url === '/api/cars') return Promise.resolve({ data: cars });
    if (url === '/api/cars/tags') return Promise.resolve({ data: ['small', 'suv'] });
    if (url === '/api/locations') return Promise.resolve({ data: testLocations });
    return Promise.reject(new Error(`Unexpected url ${url}`));
  });
}

function renderCarsPage() {
  render(
    <MemoryRouter>
      <Cars />
    </MemoryRouter>,
  );
}

describe('Cars page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUser.role = 'admin';
  });

  it('should show the cars for an admin', async () => {
    mockCarList();
    renderCarsPage();

    expect(screen.getByRole('heading', { name: /cars/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Sunny')).toBeInTheDocument();
    });

    expect(screen.getByText('Toyota')).toBeInTheDocument();
    expect(screen.getByText('Corolla')).toBeInTheDocument();
    expect(screen.getByText('ABC123')).toBeInTheDocument();
    expect(screen.getByText('Brisbane Airport')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /add car/i })).toHaveAttribute('href', '/cars/create');
    expect(screen.getByRole('link', { name: /edit/i })).toHaveAttribute(
      'href',
      `/cars/${carId}/edit`,
    );
    expect(axiosInstance.get).toHaveBeenCalledWith('/api/cars', {
      headers: { Authorization: 'Bearer token123' },
    });
  });

  it('should hide add and edit for staff', async () => {
    mockUser.role = 'staff';
    mockCarList();
    renderCarsPage();

    await waitFor(() => {
      expect(screen.getByText('Sunny')).toBeInTheDocument();
    });

    expect(screen.queryByRole('link', { name: /add car/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /edit/i })).not.toBeInTheDocument();
  });

  it('should hide add and edit for a customer', async () => {
    mockUser.role = 'customer';
    mockCarList();
    renderCarsPage();

    await waitFor(() => {
      expect(screen.getByText('Sunny')).toBeInTheDocument();
    });

    expect(screen.queryByRole('link', { name: /add car/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /edit/i })).not.toBeInTheDocument();
  });

  it('should show a message when there are no cars', async () => {
    mockCarList([]);
    renderCarsPage();

    await waitFor(() => {
      expect(screen.getByText(/no cars yet/i)).toBeInTheDocument();
    });
  });

  it('should filter cars by status', async () => {
    mockCarList();
    renderCarsPage();

    await waitFor(() => {
      expect(screen.getByText('Sunny')).toBeInTheDocument();
    });

    const statusSelect = screen.getAllByRole('combobox')[1];
    fireEvent.change(statusSelect, { target: { value: 'Retired' } });

    expect(screen.getByText(/no cars match your criteria/i)).toBeInTheDocument();
    expect(screen.queryByText('Sunny')).not.toBeInTheDocument();
  });
});
