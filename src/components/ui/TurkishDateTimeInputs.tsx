import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { inputClass } from '@/components/ui/GlassUI';
import { formatDateTr, formatTime24Tr } from '@/utils/format';

const TR_MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

const TR_SHORT_DAYS = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];

const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

function parseYmd(ymd: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((ymd || '').trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { y, m: mo, d };
}

function toYmd(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Guaranteed Turkish GG.AA.YYYY Date Picker (Zero browser-locale mm/dd/yyyy leaks)
 * Stores & emits canonical ISO YYYY-MM-DD for backend/database compatibility.
 */
export const TurkishDateInput: React.FC<{
  value: string; // YYYY-MM-DD
  onChange: (nextYmd: string) => void;
  required?: boolean;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}> = ({
  value,
  onChange,
  required = false,
  placeholder = 'GG.AA.YYYY',
  className = '',
  ariaLabel = 'Tarih',
}) => {
  const [text, setText] = useState(() => (value ? formatDateTr(value) : ''));
  const [invalidDate, setInvalidDate] = useState(false);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const parsed = parseYmd(value);
  const now = new Date();
  const [viewYear, setViewYear] = useState(parsed?.y ?? now.getFullYear());
  const [viewMonth, setViewMonth] = useState((parsed?.m ?? now.getMonth() + 1) - 1); // 0-indexed

  useEffect(() => {
    setText(value ? formatDateTr(value) : '');
    setInvalidDate(false);
    const p = parseYmd(value);
    if (p) {
      setViewYear(p.y);
      setViewMonth(p.m - 1);
    }
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open]);

  const handleTextChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    let formatted = digits;
    if (digits.length > 4) {
      formatted = `${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4)}`;
    } else if (digits.length > 2) {
      formatted = `${digits.slice(0, 2)}.${digits.slice(2)}`;
    }
    setText(formatted);
    if (digits.length === 8) {
      const d = Number(digits.slice(0, 2));
      const m = Number(digits.slice(2, 4));
      const y = Number(digits.slice(4, 8));
      const candidate = new Date(y, m - 1, d);
      if (
        y >= 1990 &&
        y <= 2100 &&
        candidate.getFullYear() === y &&
        candidate.getMonth() === m - 1 &&
        candidate.getDate() === d
      ) {
        setInvalidDate(false);
        onChange(toYmd(y, m, d));
      } else {
        setInvalidDate(true);
      }
    } else if (digits.length === 0) {
      setInvalidDate(false);
      onChange('');
    } else {
      setInvalidDate(false);
    }
  };

  const calendarCells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = Array(startOffset).fill(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const todayYmd = toYmd(now.getFullYear(), now.getMonth() + 1, now.getDate());

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <div className="relative">
        <input
          type="text"
          inputMode="numeric"
          required={required}
          maxLength={10}
          aria-label={ariaLabel}
          aria-invalid={invalidDate || undefined}
          value={text}
          onChange={(e) => handleTextChange(e.target.value)}
          onFocus={() => setOpen(true)}
          placeholder={placeholder}
          pattern="\d{2}\.\d{2}\.\d{4}"
          title="GG.AA.YYYY formatında tarih girin (Örn: 28.12.2026)"
          className={`${inputClass} pr-10 tabular-nums ${
            invalidDate ? 'border-[var(--semantic-danger)]' : ''
          }`}
        />
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Takvim Aç"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
        >
          <Calendar className="w-4 h-4" />
        </button>
      </div>
      {invalidDate && (
        <p className="text-[10px] font-semibold text-[var(--semantic-danger)] mt-1">
          Geçersiz tarih (GG.AA.YYYY formatında geçerli bir gün girin).
        </p>
      )}

      {open && (
        <div className="absolute left-0 sm:right-0 sm:left-auto top-[calc(100%+6px)] z-50 w-[264px] rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Önceki Ay"
              className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer hover:bg-[var(--surface-hover)]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-extrabold text-[var(--text-primary)]">
              {TR_MONTHS[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Sonraki Ay"
              className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer hover:bg-[var(--surface-hover)]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {TR_SHORT_DAYS.map((dn) => (
              <span key={dn} className="text-[10px] font-bold text-[var(--text-muted)] py-0.5">
                {dn}
              </span>
            ))}
            {calendarCells.map((dayNum, idx) => {
              if (!dayNum) return <span key={`e-${idx}`} />;
              const cellYmd = toYmd(viewYear, viewMonth + 1, dayNum);
              const selected = cellYmd === value;
              const isToday = cellYmd === todayYmd;
              return (
                <button
                  key={cellYmd}
                  type="button"
                  onClick={() => {
                    onChange(cellYmd);
                    setInvalidDate(false);
                    setOpen(false);
                  }}
                  className={`h-8 rounded-xl text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                    selected
                      ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] font-extrabold'
                      : isToday
                      ? 'border border-[var(--accent-border)] text-[var(--accent-ink)] font-bold'
                      : 'hover:bg-[var(--surface-hover)] text-[var(--text-primary)]'
                  }`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>

          <div className="pt-1.5 border-t border-[var(--border-glass)] flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                onChange(todayYmd);
                setInvalidDate(false);
                setOpen(false);
              }}
              className="text-[11px] font-bold text-[var(--accent-ink)] hover:underline cursor-pointer"
            >
              Bugün ({formatDateTr(todayYmd)})
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Kapat
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Guaranteed Turkish 24-Hour Clock Picker (SS:DD — Zero AM/PM leaks on any OS/browser)
 */
export const TurkishTime24Input: React.FC<{
  value: string; // HH:MM
  onChange: (next24h: string) => void;
  ariaLabel?: string;
  compact?: boolean;
}> = ({ value, onChange, ariaLabel = 'Saat (24 Saat)', compact = false }) => {
  const norm = formatTime24Tr(value || '08:30');
  const [hh, mm] = norm.split(':');
  const hourVal = HOURS_24.includes(hh) ? hh : '08';
  const minVal = MINUTES_60.includes(mm) ? mm : '00';

  const selectStyle = compact
    ? 'min-h-[38px] rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] pl-2.5 py-1 text-[16px] sm:text-xs font-bold tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)] cursor-pointer'
    : 'min-h-[44px] flex-1 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] pl-3 py-2 text-[16px] sm:text-sm font-bold tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)] cursor-pointer';

  return (
    <div className="inline-flex items-center gap-1 w-full" aria-label={ariaLabel}>
      <select
        value={hourVal}
        aria-label={`${ariaLabel} — Saat`}
        onChange={(e) => onChange(`${e.target.value}:${minVal}`)}
        className={selectStyle}
      >
        {HOURS_24.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      <span className="text-xs font-extrabold text-[var(--text-secondary)] select-none">:</span>
      <select
        value={minVal}
        aria-label={`${ariaLabel} — Dakika`}
        onChange={(e) => onChange(`${hourVal}:${e.target.value}`)}
        className={selectStyle}
      >
        {MINUTES_60.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
    </div>
  );
};
