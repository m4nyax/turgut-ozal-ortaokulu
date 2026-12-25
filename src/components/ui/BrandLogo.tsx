import React from 'react';

interface BrandLogoProps {
  variant?: 'full' | 'mark';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const MARK_SIZES = {
  sm: 32,
  md: 42,
  lg: 64,
  xl: 96,
};

/**
 * Turgut Özal Ortaokulu — Ultra-Minimal Geometric Brand Mark & Stacked Wordmark
 * Dark mode: #FFFFFF figures/text + #CCFF00 central sphere
 * Light mode: #0A0A0A figures/text + #CCFF00 central sphere
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'full',
  size = 'md',
  className = '',
}) => {
  const px = MARK_SIZES[size];

  const maskId = React.useId();

  const markSvg = (
    <svg
      width={px}
      height={px}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Turgut Özal Ortaokulu Amblemi"
      className="shrink-0"
    >
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="120" height="120" fill="white" />
          <path
            d="M36 62 C44 65, 52 66, 61 63 L61 70 C50 72, 42 70, 35 67 Z"
            fill="black"
          />
          <path
            d="M84 56 C76 53, 68 52, 59 55 L59 48 C70 46, 78 48, 85 51 Z"
            fill="black"
          />
        </mask>
      </defs>

      {/* Central solid electric lime sphere with true transparent S-cutout */}
      <circle cx="60" cy="60" r="27" fill="#CCFF00" mask={`url(#${maskId})`} />

      {/* Left-side curved figure wrapping upper arc & hugging sphere */}
      <circle cx="34" cy="52" r="7.5" fill="currentColor" />
      <path
        d="M84 22 C63 10, 33 16, 22 38 C16 49, 15 64, 21 78 C26 90, 36 99, 46 104 C38 94, 38 82, 45 73 C49 68, 55 66, 61 65 L61 59 C52 61, 43 60, 36 57 C29 54, 24 47, 25 40 C26 32, 34 25, 45 22 C59 18, 73 20, 84 22 Z"
        fill="currentColor"
      />

      {/* Right-side curved figure wrapping lower arc & hugging sphere */}
      <circle cx="86" cy="43" r="7.5" fill="currentColor" />
      <path
        d="M36 98 C57 110, 87 104, 98 82 C104 71, 105 56, 99 42 C95 33, 91 27, 86 23 C93 34, 93 47, 85 53 C79 57, 70 57, 61 54 L61 60 C70 63, 79 67, 84 74 C90 83, 89 93, 79 98 C67 103, 51 102, 36 98 Z"
        fill="currentColor"
      />
    </svg>
  );

  if (variant === 'mark') {
    return (
      <div className={`inline-flex items-center justify-center text-[var(--text-primary)] ${className}`}>
        {markSvg}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex flex-col items-center text-center select-none text-[var(--text-primary)] ${className}`}
    >
      {markSvg}
      <div className="mt-3 flex flex-col items-center leading-none">
        <span
          className={`font-extrabold tracking-[0.04em] uppercase ${
            size === 'xl'
              ? 'text-2xl sm:text-3xl'
              : size === 'lg'
              ? 'text-xl'
              : size === 'sm'
              ? 'text-xs'
              : 'text-base'
          }`}
        >
          TURGUT ÖZAL
        </span>
        <span
          className={`mt-1 font-light tracking-[0.14em] uppercase ${
            size === 'xl'
              ? 'text-lg sm:text-xl'
              : size === 'lg'
              ? 'text-sm'
              : size === 'sm'
              ? 'text-[10px]'
              : 'text-xs'
          }`}
        >
          ORTAOKULU
        </span>
        <span
          className={`mt-1.5 font-medium tracking-[0.22em] uppercase text-[var(--text-secondary)] ${
            size === 'xl'
              ? 'text-[11px]'
              : size === 'lg'
              ? 'text-[10px]'
              : 'text-[9px]'
          }`}
        >
          PURSAKLAR • ANKARA • 2008
        </span>
      </div>
    </div>
  );
};
