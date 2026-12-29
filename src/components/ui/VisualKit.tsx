import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Crown, Flame, Medal, Moon, Sun, Trophy } from 'lucide-react';
import type { BellConfig } from '@/types';

export type EmptyIllustrationVariant =
  | 'books'
  | 'exams'
  | 'calendar'
  | 'campus'
  | 'messages'
  | 'shield'
  | 'sparkles'
  | 'students'
  | 'documents';

/**
 * Bespoke, lightweight, zero-dependency SVG illustrations that dynamically adapt
 * to Light Mode, OLED Black Dark Mode, and all 8 Accent Color themes.
 */
export const EmptyIllustration: React.FC<{
  variant?: EmptyIllustrationVariant;
  className?: string;
}> = React.memo(({ variant = 'sparkles', className = 'w-24 h-24' }) => {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle Ambient Aura */}
      <circle cx="60" cy="60" r="46" fill="var(--accent-soft)" />
      <circle
        cx="60"
        cy="60"
        r="45.5"
        stroke="var(--border-glass)"
        strokeDasharray="4 4"
      />

      {variant === 'books' && (
        <g>
          <rect
            x="28"
            y="42"
            width="16"
            height="42"
            rx="4"
            fill="var(--bg-secondary)"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          <rect x="32" y="50" width="8" height="3" rx="1.5" fill="var(--accent-color)" />
          <rect
            x="48"
            y="34"
            width="18"
            height="50"
            rx="4"
            fill="var(--accent-color)"
            stroke="var(--border-strong)"
            strokeWidth="1.5"
          />
          <rect x="52" y="44" width="10" height="3" rx="1.5" fill="var(--accent-contrast)" opacity="0.65" />
          <rect x="52" y="51" width="7" height="3" rx="1.5" fill="var(--accent-contrast)" opacity="0.45" />
          <rect
            x="70"
            y="40"
            width="18"
            height="44"
            rx="4"
            transform="rotate(6 70 40)"
            fill="var(--bg-secondary)"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          <path d="M24 88H96" stroke="var(--border-strong)" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}

      {variant === 'exams' && (
        <g>
          <rect
            x="33"
            y="26"
            width="54"
            height="68"
            rx="10"
            fill="var(--bg-secondary)"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          <rect x="46" y="21" width="28" height="10" rx="5" fill="var(--accent-color)" />
          <path
            d="M44 48L49 53L58 43"
            stroke="var(--accent-ink)"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="64" y="47" width="14" height="4" rx="2" fill="var(--border-strong)" />
          <path
            d="M44 65L49 70L58 60"
            stroke="var(--accent-ink)"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="64" y="64" width="14" height="4" rx="2" fill="var(--border-strong)" />
          <rect x="44" y="79" width="32" height="4" rx="2" fill="var(--border-glass)" />
        </g>
      )}

      {variant === 'calendar' && (
        <g>
          <rect
            x="26"
            y="34"
            width="68"
            height="58"
            rx="12"
            fill="var(--bg-secondary)"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          <path
            d="M26 46C26 39.3726 31.3726 34 38 34H82C88.6274 34 94 39.3726 94 46V52H26V46Z"
            fill="var(--accent-color)"
          />
          <rect x="41" y="26" width="6" height="14" rx="3" fill="var(--text-primary)" />
          <rect x="73" y="26" width="6" height="14" rx="3" fill="var(--text-primary)" />
          <rect x="38" y="61" width="10" height="8" rx="2.5" fill="var(--surface-hover)" />
          <rect x="55" y="61" width="10" height="8" rx="2.5" fill="var(--accent-color)" />
          <rect x="72" y="61" width="10" height="8" rx="2.5" fill="var(--surface-hover)" />
          <rect x="38" y="75" width="10" height="8" rx="2.5" fill="var(--surface-hover)" />
          <rect x="55" y="75" width="10" height="8" rx="2.5" fill="var(--surface-hover)" />
        </g>
      )}

      {variant === 'campus' && (
        <g>
          <path
            d="M24 88H96"
            stroke="var(--border-strong)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <rect
            x="32"
            y="44"
            width="56"
            height="44"
            rx="6"
            fill="var(--bg-secondary)"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          <path
            d="M27 46L60 26L93 46"
            stroke="var(--accent-ink)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="52" y="66" width="16" height="22" rx="3" fill="var(--accent-color)" />
          <rect x="40" y="52" width="10" height="10" rx="2.5" fill="var(--surface-hover)" />
          <rect x="70" y="52" width="10" height="10" rx="2.5" fill="var(--surface-hover)" />
        </g>
      )}

      {variant === 'messages' && (
        <g>
          <rect
            x="24"
            y="34"
            width="52"
            height="34"
            rx="12"
            fill="var(--bg-secondary)"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          <rect x="34" y="45" width="28" height="4" rx="2" fill="var(--border-strong)" />
          <rect x="34" y="53" width="18" height="4" rx="2" fill="var(--border-glass)" />
          <rect
            x="46"
            y="56"
            width="50"
            height="32"
            rx="12"
            fill="var(--accent-color)"
          />
          <circle cx="62" cy="72" r="3" fill="var(--accent-contrast)" />
          <circle cx="71" cy="72" r="3" fill="var(--accent-contrast)" opacity="0.7" />
          <circle cx="80" cy="72" r="3" fill="var(--accent-contrast)" opacity="0.45" />
        </g>
      )}

      {variant === 'shield' && (
        <g>
          <path
            d="M60 24L88 35V58C88 75 75.5 87.5 60 94C44.5 87.5 32 75 32 58V35L60 24Z"
            fill="var(--bg-secondary)"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          <circle cx="60" cy="57" r="14" fill="var(--accent-color)" />
          <path
            d="M54 57L58.5 61.5L67 53"
            stroke="var(--accent-contrast)"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {variant === 'students' && (
        <g>
          <circle
            cx="46"
            cy="48"
            r="11"
            fill="var(--bg-secondary)"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          <path
            d="M28 84C28 73 36 66 46 66C56 66 64 73 64 84"
            fill="var(--bg-secondary)"
            stroke="var(--border-strong)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="74" cy="52" r="9.5" fill="var(--accent-color)" />
          <path
            d="M62 84C62 75.5 67.5 70 75 70C82.5 70 88 75.5 88 84"
            stroke="var(--accent-ink)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      )}

      {variant === 'documents' && (
        <g>
          <rect
            x="30"
            y="28"
            width="44"
            height="58"
            rx="8"
            fill="var(--bg-secondary)"
            stroke="var(--border-strong)"
            strokeWidth="2"
          />
          <rect
            x="44"
            y="38"
            width="46"
            height="56"
            rx="8"
            fill="var(--bg-secondary)"
            stroke="var(--accent-color)"
            strokeWidth="2.2"
          />
          <rect x="54" y="51" width="24" height="4" rx="2" fill="var(--accent-color)" />
          <rect x="54" y="61" width="26" height="3.5" rx="1.75" fill="var(--border-strong)" />
          <rect x="54" y="70" width="18" height="3.5" rx="1.75" fill="var(--border-glass)" />
        </g>
      )}

      {variant === 'sparkles' && (
        <g>
          <path
            d="M60 24L67 49L92 56L67 63L60 88L53 63L28 56L53 49L60 24Z"
            fill="var(--accent-color)"
          />
          <circle cx="86" cy="34" r="5" fill="var(--bg-secondary)" stroke="var(--border-strong)" strokeWidth="2" />
          <circle cx="34" cy="78" r="4" fill="var(--bg-secondary)" stroke="var(--border-strong)" strokeWidth="2" />
        </g>
      )}
    </svg>
  );
});
EmptyIllustration.displayName = 'EmptyIllustration';

function toMins(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Live Visual Dual-Shift Timeline Bar (Sabahçı 07:50–13:30 | Öğleci 13:40–19:20)
 * Isolates its own 15-second tick so parent pages never re-render needlessly!
 */
export const DualShiftTimelineBar: React.FC<{
  bellConfig: BellConfig;
  compact?: boolean;
}> = React.memo(({ bellConfig, compact = false }) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const info = useMemo(() => {
    const day = now.getDay();
    const isWeekend = day === 0 || day === 6;
    const mins = now.getHours() * 60 + now.getMinutes();

    const sabahSlots = bellConfig.morningSchedule || [];
    const ogleSlots =
      bellConfig.shiftMode === 'dual' ? bellConfig.afternoonSchedule || [] : [];

    const dayStart = sabahSlots.length > 0 ? toMins(sabahSlots[0].start) : 7 * 60 + 50;
    const sabahEnd =
      sabahSlots.length > 0 ? toMins(sabahSlots[sabahSlots.length - 1].end) : 13 * 60 + 30;
    const ogleStart =
      ogleSlots.length > 0 ? toMins(ogleSlots[0].start) : sabahEnd + 10;
    const dayEnd =
      ogleSlots.length > 0 ? toMins(ogleSlots[ogleSlots.length - 1].end) : sabahEnd;

    const span = Math.max(1, dayEnd - dayStart);
    const pct = Math.max(0, Math.min(100, ((mins - dayStart) / span) * 100));
    const sabahWidthPct = Math.min(100, ((sabahEnd - dayStart) / span) * 100);
    const ogleLeftPct = Math.min(100, ((ogleStart - dayStart) / span) * 100);
    const ogleWidthPct =
      ogleSlots.length > 0 ? Math.max(0, ((dayEnd - ogleStart) / span) * 100) : 0;

    const activeSabah = !isWeekend
      ? sabahSlots.find((b) => mins >= toMins(b.start) && mins < toMins(b.end))
      : undefined;
    const activeOgle = !isWeekend
      ? ogleSlots.find((b) => mins >= toMins(b.start) && mins < toMins(b.end))
      : undefined;

    let phaseLabel = 'Mesai Dışı';
    if (isWeekend) {
      phaseLabel = 'Hafta Sonu (DYK / Etüt)';
    } else if (activeSabah) {
      phaseLabel = `Sabahçı • ${activeSabah.label}`;
    } else if (activeOgle) {
      phaseLabel = `Öğleci • ${activeOgle.label}`;
    } else if (mins >= dayStart && mins < sabahEnd) {
      phaseLabel = 'Sabahçı Devre • Teneffüs';
    } else if (ogleSlots.length > 0 && mins >= sabahEnd && mins < ogleStart) {
      phaseLabel = 'Devre Değişimi (Sabahçı → Öğleci)';
    } else if (ogleSlots.length > 0 && mins >= ogleStart && mins < dayEnd) {
      phaseLabel = 'Öğleci Devre • Teneffüs';
    }

    const hhmm = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    return {
      isWeekend,
      hasDual: ogleSlots.length > 0,
      pct,
      sabahWidthPct,
      ogleLeftPct,
      ogleWidthPct,
      phaseLabel,
      hhmm,
      sabahRange: `${sabahSlots[0]?.start || '07:50'}–${sabahSlots[sabahSlots.length - 1]?.end || '13:30'}`,
      ogleRange: ogleSlots.length
        ? `${ogleSlots[0]?.start || '13:40'}–${ogleSlots[ogleSlots.length - 1]?.end || '19:20'}`
        : '',
    };
  }, [bellConfig, now]);

  return (
    <div
      className={`rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] ${
        compact ? 'px-3 py-2.5' : 'px-3.5 py-3'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--accent-color)] opacity-60" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[var(--accent-color)]" />
          </span>
          <span className="text-xs font-bold text-[var(--text-primary)] truncate">
            {info.phaseLabel}
          </span>
        </div>
        <span className="text-xs font-extrabold tabular-nums text-[var(--accent-ink)]">
          {info.hhmm}
        </span>
      </div>

      {/* Dual-Shift Proportional Timeline Track */}
      <div className="relative h-3 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-glass)] overflow-visible">
        {/* Sabahçı Segment */}
        <div
          style={{ width: `${info.sabahWidthPct}%` }}
          className={`absolute inset-y-0 left-0 bg-amber-400/25 ${
            info.hasDual ? 'rounded-l-full border-r border-amber-400/40' : 'rounded-full'
          }`}
        />
        {/* Öğleci Segment */}
        {info.hasDual && (
          <div
            style={{ left: `${info.ogleLeftPct}%`, width: `${info.ogleWidthPct}%` }}
            className="absolute inset-y-0 rounded-r-full bg-indigo-400/25 border-l border-indigo-400/40"
          />
        )}
        {/* Elapsed Fill */}
        {!info.isWeekend && (
          <div
            style={{ width: `${info.pct}%` }}
            className="absolute inset-y-0 left-0 rounded-full bg-[var(--accent-color)]/75 transition-all duration-500"
          />
        )}
        {/* Live Cursor Thumb */}
        {!info.isWeekend && info.pct > 0 && info.pct < 100 && (
          <div
            style={{ left: `${info.pct}%` }}
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[var(--accent-color)] border-2 border-[var(--bg-secondary)] shadow-[0_0_10px_var(--accent-glow)]"
          />
        )}
      </div>

      <div className="flex items-center justify-between gap-2 mt-1.5 text-[10px] font-semibold text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1">
          <Sun className="w-3 h-3 text-amber-500" />
          Sabahçı ({info.sabahRange})
        </span>
        {info.hasDual && (
          <span className="inline-flex items-center gap-1">
            <Moon className="w-3 h-3 text-indigo-400" />
            Öğleci ({info.ogleRange})
          </span>
        )}
      </div>
    </div>
  );
});
DualShiftTimelineBar.displayName = 'DualShiftTimelineBar';

/**
 * Visual 1st / 2nd / 3rd Place Podium for "Temiz Sınıflar"
 */
export const CleanClassPodium: React.FC<{
  title: string;
  shift: 'sabahci' | 'ogleci';
  entries: { className: string; avgScore: number; count: number }[];
}> = React.memo(({ title, shift, entries }) => {
  const top3 = entries.slice(0, 3);
  if (top3.length === 0) {
    return (
      <div className="rounded-2xl p-4 bg-[var(--surface-subtle)] border border-[var(--border-glass)] text-center">
        <p className="text-xs font-bold mb-1">{title}</p>
        <p className="text-[11px] text-[var(--text-secondary)]">Henüz puanlama girilmedi.</p>
      </div>
    );
  }

  // Podium order: 2nd (left), 1st (center), 3rd (right)
  const slots = [
    { rank: 2, entry: top3[1], height: 'h-16', color: 'from-slate-300/30 to-slate-400/10 border-slate-400/40', icon: Medal, badgeText: '2.' },
    { rank: 1, entry: top3[0], height: 'h-24', color: 'from-amber-400/35 to-amber-500/10 border-amber-400/60', icon: Crown, badgeText: '1.' },
    { rank: 3, entry: top3[2], height: 'h-12', color: 'from-orange-400/25 to-orange-500/10 border-orange-400/40', icon: Trophy, badgeText: '3.' },
  ];

  return (
    <div className="rounded-2xl p-4 bg-[var(--surface-subtle)] border border-[var(--border-glass)]">
      <div className="flex items-center justify-between gap-2 mb-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-primary)]">
          {shift === 'sabahci' ? (
            <Sun className="w-4 h-4 text-amber-500" />
          ) : (
            <Moon className="w-4 h-4 text-indigo-400" />
          )}
          {title}
        </span>
        <span className="text-[10px] font-semibold text-[var(--text-muted)]">
          Haftalık Podyum
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 items-end pt-2">
        {slots.map((slot) => {
          const Icon = slot.icon;
          if (!slot.entry) {
            return (
              <div key={slot.rank} className="flex flex-col items-center opacity-35">
                <div className={`w-full ${slot.height} rounded-t-2xl border border-dashed border-[var(--border-glass)] flex items-center justify-center text-[10px] text-[var(--text-muted)]`}>
                  {slot.badgeText}
                </div>
              </div>
            );
          }
          return (
            <div key={slot.rank} className="flex flex-col items-center text-center">
              <Icon
                className={`w-4 h-4 mb-1 ${
                  slot.rank === 1
                    ? 'text-amber-400'
                    : slot.rank === 2
                    ? 'text-slate-400'
                    : 'text-orange-400'
                }`}
              />
              <p className="text-sm font-black tracking-tight text-[var(--text-primary)]">
                {slot.entry.className}
              </p>
              <p className="text-[11px] font-bold tabular-nums text-[var(--accent-ink)] mb-1.5">
                {slot.entry.avgScore.toFixed(1)} ★
              </p>
              <div
                className={`w-full ${slot.height} rounded-t-2xl bg-gradient-to-b ${slot.color} border-t border-x flex flex-col items-center justify-center px-1`}
              >
                <span className="text-base font-black tabular-nums text-[var(--text-primary)]">
                  {slot.badgeText}
                </span>
                <span className="text-[9px] text-[var(--text-secondary)]">
                  {slot.entry.count} ölçüm
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
CleanClassPodium.displayName = 'CleanClassPodium';

/**
 * LGS 6-Subject Horizontal Net Bar Chart
 */
export const LgsSubjectBarChart: React.FC<{
  subjects: { code: string; label: string; avgNet: number; maxNet: number }[];
}> = React.memo(({ subjects }) => {
  return (
    <div className="space-y-2.5">
      {subjects.map((s) => {
        const pct = Math.max(2, Math.min(100, (s.avgNet / Math.max(1, s.maxNet)) * 100));
        return (
          <div key={s.code} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded-md bg-[var(--surface-hover)] text-[10px] font-extrabold text-[var(--accent-ink)]">
                  {s.code}
                </span>
                <span>{s.label}</span>
              </span>
              <span className="font-bold tabular-nums text-[var(--text-primary)]">
                {s.avgNet.toFixed(2)}{' '}
                <span className="text-[10px] font-normal text-[var(--text-muted)]">
                  / {s.maxNet}
                </span>
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[var(--surface-subtle)] border border-[var(--border-glass)] overflow-hidden">
              <div
                style={{ width: `${pct}%` }}
                className="h-full rounded-full bg-[var(--accent-color)] transition-all duration-500"
              />
            </div>
          </div>
        );
      })}
    </div>
  );
});
LgsSubjectBarChart.displayName = 'LgsSubjectBarChart';

/**
 * Ek Ders Proportional Stacked Bar
 */
export const EkDersBreakdownBar: React.FC<{
  gunduz: number;
  nobet: number;
  dyk: number;
  ikame: number;
}> = React.memo(({ gunduz, nobet, dyk, ikame }) => {
  const total = Math.max(1, gunduz + nobet + dyk + ikame);
  const parts = [
    { label: 'Gündüz', value: gunduz, color: 'bg-[var(--accent-color)]' },
    { label: 'Nöbet', value: nobet, color: 'bg-sky-500' },
    { label: 'DYK / Kurs', value: dyk, color: 'bg-emerald-500' },
    { label: 'İkame', value: ikame, color: 'bg-amber-500' },
  ];
  return (
    <div className="space-y-2">
      <div className="h-3.5 rounded-full overflow-hidden flex bg-[var(--surface-subtle)] border border-[var(--border-glass)]">
        {parts.map((p) =>
          p.value > 0 ? (
            <div
              key={p.label}
              style={{ width: `${(p.value / total) * 100}%` }}
              title={`${p.label}: ${p.value} saat`}
              className={`${p.color} h-full transition-all duration-500`}
            />
          ) : null
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
        {parts.map((p) => (
          <span key={p.label} className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span className={`w-2.5 h-2.5 rounded-full ${p.color}`} />
            <span className="font-medium">{p.label}:</span>
            <strong className="text-[var(--text-primary)] tabular-nums">{p.value} sa</strong>
          </span>
        ))}
      </div>
    </div>
  );
});
EkDersBreakdownBar.displayName = 'EkDersBreakdownBar';

/**
 * Circular Progress Ring (e.g. Library Reading / Return Rate)
 */
export const ProgressRing: React.FC<{
  value: number; // 0-100
  label: string;
  sublabel?: string;
  size?: number;
}> = React.memo(({ value, label, sublabel, size = 76 }) => {
  const clamped = Math.max(0, Math.min(100, value));
  const stroke = 7;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;

  return (
    <div className="flex items-center gap-3">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--surface-hover)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--accent-color)"
            strokeWidth={stroke}
            strokeDasharray={circ}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-black tabular-nums text-[var(--text-primary)]">
            %{Math.round(clamped)}
          </span>
        </div>
      </div>
      <div className="min-w-0">
        <p className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1">
          <Flame className="w-3.5 h-3.5 text-[var(--accent-ink)] shrink-0" />
          <span className="truncate">{label}</span>
        </p>
        {sublabel && (
          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">{sublabel}</p>
        )}
      </div>
    </div>
  );
});
ProgressRing.displayName = 'ProgressRing';

const TURKISH_MONTHS = [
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

/**
 * Clean Turkish Month/Year Stepper (replaces browser-inconsistent <input type="month">)
 * Value format: "YYYY-MM"
 */
export const TurkishMonthPicker: React.FC<{
  value: string;
  onChange: (next: string) => void;
  className?: string;
}> = ({ value, onChange, className = '' }) => {
  const [yStr, mStr] = (value || '2026-12').split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const monthIdx = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));

  const step = (delta: number) => {
    const d = new Date(year, monthIdx + delta, 1);
    const next = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    onChange(next);
  };

  return (
    <div
      className={`inline-flex items-center justify-between gap-1 min-h-[42px] px-1.5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] ${className}`}
    >
      <button
        type="button"
        onClick={() => step(-1)}
        aria-label="Önceki Ay"
        className="w-8 h-8 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-95 cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <span className="px-2.5 text-xs font-bold tabular-nums text-[var(--text-primary)] whitespace-nowrap">
        {TURKISH_MONTHS[monthIdx]} {year}
      </span>
      <button
        type="button"
        onClick={() => step(1)}
        aria-label="Sonraki Ay"
        className="w-8 h-8 rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-95 cursor-pointer"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
};
