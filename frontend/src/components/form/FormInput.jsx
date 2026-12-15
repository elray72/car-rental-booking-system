import { useState } from 'react';

function FormInput({ field, register, error }) {
  const [chosenPreview, setChosenPreview] = useState('');
  const registration = register(field.name);
  const preview = chosenPreview || field.previewSrc || '';

  const onChange = (event) => {
    registration.onChange(event);
    const file = event.target.files?.[0];
    if (!file || !file.type.startsWith('image/') || typeof URL.createObjectURL !== 'function') {
      return;
    }
    setChosenPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(file);
    });
  };

  return (
    <div className="flex flex-col mb-4 gap-2">
      <label htmlFor={field.name}>{field.label}</label>
      {preview ? (
        <img
          key={preview}
          className="aspect-[3/2] w-full rounded bg-gray-100 object-contain"
          src={preview}
          alt={field.previewAlt || ''}
          onError={(event) => {
            event.currentTarget.style.display = 'none';
          }}
        />
      ) : null}
      <input
        className="w-full p-2 border rounded"
        type={field.type}
        id={field.name}
        accept={field.accept}
        autoComplete="off"
        {...registration}
        onChange={onChange}
      />
      {field.hint && !error ? <p className="text-sm text-gray-500">{field.hint}</p> : null}
      {error ? <p className="text-sm text-red-500">{error.message}</p> : null}
    </div>
  );
}

export default FormInput;
