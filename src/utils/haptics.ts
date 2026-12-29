/**
 * Lightweight, zero-dependency micro-haptic feedback helper.
 * Respects reduced-motion preferences and safely no-ops on unsupported platforms.
 */
export type HapticStyle = 'light' | 'medium' | 'success' | 'warning';

export function hapticTap(style: HapticStyle = 'light'): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (typeof navigator.vibrate !== 'function') return;

  try {
    if (document.documentElement.classList.contains('reduce-motion')) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    switch (style) {
      case 'light':
        navigator.vibrate(6);
        break;
      case 'medium':
        navigator.vibrate(12);
        break;
      case 'success':
        navigator.vibrate([8, 36, 12]);
        break;
      case 'warning':
        navigator.vibrate([16, 40, 16]);
        break;
    }
  } catch {
    // Ignore Vibration API restrictions when not triggered by user gesture
  }
}
