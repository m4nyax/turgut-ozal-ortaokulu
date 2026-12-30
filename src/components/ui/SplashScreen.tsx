import React, { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/**
 * Turgut Özal Ortaokulu — Kinetic Emblem Launch Choreography (~1.5s + 380ms silky dissolve)
 * - Animates the exact minimal in-app geometric emblem (BrandLogo) on pure OLED #000000:
 *   1. Central luminous accent core blooms cleanly inside the obsidian Liquid Glass tile.
 *   2. Left curved figure sweeps from upper-left (-52°) and right curved figure sweeps from
 *      lower-right (+52°) in true symmetric opposite-arc orbital lock around the sphere.
 *   3. Figure head dots spring-pop into precision alignment right as the embrace closes.
 *   4. Impact lock pulse: crisp concentric accent ring + diagonal specular glass sheen sweep.
 *   5. Masked editorial wordmark ("TURGUT ÖZAL" / "ORTAOKULU") + hairline accent signature.
 * - Strictly GPU-composited (transform + opacity only) for butter-smooth 60/120fps on iOS & Android.
 */
const SPLASH_SESSION_KEY = 'too_splash_shown_v3';

export const SplashScreen: React.FC<{ reducedMotion?: boolean }> = ({ reducedMotion = false }) => {
  const maskId = useId().replace(/:/g, '');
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
    }, 1520);
    return () => window.clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="too-kinetic-emblem-splash"
          initial={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.05 }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#000000] text-white select-none overflow-hidden pointer-events-auto"
          style={{ willChange: 'opacity, transform' }}
        >
          {/* Centered Hero Composition */}
          <div className="relative z-10 flex flex-col items-center -mt-6">
            {/* Emblem Anchor — All orbital arcs, rings & specular glows strictly centered on this 116x116 tile */}
            <div className="relative w-[116px] h-[116px] flex items-center justify-center">
              {/* Pinpoint OLED ambient aura — wakes up as the emblem locks */}
              <motion.div
                initial={{ opacity: 0, scale: 0.55 }}
                animate={{
                  opacity: [0, 0.45, 0.85, 0.52],
                  scale: [0.55, 0.92, 1.18, 1.04],
                }}
                transition={{ duration: 1.05, times: [0, 0.35, 0.62, 1], ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute -inset-12 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, var(--accent-glow, rgba(204,255,0,0.34)) 0%, rgba(0,0,0,0) 64%)',
                  willChange: 'transform, opacity',
                }}
              />

              {/* Precision Orbital Lock Shockwave Ring — fires right when both arcs snap into place */}
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: [0, 0.78, 0], scale: [0.94, 1.24, 1.48] }}
                transition={{ delay: 0.46, duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute inset-0 rounded-[32px] border-[1.5px]"
                style={{
                  borderColor: 'var(--accent-color, #CCFF00)',
                  willChange: 'transform, opacity',
                }}
              />

              {/* Secondary whisper echo ring for optical depth */}
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: [0, 0.28, 0], scale: [0.98, 1.38, 1.66] }}
                transition={{ delay: 0.52, duration: 0.82, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute inset-0 rounded-[34px] border border-white/40"
                style={{ willChange: 'transform, opacity' }}
              />

              {/* Obsidian Liquid Glass Squircle Tile — identical geometry to the app icon */}
              <motion.div
                initial={{ opacity: 0, scale: 0.82 }}
                animate={{ opacity: 1, scale: [0.82, 1.03, 1] }}
                transition={{
                  duration: 0.56,
                  times: [0, 0.65, 1],
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="relative w-full h-full rounded-[30px] overflow-hidden flex items-center justify-center p-3.5"
                style={{
                  background:
                    'linear-gradient(150deg, #191B21 0%, #0D0E10 56%, #07080A 100%)',
                  boxShadow:
                    '0 28px 64px -14px rgba(0,0,0,0.95), 0 0 0 1px rgba(255,255,255,0.16), inset 0 1px 0 rgba(255,255,255,0.26)',
                  willChange: 'transform, opacity',
                }}
              >
                {/* Subtle top glass horizon reflection */}
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-1/2 opacity-40"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0) 100%)',
                  }}
                />

                {/* Kinetic Multi-Part Minimal School Emblem */}
                <svg
                  viewBox="6 6 108 108"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-label="Turgut Özal Ortaokulu Amblemi"
                  className="relative z-10 w-full h-full aspect-square block"
                >
                  <defs>
                    <mask id={`splash-mask-${maskId}`}>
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

                  {/* 1. Core Luminous Accent Sphere — ignites first with a micro energy pulse */}
                  <motion.g
                    initial={{ opacity: 0, scale: 0.25, rotate: -35 }}
                    animate={{
                      opacity: 1,
                      scale: [0.25, 1.12, 1],
                      rotate: 0,
                    }}
                    transition={{
                      delay: 0.04,
                      duration: 0.52,
                      times: [0, 0.65, 1],
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{ transformOrigin: '60px 60px' }}
                  >
                    <circle
                      cx="60"
                      cy="60"
                      r="25.5"
                      style={{ fill: 'var(--accent-color, #CCFF00)' }}
                      mask={`url(#splash-mask-${maskId})`}
                    />
                  </motion.g>

                  {/* 2A. Left Embracing Arc — sweeps in from -52° upper-left orbit and locks */}
                  <motion.g
                    initial={{ opacity: 0, rotate: -52, scale: 0.84 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    transition={{
                      delay: 0.11,
                      duration: 0.56,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{ transformOrigin: '60px 60px' }}
                  >
                    <path
                      d="M83 23 C63 12, 34 17, 23 38 C17 49, 16 64, 22 77 C27 89, 36 98, 46 102.5 C38.5 93, 38.5 81.5, 45.5 73 C49.5 68, 55 66, 61 65 L61 59 C52 61, 43.5 60, 36.5 57 C29.5 54, 25 47.5, 26 40.5 C27 32.5, 34.5 26, 45.5 23 C59 19.5, 72.5 21, 83 23 Z"
                      fill="#FFFFFF"
                    />
                  </motion.g>

                  {/* 2B. Right Embracing Arc — counter-sweeps from +52° lower-right orbit and locks */}
                  <motion.g
                    initial={{ opacity: 0, rotate: 52, scale: 0.84 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    transition={{
                      delay: 0.11,
                      duration: 0.56,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{ transformOrigin: '60px 60px' }}
                  >
                    <path
                      d="M37 97 C57 108, 86 103, 97 82 C103 71, 104 56, 98 42.5 C94.5 34, 90.5 28, 85.5 24 C92 34.5, 92 47, 84.5 53 C78.5 57, 70 57, 61 54 L61 60 C70 63, 78.5 67, 83.5 74 C89.5 82.5, 88.5 92, 78.5 97 C67 101.5, 51.5 100.5, 37 97 Z"
                      fill="#FFFFFF"
                    />
                  </motion.g>

                  {/* 3A. Left Figure Head Dot — spring-pops into precision alignment */}
                  <motion.g
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{
                      delay: 0.32,
                      type: 'spring',
                      stiffness: 480,
                      damping: 22,
                    }}
                    style={{ transformOrigin: '34.5px 52px' }}
                  >
                    <circle cx="34.5" cy="52" r="7.2" fill="#FFFFFF" />
                  </motion.g>

                  {/* 3B. Right Figure Head Dot — spring-pops symmetrically */}
                  <motion.g
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{
                      delay: 0.36,
                      type: 'spring',
                      stiffness: 480,
                      damping: 22,
                    }}
                    style={{ transformOrigin: '85.5px 43.5px' }}
                  >
                    <circle cx="85.5" cy="43.5" r="7.2" fill="#FFFFFF" />
                  </motion.g>
                </svg>

                {/* Diagonal Liquid Glass Specular Sheen Sweep right after emblem locks */}
                <motion.div
                  initial={{ x: '-165%', opacity: 0 }}
                  animate={{ x: '195%', opacity: [0, 0.9, 0] }}
                  transition={{ delay: 0.48, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none absolute inset-y-0 -inset-x-6 z-20"
                  style={{
                    background:
                      'linear-gradient(112deg, transparent 30%, rgba(255,255,255,0.36) 50%, transparent 70%)',
                    willChange: 'transform, opacity',
                  }}
                />
              </motion.div>
            </div>

            {/* Editorial Two-Tier Typography Reveal */}
            <div className="mt-7 flex flex-col items-center text-center">
              <div className="overflow-hidden">
                <motion.h1
                  initial={{ y: 22, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.44, duration: 0.52, ease: [0.16, 1, 0.3, 1] }}
                  className="text-[21px] sm:text-[24px] font-extrabold tracking-[0.16em] text-white uppercase leading-none pl-[0.16em]"
                  style={{ willChange: 'transform, opacity' }}
                >
                  TURGUT ÖZAL
                </motion.h1>
              </div>

              <div className="overflow-hidden mt-2">
                <motion.p
                  initial={{ y: 14, opacity: 0 }}
                  animate={{ y: 0, opacity: 0.72 }}
                  transition={{ delay: 0.52, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className="text-[12px] sm:text-[13px] font-light tracking-[0.4em] text-white uppercase leading-none pl-[0.4em]"
                  style={{ willChange: 'transform, opacity' }}
                >
                  ORTAOKULU
                </motion.p>
              </div>

              {/* Minimal Hairline Accent Signature */}
              <motion.div
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 0.95 }}
                transition={{ delay: 0.62, duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                className="mt-4 w-9 h-[2px] rounded-full origin-center"
                style={{
                  backgroundColor: 'var(--accent-color, #CCFF00)',
                  willChange: 'transform, opacity',
                }}
              />
            </div>
          </div>

          {/* Whisper-Quiet Bottom Institutional Footer */}
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.45, ease: 'easeOut' }}
            className="absolute bottom-9 sm:bottom-11 safe-bottom flex flex-col items-center gap-1"
            style={{ willChange: 'opacity, transform' }}
          >
            <span className="text-[10px] font-medium tracking-[0.28em] text-white/40 uppercase pl-[0.28em]">
              PURSAKLAR • ANKARA
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
