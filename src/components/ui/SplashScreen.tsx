import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BrandLogo } from '@/components/ui/BrandLogo';

/**
 * 60 FPS OLED Splash Screen (~1.35s)
 * Pure GPU transform + opacity animation centering the Turgut Özal Ortaokulu emblem
 * with a refined luminous halo ring and smooth fade transition into the workspace.
 */
const SPLASH_SESSION_KEY = 'too_splash_shown_v1';

export const SplashScreen: React.FC<{ reducedMotion?: boolean }> = ({ reducedMotion = false }) => {
  const [visible, setVisible] = useState(() => {
    if (reducedMotion) return false;
    try {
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
    }, 1350);
    return () => window.clearTimeout(timer);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="too-oled-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#000000] text-white select-none pointer-events-auto"
          style={{ willChange: 'opacity, transform' }}
        >
          {/* Ambient GPU-friendly radial glow */}
          <motion.div
            initial={{ opacity: 0, scale: 0.72 }}
            animate={{ opacity: 1, scale: 1.08 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            className="absolute w-64 h-64 rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, var(--accent-glow, rgba(204,255,0,0.28)) 0%, rgba(0,0,0,0) 70%)',
              willChange: 'transform, opacity',
            }}
          />

          {/* Expanding specular halo ring */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: [0, 0.75, 0.25], scale: [0.82, 1.05, 1.14] }}
            transition={{ duration: 1.15, ease: 'easeOut' }}
            className="absolute w-32 h-32 rounded-[36px] border pointer-events-none"
            style={{
              borderColor: 'var(--accent-border, rgba(204,255,0,0.42))',
              willChange: 'transform, opacity',
            }}
          />

          {/* Center Emblem Tile */}
          <motion.div
            initial={{ opacity: 0, scale: 0.84, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex flex-col items-center"
            style={{ willChange: 'transform, opacity' }}
          >
            <BrandLogo variant="tile" size="xl" />

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.18, duration: 0.45, ease: 'easeOut' }}
              className="mt-5 text-center"
            >
              <div className="text-lg font-extrabold tracking-[0.08em] text-white uppercase">
                TURGUT ÖZAL ORTAOKULU
              </div>
              <div className="mt-1 text-[11px] font-medium tracking-[0.22em] text-zinc-400 uppercase">
                PURSAKLAR • ANKARA
              </div>
            </motion.div>

            {/* Subtle loading progress bar */}
            <div className="mt-6 w-28 h-1 rounded-full bg-white/10 overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
                className="h-full w-full origin-left rounded-full"
                style={{
                  backgroundColor: 'var(--accent-color, #CCFF00)',
                  willChange: 'transform',
                }}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
