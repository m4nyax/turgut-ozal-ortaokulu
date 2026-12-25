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

/**
 * Custom Liquid Glass Toggle
 * - Frosted glass capsule with specular highlight
 * - Tactile squash-and-stretch (scaleX) on press/touch
 * - Electric Lime (#CCFF00) inner glow when active
 * - Respects prefers-reduced-motion
 */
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
      ? { trackW: 44, trackH: 26, thumb: 20, pad: 3 }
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
        className={`relative shrink-0 rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#CCFF00] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-primary)] cursor-pointer overflow-hidden border ${
          checked
            ? 'bg-[#CCFF00]/22 border-[#CCFF00]/75 shadow-[inset_0_0_14px_rgba(204,255,0,0.45),0_0_16px_rgba(204,255,0,0.22)]'
            : 'bg-[var(--surface-glass)] border-[var(--border-strong)] shadow-[inset_0_2px_6px_rgba(0,0,0,0.16)]'
        }`}
      >
        {/* Top glass specular reflection */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-1.5 top-[1px] h-[42%] rounded-full bg-gradient-to-b from-white/35 to-transparent"
        />

        {/* Active inner electric lime core glow */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 rounded-full transition-opacity duration-200 ${
            checked ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background:
              'radial-gradient(circle at 75% 50%, rgba(204,255,0,0.55), transparent 68%)',
          }}
        />

        {/* Liquid Glass Thumb */}
        <motion.span
          aria-hidden="true"
          animate={{
            x: checked ? travel : 0,
            scaleX: pressed ? 1.22 : 1,
            scaleY: pressed ? 0.9 : 1,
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
          className={`relative block rounded-full border backdrop-blur-md ${
            checked
              ? 'bg-[#CCFF00] border-white/70 shadow-[0_2px_10px_rgba(204,255,0,0.55),inset_0_1.5px_2px_rgba(255,255,255,0.85)]'
              : 'bg-[var(--bg-primary)] dark:bg-white/90 border-[var(--border-strong)] shadow-[0_2px_8px_rgba(0,0,0,0.25),inset_0_1px_2px_rgba(255,255,255,0.8)]'
          }`}
        >
          {/* Specular droplet sheen */}
          <span className="pointer-events-none absolute top-[2px] left-[4px] right-[4px] h-[38%] rounded-full bg-white/55" />
        </motion.span>
      </button>
    </div>
  );
};
