export interface TransitionOrigin {
  clientX: number;
  clientY: number;
}

type ViewTransitionDoc = Document & {
  startViewTransition?: (callback: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

/**
 * Telegram-style circular clip-path reveal theme transition using View Transitions API,
 * with a clean cross-fade fallback on browsers that do not yet support startViewTransition.
 */
export function runTelegramThemeTransition(
  applyDomChange: () => void,
  origin?: TransitionOrigin | null,
  reducedMotion?: boolean
): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    applyDomChange();
    return;
  }

  const doc = document as ViewTransitionDoc;
  const prefersReduced =
    reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!doc.startViewTransition || prefersReduced) {
    const root = document.documentElement;
    root.classList.add('theme-crossfade-fallback');
    applyDomChange();
    window.setTimeout(() => {
      root.classList.remove('theme-crossfade-fallback');
    }, 320);
    return;
  }

  const x =
    origin && Number.isFinite(origin.clientX) ? origin.clientX : window.innerWidth / 2;
  const y =
    origin && Number.isFinite(origin.clientY) ? origin.clientY : window.innerHeight / 2;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  const root = document.documentElement;
  root.setAttribute('data-theme-transition', 'active');

  try {
    const transition = doc.startViewTransition(() => {
      applyDomChange();
    });

    transition.ready
      .then(() => {
        root.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${Math.ceil(endRadius)}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 480,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {
        // Ignore aborted transition if user taps rapidly
      });

    transition.finished
      .catch(() => {})
      .finally(() => {
        root.removeAttribute('data-theme-transition');
      });
  } catch {
    root.removeAttribute('data-theme-transition');
    applyDomChange();
  }
}
