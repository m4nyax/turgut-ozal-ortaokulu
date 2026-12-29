import React, { useEffect, useId, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

/**
 * Apple / iOS-Grade OLED Launch Choreography (~1.45s + silky 380ms blur-fade exit)
 * - 100% pure GPU transform/opacity choreography of the actual Turgut Özal Ortaokulu emblem:
 *   1. Central accent sphere breathes into focus.
 *   2. Left & right embracing figures orbit smoothly into place to lock the mark.
 *   3. Perfectly centered specular ring ripple + diagonal Liquid Glass sheen sweep across the squircle tile.
 *   4. Masked editorial typography ("TURGUT ÖZAL" / "ORTAOKULU") + subtle bottom signature ("PURSAKLAR • ANKARA").
 * - Zero fake progress bars, zero misaligned boxes, zero muddy gradients.
 */
const SPLASH_SESSION_KEY = 'too_splash_shown_v2';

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
    }, 1450);
    return () => window.clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="too-ios-oled-splash"
          initial={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, scale: 1.045, filter: 'blur(10px)' }}
          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#000000] text-white select-none overflow-hidden pointer-events-auto"
          style={{ willChange: 'opacity, transform, filter' }}
        >
          {/* Centered Hero Composition */}
          <div className="relative z-10 flex flex-col items-center -mt-6">
            {/* Emblem Anchor — ALL rings & glows are strictly locked to this 112x112 squircle */}
            <div className="relative w-[112px] h-[112px] flex items-center justify-center">
              {/* Crisp pinpoint studio aura strictly behind the squircle — keeps surrounding OLED #000000 pure */}
              <motion.div
                initial={{ opacity: 0, scale: 0.65 }}
                animate={{ opacity: [0, 0.72, 0.42], scale: [0.65, 1.12, 1.02] }}
                transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute -inset-8 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, var(--accent-glow, rgba(204,255,0,0.30)) 0%, rgba(0,0,0,0) 64%)',
                  willChange: 'transform, opacity',
                }}
              />

              {/* Single crisp expanding luminous ripple — geometrically centered on the tile */}
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: [0, 0.65, 0], scale: [0.96, 1.26, 1.44] }}
                transition={{ delay: 0.18, duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-none absolute inset-0 rounded-[32px] border-[1.5px]"
                style={{
                  borderColor: 'var(--accent-color, #CCFF00)',
                  willChange: 'transform, opacity',
                }}
              />

              {/* Apple Liquid Glass Obsidian Squircle Tile */}
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  type: 'spring',
                  stiffness: 310,
                  damping: 25,
                  mass: 0.85,
                }}
                className="relative w-full h-full rounded-[30px] overflow-hidden flex items-center justify-center p-3.5"
                style={{
                  background:
                    'linear-gradient(155deg, #17191E 0%, #0C0D10 56%, #07080A 100%)',
                  boxShadow:
                    '0 24px 60px -12px rgba(0,0,0,0.95), 0 0 0 1px rgba(255,255,255,0.14), inset 0 1px 0 rgba(255,255,255,0.24)',
                  willChange: 'transform, opacity',
                }}
              >
                {/* Animated Multi-Part Geometric School Emblem */}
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

                  {/* 1. Core luminous accent sphere */}
                  <motion.g
                    initial={{ opacity: 0, scale: 0.52 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{
                      delay: 0.02,
                      type: 'spring',
                      stiffness: 320,
                      damping: 22,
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

                  {/* 2. Left embracing figure orbiting smoothly into lock */}
                  <motion.g
                    initial={{ opacity: 0, rotate: -22, scale: 0.86 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    transition={{
                      delay: 0.08,
                      duration: 0.56,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{ transformOrigin: '60px 60px' }}
                  >
                    <circle cx="34.5" cy="52" r="7.2" fill="#FFFFFF" />
                    <path
                      d="M83 23 C63 12, 34 17, 23 38 C17 49, 16 64, 22 77 C27 89, 36 98, 46 102.5 C38.5 93, 38.5 81.5, 45.5 73 C49.5 68, 55 66, 61 65 L61 59 C52 61, 43.5 60, 36.5 57 C29.5 54, 25 47.5, 26 40.5 C27 32.5, 34.5 26, 45.5 23 C59 19.5, 72.5 21, 83 23 Z"
                      fill="#FFFFFF"
                    />
                  </motion.g>

                  {/* 3. Right embracing figure orbiting smoothly into lock */}
                  <motion.g
                    initial={{ opacity: 0, rotate: -22, scale: 0.86 }}
                    animate={{ opacity: 1, rotate: 0, scale: 1 }}
                    transition={{
                      delay: 0.08,
                      duration: 0.56,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{ transformOrigin: '60px 60px' }}
                  >
                    <circle cx="85.5" cy="43.5" r="7.2" fill="#FFFFFF" />
                    <path
                      d="M37 97 C57 108, 86 103, 97 82 C103 71, 104 56, 98 42.5 C94.5 34, 90.5 28, 85.5 24 C92 34.5, 92 47, 84.5 53 C78.5 57, 70 57, 61 54 L61 60 C70 63, 78.5 67, 83.5 74 C89.5 82.5, 88.5 92, 78.5 97 C67 101.5, 51.5 100.5, 37 97 Z"
                      fill="#FFFFFF"
                    />
                  </motion.g>
                </svg>

                {/* Diagonal Liquid Glass Specular Sheen Sweep */}
                <motion.div
                  initial={{ x: '-160%', opacity: 0 }}
                  animate={{ x: '190%', opacity: [0, 0.85, 0] }}
                  transition={{ delay: 0.32, duration: 0.68, ease: [0.22, 1, 0.36, 1] }}
                  className="pointer-events-none absolute inset-y-0 -inset-x-6 z-20"
                  style={{
                    background:
                      'linear-gradient(112deg, transparent 32%, rgba(255,255,255,0.34) 50%, transparent 68%)',
                    willChange: 'transform, opacity',
                  }}
                />
              </motion.div>
            </div>

            {/* Editorial Two-Tier Typography Reveal */}
            <div className="mt-7 flex flex-col items-center text-center">
              <div className="overflow-hidden">
                <motion.h1
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.32, duration: 0.56, ease: [0.16, 1, 0.3, 1] }}
                  className="text-[21px] sm:text-[24px] font-extrabold tracking-[0.14em] text-white uppercase leading-none"
                  style={{ willChange: 'transform, opacity' }}
                >
                  TURGUT ÖZAL
                </motion.h1>
              </div>

              <div className="overflow-hidden mt-2">
                <motion.p
                  initial={{ y: 14, opacity: 0 }}
                  animate={{ y: 0, opacity: 0.72 }}
                  transition={{ delay: 0.42, duration: 0.54, ease: [0.16, 1, 0.3, 1] }}
                  className="text-[12px] sm:text-[13px] font-light tracking-[0.38em] text-white uppercase leading-none pl-[0.38em]"
                  style={{ willChange: 'transform, opacity' }}
                >
                  ORTAOKULU
                </motion.p>
              </div>

              {/* Minimal Hairline Accent Signature */}
              <motion.div
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 0.9 }}
                transition={{ delay: 0.54, duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
                className="mt-4 w-8 h-[2px] rounded-full origin-center"
                style={{
                  backgroundColor: 'var(--accent-color, #CCFF00)',
                  willChange: 'transform, opacity',
                }}
              />
            </div>
          </div>

          {/* Whisper-Quiet Bottom Institutional Footer (Apple/iOS Launch Signature) */}
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.52, duration: 0.5, ease: 'easeOut' }}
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
