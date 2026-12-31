import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { AlertTriangle, ArrowUpRight, Loader2, X } from 'lucide-react';
import { EmptyIllustration } from '@/components/ui/VisualKit';
import { hapticTap } from '@/utils/haptics';

// Module-level modal stack ensures nested modals lock/unlock body scroll safely
// and pressing Escape only closes the top-most modal.
const activeModalStack: (() => void)[] = [];
let savedBodyOverflow: string | null = null;

export const GlassCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  highlighted?: boolean;
}> = React.memo(({ children, className = '', onClick, highlighted = false }) => (
  <div
    onClick={
      onClick
        ? () => {
            hapticTap('light');
            onClick();
          }
        : undefined
    }
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onKeyDown={
      onClick
        ? (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              hapticTap('light');
              onClick();
            }
          }
        : undefined
    }
    className={`glass-panel density-pad rounded-2xl p-4 sm:p-5 ${
      highlighted
        ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-border)]'
        : ''
    } ${onClick ? 'cursor-pointer interactive-surface elite-focus' : ''} ${className}`}
  >
    {children}
  </div>
));
GlassCard.displayName = 'GlassCard';

interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const GlassButton: React.FC<GlassButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled,
  onClick,
  className = '',
  children,
  ...props
}) => {
  const sizes = {
    sm: 'min-h-[40px] sm:min-h-[36px] px-3.5 py-1.5 text-xs gap-1.5 rounded-[14px]',
    md: 'min-h-[44px] px-4 py-2 text-sm gap-2 rounded-2xl',
    lg: 'min-h-[48px] px-5 py-2.5 text-sm gap-2 rounded-2xl',
  };

  const variants = {
    primary:
      'elite-btn-primary bg-[var(--accent-color)] text-[var(--accent-contrast)] font-bold hover:bg-[var(--accent-hover)] border border-black/20 dark:border-black/15',
    secondary:
      'glass-pill text-[var(--text-primary)] font-semibold hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)]',
    outline:
      'bg-transparent border border-[var(--border-strong)] text-[var(--text-primary)] font-semibold hover:bg-[var(--surface-subtle)]',
    ghost:
      'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] border border-transparent font-medium',
    danger:
      'bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)] border border-[var(--semantic-danger-border)] font-semibold hover:brightness-105',
  };

  const handleClick: React.MouseEventHandler<HTMLButtonElement> = (e) => {
    if (disabled || loading) return;
    if (variant === 'primary') hapticTap('medium');
    else if (variant === 'danger') hapticTap('warning');
    else hapticTap('light');
    onClick?.(e);
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={handleClick}
      {...props}
      className={`elite-btn elite-focus inline-flex items-center justify-center cursor-pointer select-none whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${sizes[size]} ${variants[variant]} ${className}`}
    >
      {loading && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
      {children}
    </button>
  );
};

export type GlassBadgeVariant =
  | 'default'
  | 'lime'
  | 'inverted'
  | 'outline'
  | 'danger'
  | 'warning'
  | 'success'
  | 'info';

export const GlassBadge: React.FC<{
  children: React.ReactNode;
  variant?: GlassBadgeVariant;
  className?: string;
}> = ({ children, variant = 'default', className = '' }) => {
  const styles: Record<GlassBadgeVariant, string> = {
    default: 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-glass)]',
    lime: 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/20 dark:border-black/10 font-bold',
    inverted:
      'bg-[var(--text-primary)] text-[var(--bg-primary)] border-[var(--text-primary)] font-semibold',
    outline: 'bg-transparent text-[var(--text-primary)] border-[var(--border-strong)]',
    danger:
      'bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)] border-[var(--semantic-danger-border)] font-semibold',
    warning:
      'bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)] border-[var(--semantic-warning-border)] font-semibold',
    success:
      'bg-[var(--semantic-success-bg)] text-[var(--semantic-success)] border-[var(--semantic-success-border)] font-semibold',
    info:
      'bg-[var(--semantic-info-bg)] text-[var(--semantic-info)] border-[var(--semantic-info-border)] font-semibold',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] leading-tight whitespace-nowrap ${styles[variant]} ${className}`}
    >
      {children}
    </span>
  );
};

/**
 * Apple iOS / Linear Spring-Gliding Segmented Control.
 * - Single-row swipeable strip on mobile (auto-centers active tab)
 * - Clean wrapping capsule tray on desktop (>=768px)
 * - 60/120 FPS Framer Motion spring sliding pill scoped per rail via useId()
 */
export function SegmentedRail<T extends string>({
  items,
  value,
  onChange,
  fadeRight = true,
  size = 'md',
  className = '',
}: {
  items: { id: T; label: string; badge?: number | string }[];
  value: T;
  onChange: (id: T) => void;
  fadeRight?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const railId = useId();
  const activeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const el = activeBtnRef.current;
    if (!el || typeof window === 'undefined' || window.innerWidth >= 768) return;
    try {
      el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    } catch {
      // ignore older scrollIntoView options
    }
  }, [value]);

  return (
    <div
      role="tablist"
      className={`segmented-tray pill-rail pill-rail-desktop-wrap max-w-full ${
        fadeRight && items.length > 2 ? 'pill-rail-fade' : ''
      } ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={active ? activeBtnRef : undefined}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => {
              if (!active) hapticTap('light');
              onChange(item.id);
            }}
            className={`relative shrink-0 ${
              size === 'sm' ? 'min-h-[32px] px-2.5 py-1 text-[11px]' : 'min-h-[34px] px-3 py-1 text-xs'
            } rounded-[12px] font-semibold transition-colors duration-150 cursor-pointer inline-flex items-center gap-1.5 active:scale-[0.97] whitespace-nowrap elite-focus ${
              active
                ? 'text-[var(--text-primary)] font-bold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`segmented-pill-${railId}`}
                transition={{ type: 'spring', stiffness: 520, damping: 36, mass: 0.85 }}
                className="absolute inset-0 rounded-[12px] bg-[var(--accent-soft)] border border-[var(--accent-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]"
              />
            )}
            <span className="relative z-10">{item.label}</span>
            {item.badge !== undefined && item.badge !== 0 && item.badge !== '' && (
              <span
                className={`relative z-10 px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                  active
                    ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                    : 'bg-[var(--surface-hover)] text-[var(--text-primary)]'
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Consistent responsive toolbar grouping primary + secondary actions cleanly.
 */
export const ActionToolbar: React.FC<{
  left?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
}> = ({ left, right, className = '' }) => (
  <div className={`flex flex-col md:flex-row md:items-center justify-between gap-3 ${className}`}>
    {left && <div className="min-w-0 flex-1">{left}</div>}
    {right && <div className="flex flex-wrap items-center gap-2 shrink-0">{right}</div>}
  </div>
);

export const GlassModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
  size?: 'md' | 'lg';
  zIndexClass?: string;
}> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth,
  size = 'md',
  zIndexClass = 'z-[90]',
}) => {
  const resolvedMaxWidth = maxWidth || (size === 'lg' ? 'max-w-2xl' : 'max-w-lg');
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const dragControls = useDragControls();

  useEffect(() => {
    if (!open) return;
    const closeSelf = () => onCloseRef.current();
    if (activeModalStack.length === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    activeModalStack.push(closeSelf);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeModalStack[activeModalStack.length - 1] === closeSelf) {
        e.preventDefault();
        closeSelf();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      const idx = activeModalStack.lastIndexOf(closeSelf);
      if (idx !== -1) activeModalStack.splice(idx, 1);
      if (activeModalStack.length === 0 && savedBodyOverflow !== null) {
        document.body.style.overflow = savedBodyOverflow;
        savedBodyOverflow = null;
      }
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (typeof document === 'undefined') return null;

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className={`fixed inset-0 ${zIndexClass} isolate flex items-end sm:items-center justify-center p-0 sm:p-4`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={onClose}
            className="fixed inset-0 z-0 bg-black/72 backdrop-blur-md"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            drag={isMobile ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.4 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90 || info.velocity.y > 460) {
                hapticTap('light');
                onClose();
              }
            }}
            initial={isMobile ? { opacity: 0, y: '100%' } : { opacity: 0, y: 14, scale: 0.975 }}
            animate={isMobile ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, scale: 1 }}
            exit={isMobile ? { opacity: 0, y: '100%' } : { opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 430, damping: 35, mass: 0.85 }}
            className={`relative z-10 w-full ${resolvedMaxWidth} bg-[var(--bg-secondary)] border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] rounded-t-[28px] sm:rounded-3xl max-h-[90dvh] flex flex-col overflow-hidden safe-bottom`}
          >
            {/* Mobile Drag Grabber */}
            <div
              onPointerDown={(e) => {
                if (isMobile) dragControls.start(e);
              }}
              className="sm:hidden pt-2.5 pb-1 flex justify-center touch-none cursor-grab active:cursor-grabbing shrink-0"
            >
              <div className="w-10 h-1.5 rounded-full bg-[var(--border-strong)]" />
            </div>

            <div
              onPointerDown={(e) => {
                if (isMobile && !(e.target as HTMLElement).closest('button')) {
                  dragControls.start(e);
                }
              }}
              className="relative flex items-start justify-between gap-3 pl-5 pr-3.5 py-3.5 sm:py-4 border-b border-[var(--border-glass)] shrink-0"
            >
              <div className="min-w-0 pr-1">
                <h3 className="text-base font-extrabold tracking-tight text-[var(--text-primary)] leading-snug">
                  {title}
                </h3>
                {subtitle && (
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Kapat"
                className="w-9 h-9 -mt-0.5 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.94] cursor-pointer shrink-0 transition-all elite-focus"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto overscroll-contain">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export const GlassConfirmModal: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  message,
  confirmLabel = 'Onayla',
  cancelLabel = 'Vazgeç',
  danger = false,
  onConfirm,
  onCancel,
}) => (
  <GlassModal
    open={open}
    onClose={onCancel}
    title={title}
    maxWidth="max-w-md"
    zIndexClass="z-[100]"
  >
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        {danger && (
          <div className="w-10 h-10 rounded-2xl bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)] border border-[var(--semantic-danger-border)] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        )}
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">{message}</p>
      </div>
      <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-glass)]">
        <GlassButton type="button" variant="ghost" onClick={onCancel}>
          {cancelLabel}
        </GlassButton>
        <GlassButton
          type="button"
          variant={danger ? 'danger' : 'primary'}
          onClick={onConfirm}
        >
          {confirmLabel}
        </GlassButton>
      </div>
    </div>
  </GlassModal>
);

export const PageHeader: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}> = React.memo(({ icon, title, subtitle, badge, actions, className = '' }) => (
  <div
    className={`glass-panel rounded-2xl sm:rounded-3xl px-3.5 py-3 sm:px-4.5 sm:py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3 relative overflow-hidden ${className}`}
  >
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-16 -right-14 w-44 h-44 rounded-full bg-[var(--accent-soft)] blur-3xl opacity-55"
    />
    <div className="flex items-center gap-3 min-w-0 relative z-10">
      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-ink)] flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[15px] sm:text-[17px] font-extrabold tracking-[-0.02em] text-[var(--text-primary)] leading-tight">
            {title}
          </h2>
          {badge}
        </div>
        <p className="text-[11.5px] sm:text-xs text-[var(--text-secondary)] mt-0.5 leading-snug line-clamp-2 sm:line-clamp-1">
          {subtitle}
        </p>
      </div>
    </div>
    {actions && (
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full md:w-auto md:justify-end shrink-0 relative z-10">
        {actions}
      </div>
    )}
  </div>
));
PageHeader.displayName = 'PageHeader';

const AnimatedStatValue: React.FC<{ value: string | number }> = ({ value }) => {
  const isNumeric = typeof value === 'number' && Number.isFinite(value);
  const [display, setDisplay] = useState<number>(isNumeric ? value : 0);
  const prevRef = useRef<number>(isNumeric ? value : 0);

  useEffect(() => {
    if (!isNumeric) return;
    const target = value as number;
    const startVal = prevRef.current;
    prevRef.current = target;

    const reduced =
      typeof window !== 'undefined' &&
      (document.documentElement.classList.contains('reduce-motion') ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (reduced || startVal === target) {
      setDisplay(target);
      return;
    }

    let raf = 0;
    const startTs = performance.now();
    const duration = 300;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startVal + (target - startVal) * eased);
      setDisplay(next);
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplay(target);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isNumeric, value]);

  if (!isNumeric) return <>{value}</>;
  return <>{display}</>;
};

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'accent' | 'success' | 'warning' | 'danger' | 'info';
  onClick?: () => void;
  className?: string;
}> = React.memo(({ label, value, hint, icon, tone = 'default', onClick, className = '' }) => {
  const iconTone: Record<string, string> = {
    default: 'bg-[var(--surface-hover)] text-[var(--text-primary)] border-[var(--border-glass)]',
    accent: 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/15 shadow-[0_4px_12px_-3px_var(--accent-glow)]',
    success: 'bg-[var(--semantic-success-bg)] text-[var(--semantic-success)] border-[var(--semantic-success-border)]',
    warning: 'bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)] border-[var(--semantic-warning-border)]',
    danger: 'bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)] border-[var(--semantic-danger-border)]',
    info: 'bg-[var(--semantic-info-bg)] text-[var(--semantic-info)] border-[var(--semantic-info-border)]',
  };

  const washTone: Record<string, string> = {
    default: 'bg-transparent',
    accent: 'bg-[var(--accent-soft)]',
    success: 'bg-[var(--semantic-success-bg)]',
    warning: 'bg-[var(--semantic-warning-bg)]',
    danger: 'bg-[var(--semantic-danger-bg)]',
    info: 'bg-[var(--semantic-info-bg)]',
  };

  return (
    <GlassCard
      onClick={onClick}
      className={`group relative overflow-hidden !p-3.5 sm:!p-4 ${className}`}
    >
      {tone !== 'default' && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -top-10 -right-10 w-24 h-24 rounded-full blur-2xl opacity-55 transition-opacity duration-200 group-hover:opacity-85 ${washTone[tone]}`}
        />
      )}
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <p className="text-[11px] font-semibold text-[var(--text-secondary)] leading-snug line-clamp-2">
              {label}
            </p>
            {onClick && (
              <ArrowUpRight className="w-3 h-3 text-[var(--text-muted)] shrink-0 opacity-0 -translate-x-0.5 translate-y-0.5 transition-all duration-150 group-hover:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0" />
            )}
          </div>
          <p className="text-2xl sm:text-[26px] font-black tracking-[-0.03em] tabular-nums text-[var(--text-primary)] mt-1.5 leading-none">
            <AnimatedStatValue value={value} />
          </p>
          {hint && (
            <p className="text-[11px] text-[var(--text-muted)] mt-1.5 leading-snug line-clamp-2">
              {hint}
            </p>
          )}
        </div>
        {icon && (
          <div
            className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-[1.04] ${iconTone[tone]}`}
          >
            {icon}
          </div>
        )}
      </div>
    </GlassCard>
  );
});
StatCard.displayName = 'StatCard';

export const PageSkeleton: React.FC = () => (
  <div className="space-y-4 py-1">
    <div className="glass-panel rounded-3xl p-5 flex items-center gap-3.5">
      <div className="w-11 h-11 rounded-2xl skeleton-box shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-4 w-48 rounded-lg skeleton-box" />
        <div className="h-3 w-72 max-w-full rounded-lg skeleton-box" />
      </div>
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="glass-panel rounded-2xl p-4 space-y-2.5">
          <div className="h-3 w-20 rounded-md skeleton-box" />
          <div className="h-7 w-14 rounded-lg skeleton-box" />
          <div className="h-2.5 w-24 rounded-md skeleton-box" />
        </div>
      ))}
    </div>
    <div className="glass-panel rounded-2xl p-5 space-y-3">
      <div className="h-4 w-40 rounded-lg skeleton-box" />
      <div className="h-20 w-full rounded-2xl skeleton-box" />
      <div className="h-20 w-full rounded-2xl skeleton-box" />
    </div>
  </div>
);

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  illustration?:
    | 'books'
    | 'exams'
    | 'calendar'
    | 'campus'
    | 'messages'
    | 'shield'
    | 'sparkles'
    | 'students'
    | 'documents';
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, illustration, title, description, action }) => (
  <motion.div
    initial={{ opacity: 0, y: 6 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    className="glass-panel rounded-3xl p-7 sm:p-9 text-center flex flex-col items-center justify-center"
  >
    {illustration ? (
      <EmptyIllustration variant={illustration} className="w-24 h-24 mb-2" />
    ) : (
      <div className="w-12 h-12 rounded-2xl glass-pill flex items-center justify-center text-[var(--text-secondary)] mb-3">
        {icon}
      </div>
    )}
    <h4 className="text-sm font-extrabold tracking-tight text-[var(--text-primary)]">{title}</h4>
    <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-sm leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-4">{action}</div>}
  </motion.div>
);

/**
 * text-base (16px) on mobile (< 640px) guarantees ZERO iOS Safari auto-zoom on focus!
 * min-h-[44px] satisfies Apple HIG touch target guideline.
 */
export const inputClass =
  'w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] px-3.5 py-2 text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] hover:border-[var(--border-strong)] focus:outline-none focus:border-[var(--accent-color)] focus:ring-2 focus:ring-[var(--accent-soft)] transition-[border-color,box-shadow,background-color] duration-150';

export const labelClass =
  'block text-xs font-semibold text-[var(--text-secondary)] mb-1.5';
