import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { useApp } from '@/context/AppContext';

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export const BellStrip: React.FC<{ showLiveBadge?: boolean }> = React.memo(
  ({ showLiveBadge = true }) => {
    const { state, sseConnected } = useApp();
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
      const t = window.setInterval(() => setNow(new Date()), 15000);
      return () => window.clearInterval(t);
    }, []);

    const periods = state.bellSchedule || [];
    const day = now.getDay();
    const currentMin = now.getHours() * 60 + now.getMinutes();

    let statusText = 'Ders Saatleri Dışı';
    let active = false;

    if (periods.length > 0) {
      if (day >= 1 && day <= 5) {
        const activePeriod = periods.find(
          (p) => currentMin >= toMinutes(p.start) && currentMin < toMinutes(p.end)
        );
        if (activePeriod) {
          const rem = toMinutes(activePeriod.end) - currentMin;
          statusText = `${activePeriod.label} • Bitmesine ${rem} dk`;
          active = true;
        } else {
          const nextPeriod = periods.find((p) => currentMin < toMinutes(p.start));
          if (nextPeriod) {
            const until = toMinutes(nextPeriod.start) - currentMin;
            statusText =
              until <= 60
                ? `Teneffüs • ${nextPeriod.label} ${until} dk`
                : `Sonraki: ${nextPeriod.label} (${nextPeriod.start})`;
          }
        }
      } else {
        statusText = 'Hafta Sonu (DYK / Etüt)';
      }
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
