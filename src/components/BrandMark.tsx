import React from 'react';

interface BrandMarkProps {
  onClick?: () => void;
  size?: 'sm' | 'md';
}

export const BrandMark: React.FC<BrandMarkProps> = ({onClick, size = 'md'}) => {
  const iconSize = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/60 rounded-lg"
    >
      <svg
        viewBox="0 0 40 40"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="mycar-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="50%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
        </defs>
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="11"
          fill="#090D16"
          stroke="url(#mycar-ring)"
          strokeWidth="1.4"
        />
        <circle
          cx="20"
          cy="20"
          r="12"
          fill="none"
          stroke="rgba(148,163,184,0.28)"
          strokeWidth="1"
        />
        <path
          d="M12.5 24.5 L16 16.5 L20 21.5 L24 16.5 L27.5 24.5"
          fill="none"
          stroke="#F8FAFC"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="12.5" r="1.7" fill="#38BDF8" />
      </svg>
      <span className={`font-display font-semibold tracking-tight text-slate-50 ${textSize}`}>
        My Car AI
      </span>
    </button>
  );
};
