import { act, render, waitFor } from '@testing-library/react';

import axiosInstance from '../axiosConfig';
import { AuthProvider } from './AuthContext';

function setUserCookie() {
  const user = { email: 'tommy@mailinator.com', token: 'token123', role: 'customer' };
  document.cookie = `userData=${encodeURIComponent(JSON.stringify(user))}; path=/`;
}

function clearUserCookie() {
  document.cookie = 'userData=; max-age=0; path=/';
}

function rejectHandler() {
  const handler = axiosInstance.interceptors.response.handlers.find(
    (entry) => entry && entry.rejected,
  );
  return handler.rejected;
}

describe('Unauthorized API responses', () => {
  const assign = jest.fn();
  const originalLocation = window.location;

  beforeEach(() => {
    clearUserCookie();
    assign.mockClear();
    delete window.location;
    window.location = { pathname: '/cars', assign };
  });

  afterEach(() => {
    window.location = originalLocation;
    clearUserCookie();
  });

  it('clears the session and redirects to login on a 401', async () => {
    setUserCookie();
    render(
      <AuthProvider>
        <div>Cars</div>
      </AuthProvider>,
    );

    await act(async () => {
      await expect(
        rejectHandler()({
          response: { status: 401 },
          config: { url: '/api/bookings/all' },
        }),
      ).rejects.toEqual(expect.objectContaining({ response: { status: 401 } }));
    });

    await waitFor(() => {
      expect(document.cookie).not.toContain('userData=');
    });
    expect(assign).toHaveBeenCalledWith('/login');
  });

  it('leaves a failed login on the form', async () => {
    setUserCookie();
    render(
      <AuthProvider>
        <div>Login</div>
      </AuthProvider>,
    );

    await act(async () => {
      await expect(
        rejectHandler()({
          response: { status: 401, data: { message: 'Invalid email or password' } },
          config: { url: '/api/auth/login' },
        }),
      ).rejects.toBeTruthy();
    });

    expect(document.cookie).toContain('userData=');
    expect(assign).not.toHaveBeenCalled();
  });
});
