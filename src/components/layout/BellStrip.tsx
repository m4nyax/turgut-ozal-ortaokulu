import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BellPeriod } from '@/types';

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function evaluateSchedule(
  periods: BellPeriod[],
  currentMin: number,
  prefix: string
): { text: string; active: boolean } | null {
  if (!periods.length) return null;
  const activePeriod = periods.find(
    (p) => currentMin >= toMinutes(p.start) && currentMin < toMinutes(p.end)
  );
  if (activePeriod) {
    const rem = toMinutes(activePeriod.end) - currentMin;
    return {
      text: `${prefix ? `${prefix} • ` : ''}${activePeriod.label} • ${rem} dk`,
      active: true,
    };
  }
  const firstStart = toMinutes(periods[0].start);
  const lastEnd = toMinutes(periods[periods.length - 1].end);
  if (currentMin >= firstStart && currentMin < lastEnd) {
    const nextPeriod = periods.find((p) => currentMin < toMinutes(p.start));
    if (nextPeriod) {
      const until = toMinutes(nextPeriod.start) - currentMin;
      return {
        text: `${prefix ? `${prefix} • ` : ''}Teneffüs • ${nextPeriod.label} ${until} dk`,
        active: false,
      };
    }
  }
  return null;
}

export const BellStrip: React.FC<{ showLiveBadge?: boolean }> = React.memo(
  ({ showLiveBadge = true }) => {
    const { state, sseConnected } = useApp();
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
      const t = window.setInterval(() => setNow(new Date()), 15000);
      return () => window.clearInterval(t);
    }, []);

    const cfg = state.bellConfig;
    const isDual = cfg?.shiftMode === 'dual';
    const morningPeriods =
      cfg?.morningSchedule?.length ? cfg.morningSchedule : state.bellSchedule || [];
    const afternoonPeriods = isDual ? cfg?.afternoonSchedule || [] : [];

    const day = now.getDay();
    const currentMin = now.getHours() * 60 + now.getMinutes();

    let statusText = 'Ders Saatleri Dışı';
    let active = false;

    if (day >= 1 && day <= 5) {
      const mRes = evaluateSchedule(morningPeriods, currentMin, isDual ? 'Sabahçı' : '');
      const aRes = isDual ? evaluateSchedule(afternoonPeriods, currentMin, 'Öğleci') : null;

      if (mRes) {
        statusText = mRes.text;
        active = mRes.active;
      } else if (aRes) {
        statusText = aRes.text;
        active = aRes.active;
      } else if (morningPeriods.length > 0 && currentMin < toMinutes(morningPeriods[0].start)) {
        const until = toMinutes(morningPeriods[0].start) - currentMin;
        statusText =
          until <= 60
            ? `${isDual ? 'Sabahçı' : '1. Ders'} başlamasına ${until} dk`
            : `${isDual ? 'Sabahçı' : 'İlk Ders'}: ${morningPeriods[0].start}`;
      } else if (
        isDual &&
        afternoonPeriods.length > 0 &&
        currentMin < toMinutes(afternoonPeriods[0].start)
      ) {
        const until = toMinutes(afternoonPeriods[0].start) - currentMin;
        statusText = `Devre Geçişi • Öğleci ${until} dk (${afternoonPeriods[0].start})`;
      } else {
        statusText = isDual ? 'Sabahçı & Öğleci Tamamlandı' : 'Ders Saatleri Dışı';
      }
    } else {
      statusText = 'Hafta Sonu (DYK / Etüt)';
    }

    return (
      <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-semibold glass-pill text-[var(--text-secondary)] max-w-full overflow-hidden">
        <span
          className={`inline-flex items-center gap-1.5 truncate ${
            active ? 'text-[var(--accent-ink)] font-bold' : ''
          }`}
        >
          <Clock className="w-3 h-3 shrink-0 text-[var(--accent-ink)]" />
          <span className="truncate">{statusText}</span>
        </span>

        {showLiveBadge && (
          <>
            <span className="w-px h-3 bg-[var(--border-strong)] shrink-0" />
            <span
              title={sseConnected ? 'Anlık okul bağlantısı aktif' : 'Yeniden bağlanıyor...'}
              className="inline-flex items-center gap-1.5 shrink-0 text-[10px] font-bold"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  sseConnected
                    ? 'bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.75)]'
                    : 'bg-amber-500'
                }`}
              />
              <span className={sseConnected ? 'text-[var(--text-primary)]' : 'text-amber-500'}>
                {sseConnected ? 'Canlı' : 'Bağlanıyor'}
              </span>
            </span>
          </>
        )}
      </div>
    );
  }
);
BellStrip.displayName = 'BellStrip';
