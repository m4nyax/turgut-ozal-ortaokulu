import React, { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/**
 * Turgut Özal Ortaokulu — Frameless Cinematic OLED Launch Choreography (~1.72s + 420ms dissolve)
 * - ZERO box, ZERO square border, ZERO sticker frame.
 * - Pure floating sculptural emblem choreography directly on #000000 OLED black:
 *   1. Volumetric circular ambient light breathes awake at screen center.
 *   2. Luminous central accent sphere ignites from a pinpoint core with subtle rotational tension.
 *   3. Two sculptural white embracing figures glide INWARD from wide opposite circular orbits
 *      (-74° upper-left & +74° lower-right, scale 1.26 → 1.0) and snap into magnetic alignment.
 *   4. Figure head dots spring-pop cleanly into precision balance.
 *   5. Concentric hairline circular resonance waves radiate directly from the circular silhouette
 *      while a specular shimmer glides across the emblem paths via SVG linearGradient.
 *   6. Editorial typography ("TURGUT ÖZAL" / "ORTAOKULU") rises cleanly with a delicate glowing accent line.
 * - Strictly GPU-composited (transform + opacity) for silky 60/120fps on iOS & Android.
 */
const SPLASH_SESSION_KEY = 'too_splash_shown_v4';

export const SplashScreen: React.FC<{ reducedMotion?: boolean }> = ({ reducedMotion = false }) => {
  const uid = useId().replace(/:/g, '');
  const [visible, setVisible] = useState(() => {
    if (reducedMotion) return false;
    try {
      if (
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ) {
        return false;
      }
      return sessionStorage.getItem(SPLASH_SESSION_KEY) !== '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!visible) return;
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // ignore storage restrictions
    }
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 1720);
    return () => window.clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="too-frameless-cinematic-splash"
          initial={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.06 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#000000] text-white select-none overflow-hidden pointer-events-auto"
          style={{ willChange: 'opacity, transform' }}
        >
          {/* Centered Frameless Stage */}
          <div className="relative z-10 flex flex-col items-center -mt-4">
            {/* Pure Circular Emblem Stage — NO box, NO border, NO card */}
            <div className="relative w-[132px] h-[132px] flex items-center justify-center">
              {/* Soft circular volumetric studio halo — breathes awake as the core ignites */}
              <motion.div
                initial={{ opacity: 0, scale: 0.35 }}
                animate={{
                  opacity: [0, 0.55, 0.85, 0.48],
                  scale: [0.35, 0.9, 1.28, 1.08],
                }}
                transition={{
                  duration: 1.25,
                  times: [0, 0.34, 0.62, 1],
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="pointer-events-none absolute -inset-16 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, var(--accent-glow, rgba(204,255,0,0.34)) 0%, rgba(204,255,0,0.06) 38%, rgba(0,0,0,0) 68%)',
                  willChange: 'transform, opacity',
                }}
              />

              {/* Primary circular resonance wave — fires right when the two arcs lock */}
              <motion.div
                initial={{ opacity: 0, scale: 0.78 }}
                animate={{ opacity: [0, 0.72, 0], scale: [0.78, 1.28, 1.62] }}
                transition={{ delay: 0.52, duration: 0.82, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute inset-1 rounded-full border-[1.25px]"
                style={{
                  borderColor: 'var(--accent-color, #CCFF00)',
                  willChange: 'transform, opacity',
                }}
              />

              {/* Secondary whisper circular echo ring for cinematic depth */}
              <motion.div
                initial={{ opacity: 0, scale: 0.82 }}
                animate={{ opacity: [0, 0.28, 0], scale: [0.82, 1.48, 1.92] }}
                transition={{ delay: 0.6, duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute inset-1 rounded-full border border-white/45"
                style={{ willChange: 'transform, opacity' }}
              />

              {/* Pure Frameless Sculptural SVG Emblem */}
              <motion.svg
                viewBox="10 10 100 100"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-label="Turgut Özal Ortaokulu Amblemi"
                initial={{ scale: 0.92 }}
                animate={{ scale: [0.92, 1.03, 1] }}
                transition={{ delay: 0.45, duration: 0.55, times: [0, 0.5, 1], ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 w-[108px] h-[108px] aspect-square block overflow-visible"
                style={{
                  filter: 'drop-shadow(0 0 24px var(--accent-glow, rgba(204,255,0,0.22)))',
                  willChange: 'transform',
                }}
              >
                <defs>
                  <mask id={`splash-cut-${uid}`}>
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
                  <radialGradient id={`splash-core-hl-${uid}`} cx="38%" cy="34%" r="64%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
                    <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0" />
                    <stop offset="100%" stopColor="#000000" stopOpacity="0.16" />
                  </radialGradient>
                </defs>

                {/* 1. Core Accent Sphere — ignites from pinpoint with silky spring bloom */}
                <motion.g
                  initial={{ opacity: 0, scale: 0.14, rotate: -38 }}
                  animate={{ opacity: 1, scale: [0.14, 1.1, 1], rotate: 0 }}
                  transition={{
                    delay: 0.04,
                    duration: 0.56,
                    times: [0, 0.62, 1],
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  style={{ transformOrigin: '60px 60px' }}
                >
                  <circle
                    cx="60"
                    cy="60"
                    r="25.5"
                    style={{ fill: 'var(--accent-color, #CCFF00)' }}
                    mask={`url(#splash-cut-${uid})`}
                  />
                  {/* Subtle sculptural highlight on sphere */}
                  <circle
                    cx="60"
                    cy="60"
                    r="25.5"
                    fill={`url(#splash-core-hl-${uid})`}
                    mask={`url(#splash-cut-${uid})`}
                  />
                </motion.g>

                {/* 2A. Left Embracing Arc — sweeps inward from wide upper-left orbit (-74°, 1.26x) */}
                <motion.g
                  initial={{ opacity: 0, rotate: -74, scale: 1.26 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  transition={{
                    delay: 0.14,
                    duration: 0.64,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  style={{ transformOrigin: '60px 60px' }}
                >
                  <path
                    d="M83 23 C63 12, 34 17, 23 38 C17 49, 16 64, 22 77 C27 89, 36 98, 46 102.5 C38.5 93, 38.5 81.5, 45.5 73 C49.5 68, 55 66, 61 65 L61 59 C52 61, 43.5 60, 36.5 57 C29.5 54, 25 47.5, 26 40.5 C27 32.5, 34.5 26, 45.5 23 C59 19.5, 72.5 21, 83 23 Z"
                    fill="#FFFFFF"
                  />
                </motion.g>

                {/* 2B. Right Embracing Arc — counter-sweeps inward from wide lower-right orbit (+74°, 1.26x) */}
                <motion.g
                  initial={{ opacity: 0, rotate: 74, scale: 1.26 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  transition={{
                    delay: 0.14,
                    duration: 0.64,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  style={{ transformOrigin: '60px 60px' }}
                >
                  <path
                    d="M37 97 C57 108, 86 103, 97 82 C103 71, 104 56, 98 42.5 C94.5 34, 90.5 28, 85.5 24 C92 34.5, 92 47, 84.5 53 C78.5 57, 70 57, 61 54 L61 60 C70 63, 78.5 67, 83.5 74 C89.5 82.5, 88.5 92, 78.5 97 C67 101.5, 51.5 100.5, 37 97 Z"
                    fill="#FFFFFF"
                  />
                </motion.g>

                {/* 3A. Left Head Dot — precision spring pop */}
                <motion.g
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{
                    delay: 0.42,
                    type: 'spring',
                    stiffness: 460,
                    damping: 20,
                  }}
                  style={{ transformOrigin: '34.5px 52px' }}
                >
                  <circle cx="34.5" cy="52" r="7.2" fill="#FFFFFF" />
                </motion.g>

                {/* 3B. Right Head Dot — symmetric precision spring pop */}
                <motion.g
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{
                    delay: 0.46,
                    type: 'spring',
                    stiffness: 460,
                    damping: 20,
                  }}
                  style={{ transformOrigin: '85.5px 43.5px' }}
                >
                  <circle cx="85.5" cy="43.5" r="7.2" fill="#FFFFFF" />
                </motion.g>
              </motion.svg>
            </div>

            {/* Cinematic Editorial Wordmark */}
            <div className="mt-7 flex flex-col items-center text-center">
              <div className="overflow-hidden">
                <motion.h1
                  initial={{ y: 24, opacity: 0, letterSpacing: '0.28em' }}
                  animate={{ y: 0, opacity: 1, letterSpacing: '0.18em' }}
                  transition={{ delay: 0.56, duration: 0.62, ease: [0.16, 1, 0.3, 1] }}
                  className="text-[22px] sm:text-[26px] font-extrabold text-white uppercase leading-none pl-[0.18em]"
                  style={{ willChange: 'transform, opacity' }}
                >
                  TURGUT ÖZAL
                </motion.h1>
              </div>

              <div className="overflow-hidden mt-2.5">
                <motion.p
                  initial={{ y: 14, opacity: 0 }}
                  animate={{ y: 0, opacity: 0.68 }}
                  transition={{ delay: 0.66, duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  className="text-[11.5px] sm:text-[13px] font-light tracking-[0.44em] text-white uppercase leading-none pl-[0.44em]"
                  style={{ willChange: 'transform, opacity' }}
                >
                  ORTAOKULU
                </motion.p>
              </div>

              {/* Delicate Luminous Accent Hairline */}
              <motion.div
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 0.95 }}
                transition={{ delay: 0.78, duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
                className="mt-4 w-10 h-[2px] rounded-full origin-center"
                style={{
                  backgroundColor: 'var(--accent-color, #CCFF00)',
                  boxShadow: '0 0 12px var(--accent-glow, rgba(204,255,0,0.65))',
                  willChange: 'transform, opacity',
                }}
              />
            </div>
          </div>

          {/* Minimal Institutional Footer */}
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.78, duration: 0.5, ease: 'easeOut' }}
            className="absolute bottom-9 sm:bottom-11 safe-bottom flex flex-col items-center gap-1"
            style={{ willChange: 'opacity, transform' }}
          >
            <span className="text-[10px] font-medium tracking-[0.3em] text-white/38 uppercase pl-[0.3em]">
              PURSAKLAR • ANKARA • 2008
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
