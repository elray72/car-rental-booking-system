import { MemoryRouter } from 'react-router-dom';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import axiosInstance from '../axiosConfig';
import AllBookings from './AllBookings';

const mockNavigate = jest.fn();

jest.mock('react-router-dom', () => {
  const actual = jest.requireActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const bookingId = 'test-booking-id';
const locationId = 'test-location-id';

const testLocations = [
  {
    _id: locationId,
    code: 'BNE',
    name: 'Brisbane Airport',
  },
];

const testBooking = {
  _id: bookingId,
  reference: 'BK-ABC123',
  owner: { name: 'Alex Customer' },
  car: {
    make: 'Toyota',
    model: 'Corolla',
    location: { _id: locationId, name: 'Brisbane Airport' },
  },
  startDate: '2026-12-20',
  endDate: '2026-12-23',
  listStatus: 'upcoming',
  price: 150,
};

jest.mock('../axiosConfig', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
}));

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { role: 'admin', token: 'token123' },
  }),
}));

function mockBookings({ bookings = [testBooking], totalPages = 1 } = {}) {
  axiosInstance.get.mockImplementation((url) => {
    if (url === '/api/locations') return Promise.resolve({ data: testLocations });
    if (url === '/api/bookings/all') return Promise.resolve({ data: { bookings, totalPages } });
    return Promise.reject(new Error(`Unexpected url ${url}`));
  });
}

function renderPage() {
  render(
    <MemoryRouter>
      <AllBookings />
    </MemoryRouter>,
  );
}

describe('All bookings page', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should show the bookings for an admin', async () => {
    mockBookings();
    renderPage();

    expect(screen.getByRole('heading', { name: /bookings/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('BK-ABC123')).toBeInTheDocument();
    });

    expect(screen.getByText('Alex Customer')).toBeInTheDocument();
    expect(screen.getByText('Toyota Corolla')).toBeInTheDocument();
    expect(screen.getAllByText('Brisbane Airport').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Upcoming').length).toBeGreaterThan(0);
    expect(screen.queryByText('$150')).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /price/i })).not.toBeInTheDocument();
    expect(axiosInstance.get).toHaveBeenCalledWith(
      '/api/bookings/all',
      expect.objectContaining({
        headers: { Authorization: 'Bearer token123' },
        params: expect.objectContaining({ page: 1 }),
      }),
    );
  });

  it('should show a message when there are no bookings', async () => {
    mockBookings({ bookings: [] });
    renderPage();

    await waitFor(() => {
      expect(screen.getByText(/no bookings yet/i)).toBeInTheDocument();
    });
  });

  it('should search by the text in the search box', async () => {
    mockBookings();
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('BK-ABC123')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/search bookings/i), {
      target: { value: 'Alex' },
    });

    await waitFor(() => {
      expect(axiosInstance.get).toHaveBeenCalledWith(
        '/api/bookings/all',
        expect.objectContaining({
          params: expect.objectContaining({ search: 'Alex', page: 1 }),
        }),
      );
    });
  });

  it('should ask for the next page', async () => {
    mockBookings({ totalPages: 3 });
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('BK-ABC123')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /next/i }));

    await waitFor(() => {
      expect(axiosInstance.get).toHaveBeenCalledWith(
        '/api/bookings/all',
        expect.objectContaining({
          params: expect.objectContaining({ page: 2 }),
        }),
      );
    });
  });

  it('should filter by status, location and pickup dates', async () => {
    mockBookings();
    renderPage();

    await waitFor(() => {
      expect(screen.getByRole('option', { name: /brisbane airport/i })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'cancelled' } });
    fireEvent.change(screen.getByLabelText('Location'), { target: { value: locationId } });
    fireEvent.change(screen.getByLabelText('Pickup from'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('Pickup to'), { target: { value: '2026-12-31' } });

    await waitFor(() => {
      expect(axiosInstance.get).toHaveBeenCalledWith(
        '/api/bookings/all',
        expect.objectContaining({
          params: expect.objectContaining({
            status: 'cancelled',
            location: locationId,
            from: '2026-12-01',
            to: '2026-12-31',
            page: 1,
          }),
        }),
      );
    });
  });

  it('should show a message when nothing matches', async () => {
    mockBookings({ bookings: [] });
    renderPage();

    await waitFor(() => {
      expect(screen.getByText(/no bookings yet/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'cancelled' } });

    await waitFor(() => {
      expect(screen.getByText(/no bookings match your criteria/i)).toBeInTheDocument();
    });
  });

  it('should open a booking when a row is selected', async () => {
    mockBookings();
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('BK-ABC123')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('BK-ABC123'));

    expect(mockNavigate).toHaveBeenCalledWith(`/booking/${bookingId}`);
  });
});
