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

function toCompactFloating(dateStr: string, timeStr: string, addMinutes = 0): string {
  const [yRaw, moRaw, dRaw] = String(dateStr || '').split('-').map(Number);
  const [hRaw, miRaw] = String(timeStr || '09:00').split(':').map(Number);
  const y = Number.isFinite(yRaw) ? yRaw : 2026;
  const mo = Number.isFinite(moRaw) ? moRaw : 1;
  const d = Number.isFinite(dRaw) ? dRaw : 1;
  const h = Number.isFinite(hRaw) ? hRaw : 9;
  const mi = Number.isFinite(miRaw) ? miRaw : 0;
  // Use UTC arithmetic so browser local DST transitions never shift Europe/Istanbul (+03:00 permanent) times
  const dt = new Date(Date.UTC(y, mo - 1, d, h, mi + addMinutes, 0));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T${pad(
    dt.getUTCHours()
  )}${pad(dt.getUTCMinutes())}00`;
}

function getUtcStamp(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(
    now.getUTCHours()
  )}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
}

export function buildCalendarPayload(events: SmartCalendarEvent[]): string {
  const nowStamp = getUtcStamp();
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Turgut Ozal Ortaokulu//Takvim//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Turgut Özal Ortaokulu Takvimi',
    'X-WR-TIMEZONE:Europe/Istanbul',
    'BEGIN:VTIMEZONE',
    'TZID:Europe/Istanbul',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0300',
    'TZOFFSETTO:+0300',
    'TZNAME:+03',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];

  for (const ev of events) {
    const start = toCompactFloating(ev.date, ev.startTime, 0);
    const end = toCompactFloating(ev.date, ev.startTime, ev.durationMin || 40);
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
  const start = toCompactFloating(ev.date, ev.startTime, 0);
  const end = toCompactFloating(ev.date, ev.startTime, ev.durationMin || 40);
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
