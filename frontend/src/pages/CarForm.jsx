import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { BounceLoader } from 'react-spinners';
import { z } from 'zod';

import axiosInstance from '../axiosConfig';
import Form from '../components/form/Form';
import { useAuth } from '../context/AuthContext';
import { authConfig } from '../helpers';

const MAX_IMAGE_BYTES = 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const apiBase =
  process.env.REACT_APP_API_URL !== undefined
    ? process.env.REACT_APP_API_URL
    : 'http://localhost:5001';

const schema = z.object({
  nickname: z.string().min(1, 'Nickname is required'),
  rego: z.string().min(1, 'Rego is required'),
  make: z.string().min(1, 'Make is required'),
  model: z.string().min(1, 'Model is required'),
  year: z.coerce.number().int().positive('Please enter a valid year'),
  color: z.string().min(1, 'Colour is required'),
  dailyRate: z.coerce.number(),
  location: z.string().min(1, 'Location is required'),
  tags: z.array(z.string()),
  status: z.enum(['Active', 'Retired'], { error: 'Status must be Active or Retired' }),
  image: z.any().optional(),
});

const buildCarData = (data) => {
  const formData = new FormData();
  formData.append('nickname', data.nickname);
  formData.append('rego', data.rego);
  formData.append('make', data.make);
  formData.append('model', data.model);
  formData.append('year', data.year);
  formData.append('color', data.color);
  formData.append('dailyRate', data.dailyRate);
  formData.append('location', data.location);
  formData.append('tags', JSON.stringify(data.tags || []));
  formData.append('status', data.status);

  const file = data.image?.[0];
  if (file) formData.append('image', file);
  return formData;
};

const uploadConfig = (token) => ({
  headers: {
    Authorization: `Bearer ${token}`,
    // The shared axios client sends JSON. This keeps the picture as a file.
    'Content-Type': 'multipart/form-data',
  },
});

const CarForm = () => {
  const { id: carId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [car, setCar] = useState(null);
  const [locations, setLocations] = useState([]);
  const [tagOptions, setTagOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    const fetchFormData = async () => {
      try {
        const [carResponse, locationsResponse, tagsResponse] = await Promise.all([
          carId
            ? axiosInstance.get(`/api/cars/${carId}`, authConfig(user.token))
            : Promise.resolve(null),
          axiosInstance.get('/api/locations'),
          axiosInstance.get('/api/cars/tags', authConfig(user.token)),
        ]);
        setCar(carResponse?.data ?? null);
        setLocations(locationsResponse.data);
        setTagOptions(tagsResponse.data.map((tag) => ({ label: tag, value: tag })));
      } catch (error) {
        setLoadError(error.response?.data?.message || 'Failed to load car form.');
      } finally {
        setLoading(false);
      }
    };

    fetchFormData();
  }, [carId, user.token]);

  const fields = [
    { name: 'make', label: 'Make', type: 'text' },
    { name: 'model', label: 'Model', type: 'text' },
    { name: 'year', label: 'Year', type: 'number' },
    { name: 'nickname', label: 'Nickname', type: 'text' },
    { name: 'rego', label: 'Rego', type: 'text' },
    { name: 'color', label: 'Colour', type: 'text' },
    { name: 'dailyRate', label: 'Daily rate', type: 'number' },
    {
      name: 'image',
      label: 'Image',
      type: 'file',
      accept: 'image/jpeg,image/png,image/webp',
      hint: carId
        ? 'JPEG, PNG, or WebP. Max 1MB. Leave empty to keep the current image.'
        : 'JPEG, PNG, or WebP. Max 1MB.',
      previewSrc: car?.hasImage ? `${apiBase}/api/cars/${carId}/image` : '',
      previewAlt: car ? `${car.make} ${car.model}` : 'Car',
    },
    {
      name: 'location',
      label: 'Location',
      type: 'select',
      options: locations.map((location) => ({
        value: location._id,
        label: `${location.name} (${location.code})`,
      })),
    },
    { name: 'tags', label: 'Tags', type: 'multi-select', options: tagOptions },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      options: [
        { value: 'Active', label: 'Active' },
        { value: 'Retired', label: 'Retired' },
      ],
    },
  ];

  const handleSubmit = async (data, setError) => {
    const file = data.image?.[0];
    if (file && !IMAGE_TYPES.includes(file.type)) {
      setError('image', { message: 'Please choose a JPEG, PNG, or WebP image' });
      return;
    }
    if (file && file.size > MAX_IMAGE_BYTES) {
      setError('image', { message: 'Image must be 1MB or smaller' });
      return;
    }

    const carData = buildCarData(data);

    try {
      // Add car
      if (!carId) {
        await axiosInstance.post('/api/cars', carData, uploadConfig(user.token));
        navigate('/cars');
        return;
      }

      // Edit car
      await axiosInstance.put(`/api/cars/${carId}`, carData, uploadConfig(user.token));
      alert('Car saved.');
    } catch (error) {
      const { message, field } = error.response?.data || {};
      const text = message || 'Unable to save car.';
      if (field) {
        setError(field, { message: text });
        return;
      }
      setError('root', { message: text });
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this car?')) return;

    try {
      await axiosInstance.delete(`/api/cars/${carId}`, authConfig(user.token));
      navigate('/cars');
    } catch (error) {
      setDeleteError(error.response?.data?.message || 'Unable to delete car.');
    }
  };

  if (loadError) return <p className="text-center text-red-500 mt-20">{loadError}</p>;

  if (loading) {
    return (
      <div className="flex justify-center mt-20">
        <BounceLoader size={40} color="grey" />
      </div>
    );
  }

  const carValues = car
    ? {
        nickname: car.nickname,
        rego: car.rego,
        make: car.make,
        model: car.model,
        year: car.year,
        color: car.color,
        dailyRate: car.dailyRate,
        location: car.location?._id || '',
        tags: car.tags || [],
        status: car.status,
      }
    : {
        location: '',
        dailyRate: 0,
        tags: [],
      };

  return (
    <div className="max-w-md mx-auto mt-20">
      <Form
        className="booking-card flex-col items-stretch p-4 rounded-lg"
        formTitle={!carId ? 'Add car' : 'Edit car'}
        fields={fields}
        formError={deleteError}
        schema={schema}
        submitLabel={!carId ? 'Add car' : 'Save changes'}
        defaultValues={carValues}
        onSubmit={handleSubmit}
        onDelete={carId ? handleDelete : undefined}
        deleteLabel="Delete car"
      />
      <p className="text-center text-sm mt-4 pb-8">
        <Link className="text-blue-500 hover:underline" to="/cars">
          Back to cars
        </Link>
      </p>
    </div>
  );
};

export default CarForm;
