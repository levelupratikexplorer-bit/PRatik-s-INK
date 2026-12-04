import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 34, className = '' }) => (
  <div
    style={{ width: size, height: size }}
    className={`rounded-xl overflow-hidden shrink-0 border border-[var(--border-subtle)] bg-[#141619] shadow-sm flex items-center justify-center ${className}`}
  >
    <img
      src="/pwa-192x192.png"
      alt="PRATIK'S INK logo"
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover"
    />
  </div>
);
