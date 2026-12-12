import React from 'react';

interface SantriAvatarProps {
  foto?: string;
  nama: string;
  className?: string;
  variant?: 'square' | 'portrait';
}

/**
 * Displays a Santriwati photo when provided, or a clean offline-safe
 * hijabi muslimah silhouette placeholder when no photo is uploaded.
 */
export const SantriAvatar: React.FC<SantriAvatarProps> = ({
  foto,
  nama,
  className = 'w-10 h-10',
  variant = 'square',
}) => {
  const shapeClass = variant === 'portrait' ? 'rounded-xl' : 'rounded-xl';

  if (foto && foto.trim().length > 0) {
    return (
      <div
        className={`overflow-hidden bg-emerald-50 border border-emerald-200/80 shrink-0 ${shapeClass} ${className}`}
      >
        <img
          src={foto}
          alt={`Foto ${nama}`}
          className="w-full h-full object-cover object-top"
        />
      </div>
    );
  }

  // Clean Santriwati (hijabi) placeholder illustration — works offline & in print
  return (
    <div
      className={`overflow-hidden bg-gradient-to-b from-emerald-50 to-emerald-100/90 border border-emerald-200/90 flex items-center justify-center shrink-0 ${shapeClass} ${className}`}
      aria-label={`Placeholder foto ${nama}`}
      title="Belum ada foto (Placeholder Santriwati)"
    >
      <svg
        viewBox="0 0 64 72"
        className="w-full h-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Outer subtle frame tint */}
        <rect width="64" height="72" fill="#ECFDF5" />
        {/* Inner kerudung / jilbab silhouette */}
        <path
          d="M14 72C14 55 18 46 32 46C46 46 50 55 50 72H14Z"
          fill="#065F46"
        />
        {/* Hijab hood */}
        <path
          d="M32 11C21.5 11 15 18.5 15 29.5C15 39 18 47 21.5 52C24.5 55.5 28.5 57 32 57C35.5 57 39.5 55.5 42.5 52C46 47 49 39 49 29.5C49 18.5 42.5 11 32 11Z"
          fill="#047857"
        />
        {/* Hijab drape accent */}
        <path
          d="M20 48C23.5 54.5 27.5 58 32 58C36.5 58 40.5 54.5 44 48C41.5 50 37 52 32 52C27 52 22.5 50 20 48Z"
          fill="#065F46"
        />
        {/* Face opening (clean silhouette) */}
        <ellipse cx="32" cy="29.5" rx="9.5" ry="11.5" fill="#FDE6D8" />
        {/* Inner hijab shadow rim */}
        <path
          d="M22.5 28C22.5 22 26.8 18 32 18C37.2 18 41.5 22 41.5 28"
          stroke="#065F46"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
