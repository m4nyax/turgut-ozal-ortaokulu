import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import { EmptyIllustration } from '@/components/ui/VisualKit';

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
    onClick={onClick}
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onKeyDown={
      onClick
        ? (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onClick();
            }
          }
        : undefined
    }
    className={`glass-panel density-pad rounded-2xl p-4 sm:p-5 transition-[border-color,transform] duration-150 ${
      highlighted
        ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-border)]'
        : ''
    } ${
      onClick
        ? 'cursor-pointer hover:border-[var(--border-strong)] active:scale-[0.99]'
        : ''
    } ${className}`}
  >
    {children}
  </div>
));
GlassCard.displayName = 'GlassCard';

interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const GlassButton: React.FC<GlassButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...props
}) => {
  const sizes = {
    sm: 'min-h-[40px] sm:min-h-[36px] px-3.5 py-1.5 text-xs gap-1.5 rounded-2xl',
    md: 'min-h-[44px] px-4 py-2 text-sm gap-2 rounded-2xl',
    lg: 'min-h-[48px] px-5 py-2.5 text-sm gap-2 rounded-2xl',
  };

  const variants = {
    primary:
      'bg-[var(--accent-color)] text-[var(--accent-contrast)] font-bold hover:bg-[var(--accent-hover)] active:scale-[0.97] shadow-[0_6px_20px_-4px_var(--accent-glow)] border border-black/20 dark:border-black/15',
    secondary:
      'glass-pill text-[var(--text-primary)] font-medium hover:bg-[var(--surface-hover)] active:scale-[0.97]',
    outline:
      'bg-transparent border border-[var(--border-strong)] text-[var(--text-primary)] font-medium hover:bg-[var(--surface-subtle)] active:scale-[0.97]',
    ghost:
      'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] active:scale-[0.97] border border-transparent',
    danger:
      'bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)] border border-[var(--semantic-danger-border)] font-semibold hover:opacity-90 active:scale-[0.97]',
  };

  return (
    <button
      type={type}
      {...props}
      className={`inline-flex items-center justify-center transition-[transform,background-color,border-color,opacity] duration-150 cursor-pointer select-none disabled:opacity-45 disabled:cursor-not-allowed ${sizes[size]} ${variants[variant]} ${className}`}
    >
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
 * Single-row touch-scrollable Segmented Pill Rail with right-edge fade hint
 * Prevents multi-row button wrapping on iOS & Android phones.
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
  return (
    <div
      className={`pill-rail pill-rail-desktop-wrap py-0.5 ${
        fadeRight && items.length > 2 ? 'pill-rail-fade' : ''
      } ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`shrink-0 ${
              size === 'sm' ? 'min-h-[36px] px-3 py-1 text-[11px]' : 'min-h-[42px] px-4 py-1.5 text-xs'
            } rounded-2xl font-semibold border transition-[transform,background-color,color] duration-150 cursor-pointer inline-flex items-center gap-1.5 active:scale-[0.97] whitespace-nowrap ${
              active
                ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/20 font-bold shadow-sm'
                : 'glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span>{item.label}</span>
            {item.badge !== undefined && item.badge !== 0 && item.badge !== '' && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                  active
                    ? 'bg-[var(--accent-contrast-muted)] text-[var(--accent-contrast)]'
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
            initial={{ opacity: 0, y: 16, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className={`relative z-10 w-full ${resolvedMaxWidth} bg-[var(--bg-secondary)] border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] rounded-t-3xl sm:rounded-3xl max-h-[88dvh] flex flex-col overflow-hidden safe-bottom`}
          >
            <div className="w-10 h-1 rounded-full bg-[var(--border-strong)] mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="relative flex items-start justify-between gap-3 pl-5 pr-3.5 py-3.5 sm:py-4 border-b border-[var(--border-glass)] shrink-0">
              <div className="min-w-0 pr-1">
                <h3 className="text-base font-bold text-[var(--text-primary)] leading-snug">
                  {title}
                </h3>
                {subtitle && (
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Kapat"
                className="w-9 h-9 -mt-0.5 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-[0.95] cursor-pointer shrink-0 transition-colors"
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
          <div className="w-10 h-10 rounded-2xl bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        )}
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">{message}</p>
      </div>
      <div className="flex items-center justify-end gap-2 pt-1">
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
    className={`glass-panel rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 relative overflow-hidden ${className}`}
  >
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-14 -right-14 w-44 h-44 rounded-full bg-[var(--accent-soft)] blur-2xl opacity-70"
    />
    <div className="flex items-start sm:items-center gap-3.5 min-w-0 relative z-10">
      <div className="w-11 h-11 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-ink)] flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-[var(--text-primary)] leading-snug">
            {title}
          </h2>
          {badge}
        </div>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
          {subtitle}
        </p>
      </div>
    </div>
    {actions && (
      <div className="flex flex-wrap items-center gap-2 shrink-0 relative z-10">{actions}</div>
    )}
  </div>
));
PageHeader.displayName = 'PageHeader';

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
    default: 'bg-[var(--surface-hover)] text-[var(--text-primary)]',
    accent: 'bg-[var(--accent-color)] text-[var(--accent-contrast)]',
    success: 'bg-[var(--semantic-success-bg)] text-[var(--semantic-success)]',
    warning: 'bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)]',
    danger: 'bg-[var(--semantic-danger-bg)] text-[var(--semantic-danger)]',
    info: 'bg-[var(--semantic-info-bg)] text-[var(--semantic-info)]',
  };

  return (
    <GlassCard onClick={onClick} className={`!p-3.5 sm:!p-4 ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-[var(--text-secondary)] leading-snug line-clamp-2">
            {label}
          </p>
          <p className="text-2xl sm:text-[26px] font-black tracking-tight tabular-nums text-[var(--text-primary)] mt-1.5 leading-none">
            {value}
          </p>
          {hint && (
            <p className="text-[11px] text-[var(--text-muted)] mt-1.5 leading-snug line-clamp-2">
              {hint}
            </p>
          )}
        </div>
        {icon && (
          <div
            className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 ${iconTone[tone]}`}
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
  <div className="glass-panel rounded-3xl p-7 sm:p-8 text-center flex flex-col items-center justify-center">
    {illustration ? (
      <EmptyIllustration variant={illustration} className="w-24 h-24 mb-2" />
    ) : (
      <div className="w-12 h-12 rounded-2xl glass-pill flex items-center justify-center text-[var(--text-secondary)] mb-3">
        {icon}
      </div>
    )}
    <h4 className="text-sm font-bold text-[var(--text-primary)]">{title}</h4>
    <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-sm leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

/**
 * text-base (16px) on mobile (< 640px) guarantees ZERO iOS Safari auto-zoom on focus!
 * min-h-[44px] satisfies Apple HIG touch target guideline.
 */
export const inputClass =
  'w-full min-h-[44px] rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] px-3.5 py-2 text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-color)] focus:ring-2 focus:ring-[var(--accent-soft)] transition-colors';

export const labelClass =
  'block text-xs font-semibold text-[var(--text-secondary)] mb-1.5';

