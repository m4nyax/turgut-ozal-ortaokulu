export function getTurkeyTodayIso(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function getTurkeyTimeHHMM(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const hh = parts.find((p) => p.type === 'hour')?.value || '00';
  const mm = parts.find((p) => p.type === 'minute')?.value || '00';
  return `${hh.padStart(2, '0')}:${mm.padStart(2, '0')}`;
}

export function formatRelativeTime(iso: string): string {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return '—';
  const diffMs = Date.now() - d.getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'Az önce';
  if (mins < 60) return `${mins} dk önce`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} sa önce`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Dün';
  if (days < 7) return `${days} gün önce`;
  return d.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimeClock(iso: string): string {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/**
 * Formats YYYY-MM-DD or ISO date string strictly as Turkish GG.AA.YYYY
 */
export function formatDateTr(input?: string): string {
  if (!input) return '—';
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
  if (ymd) return `${ymd[3]}.${ymd[2]}.${ymd[1]}`;
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return input;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

/**
 * Formats message date group separator ("Bugün", "Dün", or "27 Aralık 2026")
 */
export function formatMessageDayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfMsg = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfMsg) / 86400000);
  if (diffDays === 0) return 'Bugün';
  if (diffDays === 1) return 'Dün';
  return d.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function getDayKeyFromIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'unknown';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

/**
 * Normalizes any time string (including accidental 12h AM/PM strings) into Turkish 24h HH:MM
 */
export function formatTime24Tr(raw?: string): string {
  if (!raw) return '00:00';
  const trimmed = raw.trim();
  const ampm = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(trimmed);
  if (ampm) {
    let h = Number(ampm[1]);
    const m = ampm[2];
    const mer = ampm[3].toUpperCase();
    if (mer === 'PM' && h < 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${m}`;
  }
  const hm = /^(\d{1,2}):(\d{2})/.exec(trimmed);
  if (hm) {
    return `${String(Math.min(23, Math.max(0, Number(hm[1])))).padStart(2, '0')}:${hm[2]}`;
  }
  return trimmed;
}

export function isWeekendNow(date: Date = new Date()): boolean {
  const d = date.getDay();
  return d === 0 || d === 6;
}

export function getActualTurkishDayName(date: Date = new Date()): string {
  const names = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  return names[date.getDay()] || 'Pazartesi';
}

export function formatTurkishFullDate(date: Date = new Date()): string {
  return date.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
  });
}

/**
 * Returns today's weekday for 5-day timetable defaults (falls back to Pazartesi on weekends)
 */
export function getTodayTurkishDay(): 'Pazartesi' | 'Salı' | 'Çarşamba' | 'Perşembe' | 'Cuma' {
  const d = new Date().getDay();
  const map: Record<number, 'Pazartesi' | 'Salı' | 'Çarşamba' | 'Perşembe' | 'Cuma'> = {
    1: 'Pazartesi',
    2: 'Salı',
    3: 'Çarşamba',
    4: 'Perşembe',
    5: 'Cuma',
  };
  return map[d] || 'Pazartesi';
}
