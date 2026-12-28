import React, { useState } from 'react';
import { motion } from 'framer-motion';

interface LiquidGlassToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
  ariaLabel?: string;
}

export const LiquidGlassToggle: React.FC<LiquidGlassToggleProps> = ({
  checked,
  onChange,
  label,
  description,
  size = 'md',
  disabled = false,
  ariaLabel,
}) => {
  const [pressed, setPressed] = useState(false);

  const dims =
    size === 'sm'
      ? { trackW: 46, trackH: 28, thumb: 22, pad: 3 }
      : { trackW: 54, trackH: 30, thumb: 24, pad: 3 };

  const travel = dims.trackW - dims.thumb - dims.pad * 2;

  const handleToggle = () => {
    if (disabled) return;
    onChange(!checked);
  };

  return (
    <div
      className={`inline-flex items-center justify-between gap-3 select-none ${
        label ? 'w-full' : ''
      } ${disabled ? 'opacity-45 cursor-not-allowed' : ''}`}
    >
      {(label || description) && (
        <div
          className="flex flex-col min-w-0 cursor-pointer"
          onClick={handleToggle}
        >
          {label && (
            <span className="text-sm font-medium text-[var(--text-primary)] leading-snug">
              {label}
            </span>
          )}
          {description && (
            <span className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
              {description}
            </span>
          )}
        </div>
      )}

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel || label || 'Anahtar'}
        disabled={disabled}
        onClick={handleToggle}
        onPointerDown={() => !disabled && setPressed(true)}
        onPointerUp={() => setPressed(false)}
        onPointerLeave={() => setPressed(false)}
        onPointerCancel={() => setPressed(false)}
        style={{
          width: dims.trackW,
          height: dims.trackH,
          padding: dims.pad,
        }}
        className={`relative shrink-0 rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-primary)] cursor-pointer overflow-hidden border ${
          checked
            ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] shadow-[0_0_14px_var(--accent-glow)]'
            : 'bg-zinc-300/90 dark:bg-zinc-800 border-zinc-400/95 dark:border-white/25 shadow-[inset_0_2px_6px_rgba(0,0,0,0.18)]'
        }`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-1.5 top-[1px] h-[42%] rounded-full bg-gradient-to-b from-white/35 to-transparent"
        />

        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 rounded-full transition-opacity duration-200 ${
            checked ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background:
              'radial-gradient(circle at 75% 50%, var(--accent-glow), transparent 68%)',
          }}
        />

        <motion.span
          aria-hidden="true"
          animate={{
            x: checked ? travel : 0,
            scaleX: pressed ? 1.2 : 1,
            scaleY: pressed ? 0.92 : 1,
          }}
          transition={{
            type: 'spring',
            stiffness: 520,
            damping: 30,
            mass: 0.7,
          }}
          style={{
            width: dims.thumb,
            height: dims.thumb,
            transformOrigin: checked ? 'right center' : 'left center',
          }}
          className={`relative block rounded-full border ${
            checked
              ? 'bg-[var(--accent-color)] border-black/25 dark:border-white/70 shadow-[0_2px_10px_var(--accent-glow),inset_0_1.5px_2px_rgba(255,255,255,0.75)]'
              : 'bg-white border-zinc-400/75 dark:border-white/40 shadow-[0_2px_8px_rgba(0,0,0,0.3),inset_0_1px_2px_rgba(255,255,255,0.9)]'
          }`}
        >
          <span className="pointer-events-none absolute top-[2px] left-[4px] right-[4px] h-[38%] rounded-full bg-white/55" />
        </motion.span>
      </button>
    </div>
  );
};
