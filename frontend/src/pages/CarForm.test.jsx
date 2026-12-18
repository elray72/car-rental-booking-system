import { MemoryRouter } from 'react-router-dom';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import axiosInstance from '../axiosConfig';
import CarForm from './CarForm';

const carId = 'test-car-id';
const locationId = 'test-location-id';

const testLocations = [
  {
    _id: locationId,
    name: 'Brisbane Airport',
    code: 'BNE',
  },
];

const testCar = {
  _id: carId,
  nickname: 'Sunny',
  rego: 'ABC123',
  make: 'Toyota',
  model: 'Corolla',
  year: 2020,
  color: 'White',
  dailyRate: 50,
  location: { _id: locationId, name: 'Brisbane Airport', code: 'BNE' },
  tags: ['small'],
  status: 'Active',
};

const authHeader = { headers: { Authorization: 'Bearer token123' } };

jest.mock('../axiosConfig', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
}));

const mockNavigate = jest.fn();
let mockParams = {};

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
  useParams: () => mockParams,
}));

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { token: 'token123', role: 'admin' },
  }),
}));

function mockFormRequests(car) {
  axiosInstance.get.mockImplementation((url) => {
    if (url === '/api/locations') return Promise.resolve({ data: testLocations });
    if (url === '/api/cars/tags') return Promise.resolve({ data: ['small', 'suv'] });
    if (url === `/api/cars/${carId}`) return Promise.resolve({ data: car });
    return Promise.reject(new Error(`Unexpected url ${url}`));
  });
}

function renderCarForm() {
  render(
    <MemoryRouter>
      <CarForm />
    </MemoryRouter>,
  );
}

function fillCarForm() {
  fireEvent.change(screen.getByLabelText(/make/i), { target: { value: testCar.make } });
  fireEvent.change(screen.getByLabelText(/model/i), { target: { value: testCar.model } });
  fireEvent.change(screen.getByLabelText(/year/i), { target: { value: String(testCar.year) } });
  fireEvent.change(screen.getByLabelText(/nickname/i), { target: { value: testCar.nickname } });
  fireEvent.change(screen.getByLabelText(/rego/i), { target: { value: testCar.rego } });
  fireEvent.change(screen.getByLabelText(/colour/i), { target: { value: testCar.color } });
  fireEvent.change(screen.getByLabelText(/daily rate/i), {
    target: { value: String(testCar.dailyRate) },
  });
  fireEvent.change(screen.getByLabelText(/location/i), { target: { value: locationId } });
  fireEvent.change(screen.getByLabelText(/status/i), { target: { value: 'Active' } });
}

describe('Car form', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    mockFormRequests(testCar);
    window.confirm = jest.fn(() => true);
  });

  it('should render the add car form', async () => {
    renderCarForm();

    expect(await screen.findByRole('heading', { name: /add car/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add car/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to cars/i })).toHaveAttribute('href', '/cars');
    expect(screen.queryByRole('button', { name: /delete car/i })).not.toBeInTheDocument();
  });

  it('should show validation errors for required fields', async () => {
    renderCarForm();

    fireEvent.click(await screen.findByRole('button', { name: /add car/i }));

    await waitFor(() => {
      expect(screen.getByText(/nickname is required/i)).toBeInTheDocument();
      expect(screen.getByText(/rego is required/i)).toBeInTheDocument();
      expect(screen.getByText(/make is required/i)).toBeInTheDocument();
      expect(screen.getByText(/please enter a valid year/i)).toBeInTheDocument();
      expect(screen.getByText(/location is required/i)).toBeInTheDocument();
      expect(screen.getByText(/status must be active or retired/i)).toBeInTheDocument();
    });
  });

  it('should create a car and go back to the list', async () => {
    axiosInstance.post.mockResolvedValue({ data: testCar });
    renderCarForm();

    await screen.findByRole('heading', { name: /add car/i });
    fillCarForm();
    fireEvent.click(screen.getByRole('button', { name: /add car/i }));

    await waitFor(() => {
      expect(axiosInstance.post).toHaveBeenCalledWith(
        '/api/cars',
        expect.any(FormData),
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: 'Bearer token123' }),
        }),
      );
    });
    const body = axiosInstance.post.mock.calls[0][1];
    expect(body.get('nickname')).toBe(testCar.nickname);
    expect(body.get('rego')).toBe(testCar.rego);
    expect(body.get('make')).toBe(testCar.make);
    expect(body.get('model')).toBe(testCar.model);
    expect(body.get('year')).toBe(String(testCar.year));
    expect(body.get('color')).toBe(testCar.color);
    expect(body.get('dailyRate')).toBe(String(testCar.dailyRate));
    expect(body.get('location')).toBe(locationId);
    expect(body.get('tags')).toBe('[]');
    expect(body.get('status')).toBe('Active');
    expect(body.get('image')).toBeNull();
    expect(mockNavigate).toHaveBeenCalledWith('/cars');
  });

  it('should show the picture after it is chosen', async () => {
    const previewUrl = 'blob:car-preview';
    const original = URL.createObjectURL;
    URL.createObjectURL = jest.fn(() => previewUrl);
    renderCarForm();

    await screen.findByRole('heading', { name: /add car/i });
    const file = new File(['img'], 'car.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText(/^image$/i), { target: { files: [file] } });

    expect(screen.getByRole('img', { name: 'Car' })).toHaveAttribute('src', previewUrl);
    URL.createObjectURL = original;
  });

  it('should reject a file that is not an image', async () => {
    renderCarForm();

    await screen.findByRole('heading', { name: /add car/i });
    fillCarForm();
    const file = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(screen.getByLabelText(/^image$/i), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: /add car/i }));

    expect(
      await screen.findByText(/please choose a jpeg, png, or webp image/i),
    ).toBeInTheDocument();
    expect(axiosInstance.post).not.toHaveBeenCalled();
  });

  it('should show an error when the rego already exists', async () => {
    axiosInstance.post.mockRejectedValue({
      response: {
        data: { message: 'A car with this rego already exists', field: 'rego' },
      },
    });
    renderCarForm();

    await screen.findByRole('heading', { name: /add car/i });
    fillCarForm();
    fireEvent.click(screen.getByRole('button', { name: /add car/i }));

    await waitFor(() => {
      expect(screen.getByText(/a car with this rego already exists/i)).toBeInTheDocument();
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('should load a car and save changes', async () => {
    mockParams = { id: carId };
    jest.spyOn(window, 'alert').mockImplementation(() => {});
    axiosInstance.put.mockResolvedValue({ data: testCar });
    renderCarForm();

    expect(await screen.findByRole('heading', { name: /edit car/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/nickname/i)).toHaveValue(testCar.nickname);
    expect(screen.getByLabelText(/rego/i)).toHaveValue(testCar.rego);
    expect(axiosInstance.get).toHaveBeenCalledWith(`/api/cars/${carId}`, authHeader);

    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(axiosInstance.put).toHaveBeenCalledWith(
        `/api/cars/${carId}`,
        expect.any(FormData),
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: 'Bearer token123' }),
        }),
      );
    });
    const body = axiosInstance.put.mock.calls[0][1];
    expect(body.get('tags')).toBe(JSON.stringify(['small']));
    expect(body.get('image')).toBeNull();
    expect(window.alert).toHaveBeenCalledWith('Car saved.');
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('should show an error when the car cannot be loaded', async () => {
    mockParams = { id: carId };
    axiosInstance.get.mockRejectedValue({
      response: { data: { message: 'Car not found' } },
    });
    renderCarForm();

    expect(await screen.findByText(/car not found/i)).toBeInTheDocument();
  });

  it('should delete a car after confirming', async () => {
    mockParams = { id: carId };
    axiosInstance.delete.mockResolvedValue({ data: { message: 'Car deleted' } });
    renderCarForm();

    fireEvent.click(await screen.findByRole('button', { name: /delete car/i }));

    await waitFor(() => {
      expect(axiosInstance.delete).toHaveBeenCalledWith(`/api/cars/${carId}`, authHeader);
    });
    expect(window.confirm).toHaveBeenCalledWith('Delete this car?');
    expect(mockNavigate).toHaveBeenCalledWith('/cars');
  });

  it('should keep the car when it has a booking', async () => {
    mockParams = { id: carId };
    axiosInstance.delete.mockRejectedValue({
      response: {
        status: 409,
        data: { message: 'This car has bookings and cannot be deleted' },
      },
    });
    renderCarForm();

    fireEvent.click(await screen.findByRole('button', { name: /delete car/i }));

    expect(
      await screen.findByText(/this car has bookings and cannot be deleted/i),
    ).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
