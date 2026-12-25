import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { useApp } from '@/context/AppContext';

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export const BellStrip: React.FC = () => {
  const { state } = useApp();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(t);
  }, []);

  const periods = state.bellSchedule || [];
  if (periods.length === 0) return null;

  const day = now.getDay();
  const currentMin = now.getHours() * 60 + now.getMinutes();

  let statusText = 'Ders Saatleri Dışı';
  let active = false;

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
            ? `Teneffüs • ${nextPeriod.label} başlangıcına ${until} dk`
            : `Sonraki: ${nextPeriod.label} (${nextPeriod.start})`;
      }
    }
  } else {
    statusText = 'Hafta Sonu (DYK / Etüt)';
  }

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
        active
          ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00]'
          : 'glass-pill text-[var(--text-secondary)]'
      }`}
    >
      <Clock className="w-3 h-3 shrink-0" />
      <span>{statusText}</span>
    </div>
  );
};
