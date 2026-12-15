import { useState } from 'react';

import axiosInstance from '../../axiosConfig';

function CarImage({ car, className = '' }) {
  const [failed, setFailed] = useState(false);
  const alt = [car?.make, car?.model].filter(Boolean).join(' ') || 'Car';
  const showImage = Boolean(car?.hasImage && car?._id && !failed);

  if (!showImage) {
    return (
      <div className={`card-image aspect-[3/2] ${className}`} role="img" aria-label={alt}>
        No photo
      </div>
    );
  }

  return (
    <img
      className={`card-image aspect-[3/2] object-cover ${className}`}
      src={`${axiosInstance.defaults.baseURL}/api/cars/${car._id}/image`}
      alt={alt}
      onError={() => setFailed(true)}
    />
  );
}

export default CarImage;
