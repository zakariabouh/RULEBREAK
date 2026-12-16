import React from 'react';

export const TitleEmblem: React.FC<{ className?: string }> = ({
  className = 'w-14 h-14',
}) => {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Impossible Penrose-inspired geometric hexagon frame */}
      <path
        d="M32 6L54 19V45L32 58L10 45V19L32 6Z"
        stroke="#e2e8f0"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Left ascending cyan plane */}
      <path
        d="M18 23L32 15L32 32L18 40V23Z"
        fill="#22d3ee"
        fillOpacity="0.88"
      />
      {/* Right inverted purple plane */}
      <path
        d="M46 23L32 15L32 32L46 40V23Z"
        fill="#a855f7"
        fillOpacity="0.82"
      />
      {/* Bottom emerald core fracture */}
      <path
        d="M18 40L32 32L46 40L32 49L18 40Z"
        fill="#10b981"
        fillOpacity="0.85"
      />
      {/* Crisp fracture line */}
      <path
        d="M32 6V32M32 32L10 45M32 32L54 45"
        stroke="#060913"
        strokeWidth="2"
      />
    </svg>
  );
};
