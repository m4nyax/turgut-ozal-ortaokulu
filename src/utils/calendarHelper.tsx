import React from 'react';
import { Calendar, CalendarCheck2, CheckCircle2, ExternalLink, Smartphone } from 'lucide-react';
import { GlassButton, GlassModal } from '@/components/ui/GlassUI';

export interface SmartCalendarEvent {
  uid: string;
  title: string;
  description: string;
  location: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  durationMin: number;
}

function escapeCalText(value: string): string {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function toCompactUtcOrFloating(dateStr: string, timeStr: string, addMinutes = 0): string {
  const [y, mo, d] = dateStr.split('-').map(Number);
  const [h, mi] = (timeStr || '09:00').split(':').map(Number);
  const dt = new Date(y || 2026, (mo || 1) - 1, d || 1, h || 9, (mi || 0) + addMinutes, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(
    dt.getHours()
  )}${pad(dt.getMinutes())}00`;
}

export function buildCalendarPayload(events: SmartCalendarEvent[]): string {
  const nowStamp = toCompactUtcOrFloating(
    new Date().toISOString().slice(0, 10),
    new Date().toTimeString().slice(0, 5)
  );
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Turgut Ozal Ortaokulu//Takvim//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Turgut Özal Ortaokulu Takvimi',
    'X-WR-TIMEZONE:Europe/Istanbul',
  ];

  for (const ev of events) {
    const start = toCompactUtcOrFloating(ev.date, ev.startTime, 0);
    const end = toCompactUtcOrFloating(ev.date, ev.startTime, ev.durationMin || 40);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${ev.uid}@turgutozal.okul`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;TZID=Europe/Istanbul:${start}`,
      `DTEND;TZID=Europe/Istanbul:${end}`,
      `SUMMARY:${escapeCalText(ev.title)}`,
      `DESCRIPTION:${escapeCalText(ev.description)}`,
      `LOCATION:${escapeCalText(ev.location)}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT30M',
      'ACTION:DISPLAY',
      'DESCRIPTION:30 dakika sonra sınav/toplantı göreviniz başlıyor',
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/**
 * Triggers the phone/computer default Calendar application directly.
 * On iOS Safari / macOS, `data:text/calendar` opens Apple Calendar's native "Add All Events" sheet immediately.
 */
export function triggerDeviceDefaultCalendar(
  events: SmartCalendarEvent[],
  fallbackName = 'turgut-ozal-takvim'
): void {
  if (events.length === 0) return;
  const content = buildCalendarPayload(events);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isApple = /iPhone|iPad|iPod|Macintosh/i.test(ua);

  if (isApple) {
    const dataUri = `data:text/calendar;charset=utf-8,${encodeURIComponent(content)}`;
    window.location.assign(dataUri);
    return;
  }

  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${fallbackName}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function buildGoogleCalendarUrl(ev: SmartCalendarEvent): string {
  const start = toCompactUtcOrFloating(ev.date, ev.startTime, 0);
  const end = toCompactUtcOrFloating(ev.date, ev.startTime, ev.durationMin || 40);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title,
    dates: `${start}/${end}`,
    details: ev.description,
    location: ev.location,
    ctz: 'Europe/Istanbul',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export const SmartCalendarModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title?: string;
  events: SmartCalendarEvent[];
}> = ({ open, onClose, title = 'Telefon Takvimine Ekle', events }) => {
  const firstEvent = events[0];

  return (
    <GlassModal
      open={open}
      onClose={onClose}
      title={title}
      subtitle="30 dakika öncesine otomatik hatırlatma kurulur"
      maxWidth="max-w-md"
    >
      <div className="space-y-3.5">
        <div className="p-3.5 rounded-2xl glass-pill flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] flex items-center justify-center shrink-0">
            <CalendarCheck2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[var(--text-primary)]">
              {events.length === 1
                ? firstEvent?.title
                : `Toplam ${events.length} Görev / Oturum Hazır`}
            </p>
            <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
              Kullandığınız takvim uygulamasını seçin; tarih, saat ve salon bilgisi tek dokunuşla işlenir.
            </p>
          </div>
        </div>

        <GlassButton
          variant="primary"
          size="lg"
          className="w-full justify-between"
          onClick={() => {
            triggerDeviceDefaultCalendar(events);
            onClose();
          }}
        >
          <span className="inline-flex items-center gap-2">
            <Smartphone className="w-4 h-4" />
            Apple / Telefon Takvimine Otomatik Ekle
          </span>
          <CheckCircle2 className="w-4 h-4 opacity-80" />
        </GlassButton>

        {events.length === 1 && firstEvent ? (
          <a
            href={buildGoogleCalendarUrl(firstEvent)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="w-full min-h-[48px] px-5 py-2.5 rounded-2xl glass-pill hover:bg-[var(--surface-hover)] text-sm font-semibold text-[var(--text-primary)] flex items-center justify-between transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--accent-ink)]" />
              Google Takvim Uygulamasında Aç
            </span>
            <ExternalLink className="w-4 h-4 text-[var(--text-muted)]" />
          </a>
        ) : (
          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
            <p className="text-[11px] font-semibold text-[var(--text-secondary)] px-1">
              Veya tek tek Google Takvim’e ekleyin:
            </p>
            {events.map((ev) => (
              <a
                key={ev.uid}
                href={buildGoogleCalendarUrl(ev)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl glass-pill hover:bg-[var(--surface-hover)] text-xs font-medium text-[var(--text-primary)] flex items-center justify-between gap-2 transition-colors"
              >
                <span className="truncate">
                  {ev.date.split('-').reverse().slice(0, 2).join('.')} {ev.startTime} — {ev.title}
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              </a>
            ))}
          </div>
        )}
      </div>
    </GlassModal>
  );
};
