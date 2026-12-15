import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BounceLoader } from 'react-spinners';

import axiosInstance from '../axiosConfig';
import Button from '../components/common/Button';
import StatusTag from '../components/common/StatusTag';
import { useAuth } from '../context/AuthContext';
import { authConfig, formatDay } from '../helpers';

const STATUS_LABELS = {
  upcoming: 'Upcoming',
  active: 'Active',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const STATUS_VARIANTS = {
  upcoming: 'warning',
  active: 'success',
  completed: 'success',
  cancelled: 'error',
};

const AllBookings = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [locations, setLocations] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({
    status: '',
    locationId: '',
    from: '',
    to: '',
    search: '',
  });

  useEffect(() => {
    const fetchLocations = async () => {
      try {
        const response = await axiosInstance.get('/api/locations');
        setLocations(response.data);
      } catch (err) {
        setError(err.response?.data?.message || err.message);
      }
    };
    fetchLocations();
  }, []);

  useEffect(() => {
    const fetchBookings = async () => {
      setLoading(true);
      setError('');
      try {
        const response = await axiosInstance.get('/api/bookings/all', {
          ...authConfig(user.token),
          params: {
            page,
            status: filters.status,
            location: filters.locationId,
            from: filters.from,
            to: filters.to,
            search: filters.search,
          },
        });
        setBookings(response.data.bookings);
        setTotalPages(response.data.totalPages || 1);
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load bookings.');
      } finally {
        setLoading(false);
      }
    };
    fetchBookings();
  }, [user.token, page, filters]);

  const setFilter = (key) => (event) => {
    setPage(1);
    setFilters((current) => ({ ...current, [key]: event.target.value }));
  };

  const hasFilters =
    filters.status || filters.locationId || filters.from || filters.to || filters.search;

  return (
    <div className="max-w-6xl mx-auto mt-10 px-4">
      <h1 className="text-2xl font-bold mb-6 text-start">Bookings</h1>
      <div className="booking-card mb-8 flex-col items-stretch">
        <div className="flex flex-wrap gap-4 mb-4 justify-start">
          <input
            className="w-72 p-2 border rounded"
            placeholder="Search name or reference"
            aria-label="Search bookings"
            value={filters.search}
            onChange={setFilter('search')}
          />
          <select
            className="p-2 border rounded"
            aria-label="Status"
            value={filters.status}
            onChange={setFilter('status')}
          >
            <option value="">All statuses</option>
            <option value="upcoming">Upcoming</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select
            className="p-2 border rounded"
            aria-label="Location"
            value={filters.locationId}
            onChange={setFilter('locationId')}
          >
            <option value="">All locations</option>
            {locations.map((location) => (
              <option key={location._id} value={location._id}>
                {location.code} {location.name}
              </option>
            ))}
          </select>
          <input
            className="p-2 border rounded"
            type="date"
            aria-label="Pickup from"
            value={filters.from}
            onChange={setFilter('from')}
          />
          <input
            className="p-2 border rounded"
            type="date"
            aria-label="Pickup to"
            value={filters.to}
            onChange={setFilter('to')}
          />
        </div>

        {error ? <p className="text-center text-red-500 mb-4">{error}</p> : null}

        <div className="flex justify-center overflow-x-auto">
          {loading ? (
            <BounceLoader size={40} color="grey" />
          ) : bookings.length === 0 ? (
            <p className="text-center">
              {hasFilters ? 'No bookings match your criteria.' : 'No bookings yet.'}
            </p>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th className="p-2 border-b">Reference</th>
                  <th className="p-2 border-b">Customer</th>
                  <th className="p-2 border-b">Car</th>
                  <th className="p-2 border-b">Location</th>
                  <th className="p-2 border-b">Pickup</th>
                  <th className="p-2 border-b">Return</th>
                  <th className="p-2 border-b">Status</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((booking) => (
                  <tr
                    key={booking._id}
                    className="cursor-pointer hover:bg-canvas"
                    onClick={() => navigate(`/booking/${booking._id}`)}
                  >
                    <td className="p-2 border-b">
                      {booking.reference || String(booking._id).slice(-6).toUpperCase()}
                    </td>
                    <td className="p-2 border-b">{booking.owner?.name}</td>
                    <td className="p-2 border-b">
                      {booking.car?.make} {booking.car?.model}
                    </td>
                    <td className="p-2 border-b">{booking.car?.location?.name || ''}</td>
                    <td className="p-2 border-b">{formatDay(booking.startDate)}</td>
                    <td className="p-2 border-b">{formatDay(booking.endDate)}</td>
                    <td className="p-2 border-b">
                      <StatusTag variant={STATUS_VARIANTS[booking.listStatus] || 'success'}>
                        {STATUS_LABELS[booking.listStatus] || booking.listStatus}
                      </StatusTag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex items-center justify-center gap-3">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span className="text-sm">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="secondary"
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
};

export default AllBookings;
