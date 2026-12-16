import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen } from '@testing-library/react';

import ProtectedRoute from './ProtectedRoute';

const mockUser = { token: 'token123', role: 'staff' };

jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser.token ? mockUser : null }),
}));

function renderAt(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<p>Home</p>} />
        <Route
          path="/cars"
          element={
            <ProtectedRoute role={['admin', 'staff']}>
              <p>Cars page</p>
            </ProtectedRoute>
          }
        />
        <Route
          path="/cars/create"
          element={
            <ProtectedRoute role={['admin']}>
              <p>Create car</p>
            </ProtectedRoute>
          }
        />
        <Route
          path="/bookings/all"
          element={
            <ProtectedRoute role={['admin', 'staff']}>
              <p>All bookings</p>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Protected route roles', () => {
  beforeEach(() => {
    mockUser.token = 'token123';
    mockUser.role = 'staff';
  });

  it('lets staff open a staff page', () => {
    renderAt('/cars');

    expect(screen.getByText('Cars page')).toBeInTheDocument();
  });

  it('lets admin open an admin page', () => {
    mockUser.role = 'admin';
    renderAt('/cars/create');

    expect(screen.getByText('Create car')).toBeInTheDocument();
  });

  it('sends staff away from an admin page', () => {
    renderAt('/cars/create');

    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.queryByText('Create car')).not.toBeInTheDocument();
  });

  it('sends a customer away from a staff page', () => {
    mockUser.role = 'customer';
    renderAt('/bookings/all');

    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.queryByText('All bookings')).not.toBeInTheDocument();
  });
});
