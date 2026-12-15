import { MemoryRouter } from 'react-router-dom';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

import axiosInstance from '../axiosConfig';
import LocationForm from './LocationForm';

const testLocation = {
  name: 'Brisbane Airport',
  code: 'BNE',
  address: '1 Airport Drive',
};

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

function renderLocationForm() {
  render(
    <MemoryRouter>
      <LocationForm />
    </MemoryRouter>,
  );
}

function fillLocationForm() {
  fireEvent.change(screen.getByLabelText(/name/i), {
    target: { value: testLocation.name },
  });
  fireEvent.change(screen.getByLabelText(/code/i), {
    target: { value: testLocation.code },
  });
  fireEvent.change(screen.getByLabelText(/address/i), {
    target: { value: testLocation.address },
  });
}

describe('Location form', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    window.confirm = jest.fn(() => true);
  });

  it('should render the add location form', () => {
    renderLocationForm();

    expect(screen.getByRole('heading', { name: /add location/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add location/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to locations/i })).toHaveAttribute(
      'href',
      '/locations',
    );
    expect(screen.queryByRole('button', { name: /delete location/i })).not.toBeInTheDocument();
  });

  it('should show validation errors for required fields', async () => {
    renderLocationForm();

    fireEvent.click(screen.getByRole('button', { name: /add location/i }));

    await waitFor(() => {
      expect(screen.getByText(/name is required/i)).toBeInTheDocument();
      expect(screen.getByText(/code is required/i)).toBeInTheDocument();
      expect(screen.getByText(/address is required/i)).toBeInTheDocument();
    });
  });

  it('should create a location and go back to the list', async () => {
    axiosInstance.post.mockResolvedValue({ data: testLocation });
    renderLocationForm();

    fillLocationForm();
    fireEvent.click(screen.getByRole('button', { name: /add location/i }));

    await waitFor(() => {
      expect(axiosInstance.post).toHaveBeenCalledWith(
        '/api/locations',
        testLocation,
        { headers: { Authorization: 'Bearer token123' } },
      );
    });
    expect(mockNavigate).toHaveBeenCalledWith('/locations');
  });

  it('should show an error when the location code already exists', async () => {
    axiosInstance.post.mockRejectedValue({
      response: {
        status: 409,
        data: { message: 'Location already exists' },
      },
    });
    renderLocationForm();

    fillLocationForm();
    fireEvent.click(screen.getByRole('button', { name: /add location/i }));

    await waitFor(() => {
      expect(screen.getByText(/location already exists/i)).toBeInTheDocument();
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('should load a location and save changes', async () => {
    mockParams = { id: '1' };
    axiosInstance.get.mockResolvedValue({ data: { _id: '1', ...testLocation } });
    axiosInstance.put.mockResolvedValue({ data: testLocation });
    renderLocationForm();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /edit location/i })).toBeInTheDocument();
    });

    expect(screen.getByLabelText(/name/i)).toHaveValue(testLocation.name);
    expect(axiosInstance.get).toHaveBeenCalledWith('/api/locations/1', {
      headers: { Authorization: 'Bearer token123' },
    });

    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(axiosInstance.put).toHaveBeenCalledWith(
        '/api/locations/1',
        testLocation,
        { headers: { Authorization: 'Bearer token123' } },
      );
    });
    expect(mockNavigate).toHaveBeenCalledWith('/locations');
  });

  it('should delete a location after confirming', async () => {
    mockParams = { id: '1' };
    axiosInstance.get.mockResolvedValue({ data: { _id: '1', ...testLocation } });
    axiosInstance.delete.mockResolvedValue({ data: { message: 'Location deleted' } });
    renderLocationForm();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /delete location/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /delete location/i }));

    await waitFor(() => {
      expect(axiosInstance.delete).toHaveBeenCalledWith('/api/locations/1', {
        headers: { Authorization: 'Bearer token123' },
      });
    });
    expect(window.confirm).toHaveBeenCalledWith('Delete this location?');
    expect(mockNavigate).toHaveBeenCalledWith('/locations');
  });
});
