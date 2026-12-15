import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import axiosInstance from '../../axiosConfig';
import Booking from './Booking';
import BookingConfirmation from './BookingConfirmation';
import BookingSearchResults from './BookingSearchResults';
import BookingSummary from './BookingSummary';

const user = {
  name: 'Tommy Test',
  email: 'tommy@mailinator.com',
  token: 'token123',
  role: 'customer',
};

const location = {
  _id: 'loc1',
  code: 'BNE',
  name: 'Brisbane Airport',
  address: '1 Airport Drive',
};

const car = {
  _id: 'car1',
  make: 'Toyota',
  model: 'Corolla',
  nickname: 'Sunny',
  year: 2022,
  dailyRate: 50,
  tags: ['automatic'],
  location: { code: 'BNE', name: 'Brisbane Airport' },
};

const pickupDate = '2026-12-20';
const returnDate = '2026-12-23';

jest.mock('../../axiosConfig', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user }),
}));

function renderBookingFlow() {
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<Booking />} />
        <Route path="/booking/search" element={<BookingSearchResults />} />
        <Route path="/booking/summary" element={<BookingSummary />} />
        <Route path="/booking/confirmation" element={<BookingConfirmation />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function searchForCars() {
  await waitFor(() => {
    expect(screen.getByRole('option', { name: /brisbane airport \(bne\)/i })).toBeInTheDocument();
    expect(screen.getByText(/toyota corolla/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Toyota Corolla' })).toHaveTextContent('No photo');
  });

  fireEvent.change(screen.getByLabelText(/pickup location/i), {
    target: { value: location.code },
  });
  fireEvent.change(screen.getByLabelText(/pickup date/i), {
    target: { value: pickupDate },
  });
  fireEvent.change(screen.getByLabelText(/return date/i), {
    target: { value: returnDate },
  });
  fireEvent.click(screen.getByRole('button', { name: /search cars/i }));
  await screen.findByRole('button', { name: /^book$/i });
}

describe('Booking flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    axiosInstance.get.mockImplementation((url) => {
      if (url === '/api/locations') return Promise.resolve({ data: [location] });
      if (url === '/api/cars/featured') return Promise.resolve({ data: [car] });
      if (url === '/api/cars/available') return Promise.resolve({ data: [car] });
      return Promise.reject(new Error(`Unexpected request ${url}`));
    });
  });

  it('searches for a car and confirms the booking', async () => {
    const booking = {
      _id: 'booking1',
      status: 'Confirmed',
      startDate: pickupDate,
      endDate: returnDate,
      car,
    };
    axiosInstance.post.mockResolvedValue({ data: booking });
    renderBookingFlow();

    await searchForCars();

    expect(await screen.findByRole('heading', { name: /search results/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /1 car available/i })).toBeInTheDocument();
    expect(screen.getByText(/total \$150 for 3 days/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Toyota Corolla' })).toHaveTextContent('No photo');

    fireEvent.click(screen.getByRole('button', { name: /^book$/i }));

    expect(
      await screen.findByRole('heading', { name: /confirm your booking/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('$150')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Toyota Corolla' })).toHaveTextContent('No photo');

    fireEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(axiosInstance.post).toHaveBeenCalledWith(
        '/api/bookings',
        { car: car._id, startDate: pickupDate, endDate: returnDate },
        { headers: { Authorization: `Bearer ${user.token}` } },
      );
    });
    expect(
      await screen.findByRole('heading', { name: /booking confirmation/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByText('Toyota Corolla')).toBeInTheDocument();
  });

  it('keeps the search on the home page when the location is missing', async () => {
    renderBookingFlow();

    fireEvent.click(screen.getByRole('button', { name: /search cars/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('A valid location is required');
    expect(screen.getByRole('heading', { name: /find a car/i })).toBeInTheDocument();
    expect(axiosInstance.get).not.toHaveBeenCalledWith('/api/cars/available', expect.anything());
  });

  it('shows a conflict when the car is taken before confirmation', async () => {
    axiosInstance.post.mockRejectedValue({
      response: {
        status: 409,
        data: { message: 'This car is not available for the selected dates' },
      },
    });
    renderBookingFlow();

    await searchForCars();
    fireEvent.click(await screen.findByRole('button', { name: /^book$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This car is not available for the selected dates',
    );
    expect(
      screen.queryByRole('heading', { name: /booking confirmation/i }),
    ).not.toBeInTheDocument();
  });
});
