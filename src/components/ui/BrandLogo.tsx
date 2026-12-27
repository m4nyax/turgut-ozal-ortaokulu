import React from 'react';

interface BrandLogoProps {
  variant?: 'full' | 'mark' | 'tile';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const MARK_SIZES = {
  sm: 30,
  md: 42,
  lg: 64,
  xl: 96,
};

/**
 * Turgut Özal Ortaokulu — Geometric Brand Mark & Stacked Wordmark
 * - Strict 1:1 aspect-square + object-contain with safe-zone viewBox padding (zero clipping).
 * - Central sphere dynamically adopts `var(--accent-color, #CCFF00)`.
 * - `variant="tile"` wraps the emblem in an obsidian/glass high-contrast badge so it stays
 *   razor-sharp in both True OLED Dark Mode and Daylight Light Mode.
 */
export const BrandLogo: React.FC<BrandLogoProps> = React.memo(({
  variant = 'full',
  size = 'md',
  className = '',
}) => {
  const px = MARK_SIZES[size];
  const maskId = React.useId().replace(/:/g, '');

  const markSvg = (
    <svg
      width={px}
      height={px}
      viewBox="6 6 108 108"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Turgut Özal Ortaokulu Amblemi"
      className="aspect-square object-contain shrink-0 block"
    >
      <defs>
        <mask id={`too-mask-${maskId}`}>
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

      {/* Central solid accent sphere with transparent S-cutout */}
      <circle
        cx="60"
        cy="60"
        r="25.5"
        style={{ fill: 'var(--accent-color, #CCFF00)' }}
        mask={`url(#too-mask-${maskId})`}
      />

      {/* Left-side curved figure wrapping upper arc & hugging sphere */}
      <circle cx="34.5" cy="52" r="7.2" fill="currentColor" />
      <path
        d="M83 23 C63 12, 34 17, 23 38 C17 49, 16 64, 22 77 C27 89, 36 98, 46 102.5 C38.5 93, 38.5 81.5, 45.5 73 C49.5 68, 55 66, 61 65 L61 59 C52 61, 43.5 60, 36.5 57 C29.5 54, 25 47.5, 26 40.5 C27 32.5, 34.5 26, 45.5 23 C59 19.5, 72.5 21, 83 23 Z"
        fill="currentColor"
      />

      {/* Right-side curved figure wrapping lower arc & hugging sphere */}
      <circle cx="85.5" cy="43.5" r="7.2" fill="currentColor" />
      <path
        d="M37 97 C57 108, 86 103, 97 82 C103 71, 104 56, 98 42.5 C94.5 34, 90.5 28, 85.5 24 C92 34.5, 92 47, 84.5 53 C78.5 57, 70 57, 61 54 L61 60 C70 63, 78.5 67, 83.5 74 C89.5 82.5, 88.5 92, 78.5 97 C67 101.5, 51.5 100.5, 37 97 Z"
        fill="currentColor"
      />
    </svg>
  );

  if (variant === 'tile') {
    const boxSizes = {
      sm: 'w-10 h-10 rounded-2xl p-1.5',
      md: 'w-12 h-12 rounded-2xl p-2',
      lg: 'w-16 h-16 rounded-3xl p-2.5',
      xl: 'w-24 h-24 rounded-[28px] p-3.5',
    };
    return (
      <div
        className={`aspect-square inline-flex items-center justify-center shrink-0 bg-[#0D0E10] text-white border border-white/15 shadow-[0_6px_18px_-4px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.14)] ${boxSizes[size]} ${className}`}
      >
        <div className="w-full h-full flex items-center justify-center [&>svg]:w-full [&>svg]:h-full">
          {markSvg}
        </div>
      </div>
    );
  }

  if (variant === 'mark') {
    return (
      <div
        className={`aspect-square inline-flex items-center justify-center shrink-0 text-[var(--text-primary)] ${className}`}
      >
        {markSvg}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex flex-col items-center text-center select-none text-[var(--text-primary)] ${className}`}
    >
      <div className="aspect-square p-2.5 rounded-3xl bg-[#0D0E10] text-white border border-white/15 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.14)] flex items-center justify-center">
        {markSvg}
      </div>
      <div className="mt-3.5 flex flex-col items-center leading-none">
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
});
BrandLogo.displayName = 'BrandLogo';
