import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

export const GlassCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  highlighted?: boolean;
}> = ({ children, className = '', onClick, highlighted = false }) => (
  <div
    onClick={onClick}
    className={`glass-panel density-pad rounded-2xl p-4 sm:p-5 transition-all duration-200 ${
      highlighted ? 'border-[#CCFF00] shadow-[0_0_24px_rgba(204,255,0,0.16)]' : ''
    } ${onClick ? 'cursor-pointer hover:border-[var(--border-strong)]' : ''} ${className}`}
  >
    {children}
  </div>
);

interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
}

export const GlassButton: React.FC<GlassButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  ...props
}) => {
  const sizes = {
    sm: 'px-3 py-1.5 text-xs gap-1.5 rounded-xl',
    md: 'px-4 py-2.5 text-sm gap-2 rounded-xl',
    lg: 'px-5 py-3 text-sm gap-2 rounded-2xl',
  };

  const variants = {
    primary:
      'bg-[#CCFF00] text-[#0A0A0A] font-semibold hover:bg-[#9ECC00] active:scale-[0.98] shadow-[0_4px_20px_rgba(204,255,0,0.28)] border border-[#CCFF00]',
    secondary:
      'glass-panel text-[var(--text-primary)] font-medium hover:bg-[var(--surface-hover)] active:scale-[0.98]',
    outline:
      'bg-transparent border border-[var(--border-strong)] text-[var(--text-primary)] font-medium hover:border-[#CCFF00] active:scale-[0.98]',
    ghost:
      'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] border border-transparent',
  };

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center transition-all duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${sizes[size]} ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
};

export const GlassBadge: React.FC<{
  children: React.ReactNode;
  variant?: 'default' | 'lime' | 'inverted' | 'outline';
  className?: string;
}> = ({ children, variant = 'default', className = '' }) => {
  const styles = {
    default: 'bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-glass)]',
    lime: 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00] font-semibold',
    inverted:
      'bg-[var(--text-primary)] text-[var(--bg-primary)] border-[var(--text-primary)] font-semibold',
    outline: 'bg-transparent text-[var(--text-primary)] border-[var(--border-strong)]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] leading-tight whitespace-nowrap ${styles[variant]} ${className}`}
    >
      {children}
    </span>
  );
};

export const GlassModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, onClose, title, subtitle, children, maxWidth = 'max-w-lg' }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-md"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className={`relative z-10 w-full ${maxWidth} glass-panel-strong rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col overflow-hidden safe-bottom`}
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--border-glass)]">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[var(--text-primary)] truncate">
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
                className="p-1.5 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="glass-panel rounded-2xl p-8 text-center flex flex-col items-center justify-center">
    <div className="w-12 h-12 rounded-2xl glass-pill flex items-center justify-center text-[var(--text-secondary)] mb-3">
      {icon}
    </div>
    <h4 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h4>
    <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-xs leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const inputClass =
  'w-full rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#CCFF00] transition-colors';

export const labelClass =
  'block text-xs font-medium text-[var(--text-secondary)] mb-1.5';
