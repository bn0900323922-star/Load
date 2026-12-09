import React from 'react';
import { ProductShape } from '../../data/shopCatalog';

interface ProductPhotoProps {
  imageUrl?: string;
  alt: string;
  productId?: string;
  shape?: ProductShape;
  tagLabel?: string;
  accentColor?: string;
  bgTint?: string;
  className?: string;
}

export const ProductPhoto: React.FC<ProductPhotoProps> = ({
  imageUrl,
  alt,
  bgTint = '#f4f4f5',
  className = 'w-full aspect-square',
}) => {
  const isVectorFullBleed = Boolean(imageUrl && imageUrl.startsWith('data:image/svg+xml'));
  return (
    <div
      style={isVectorFullBleed ? undefined : { backgroundColor: bgTint }}
      className={`${className} overflow-hidden relative`}
    >
      {isVectorFullBleed ? (
        <img
          src={imageUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          className="w-full h-full object-fill transition-transform duration-200 group-hover:scale-[1.03]"
        />
      ) : (
        <>
          <img
            src={imageUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover scale-125 blur-xl saturate-125 opacity-90 pointer-events-none select-none"
          />
          <img
            src={imageUrl}
            alt={alt}
            referrerPolicy="no-referrer"
            loading="lazy"
            className="relative z-10 w-full h-full object-contain object-center transition-transform duration-200 group-hover:scale-[1.03]"
          />
        </>
      )}
    </div>
  );
};

interface AddressMapImageProps {
  districtName: string;
  seed: number;
}

export const AddressMapImage: React.FC<AddressMapImageProps> = ({ districtName, seed }) => {
  const offset = (seed % 5) * 8;
  return (
    <div className="relative w-full h-24 rounded-xl overflow-hidden bg-[#eef2ef] border border-stone-200 select-none">
      <svg viewBox="0 0 320 96" className="w-full h-full" aria-hidden="true">
        <rect width="320" height="96" fill="#eef2ef" />
        <rect x={20 + offset} y="12" width="64" height="36" rx="8" fill="#dbe6dc" />
        <path
          d={`M0 80 Q 110 ${54 + (seed % 12)} 210 72 T 320 58`}
          fill="none"
          stroke="#cfe0ec"
          strokeWidth="12"
        />
        <line x1="0" y1="30" x2="320" y2={48 - (seed % 8)} stroke="#ffffff" strokeWidth="7" />
        <line x1="85" y1="0" x2={125 + offset} y2="96" stroke="#ffffff" strokeWidth="6" />
        <line x1="215" y1="0" x2="188" y2="96" stroke="#ffffff" strokeWidth="7" />
        <line x1="0" y1="68" x2="320" y2="22" stroke="#f7f8f7" strokeWidth="4" />
        <text x="16" y="25" fontSize="8" fill="#78716c" fontWeight="600">
          雾港北街
        </text>
        <text x="225" y="78" fontSize="8" fill="#78716c" fontWeight="600">
          银杏大道
        </text>
      </svg>
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="flex flex-col items-center">
          <div className="px-2 py-0.5 rounded-md bg-stone-900 text-white text-[10px] font-semibold shadow-sm truncate max-w-[190px]">
            {districtName}
          </div>
          <div className="w-3 h-3 rounded-full bg-rose-600 border-2 border-white shadow-sm mt-1" />
        </div>
      </div>
    </div>
  );
};
