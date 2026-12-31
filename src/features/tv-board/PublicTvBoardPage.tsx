import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CalendarHeart,
  ClipboardCheck,
  Clock,
  Maximize2,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Trophy,
  Tv,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { apiClient } from '@/services/apiClient';
import { BellPeriod, PublicTvBoardDTO } from '@/types';

function toMin(hhmm: string): number {
  const [h, m] = (hhmm || '').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function daysUntilIso(dateIso: string): number {
  const [y, m, d] = (dateIso || '').split('-').map(Number);
  if (!y || !m || !d) return 0;
  const target = Date.UTC(y, m - 1, d);
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((target - todayUtc) / 86400000));
}

export const PublicTvBoardPage: React.FC = () => {
  const [data, setData] = useState<PublicTvBoardDTO | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [error, setError] = useState('');

  const loadBoard = useCallback(async () => {
    try {
      const res = await apiClient.getPublicTvBoard();
      setData(res);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pano verisi alınamadı');
    }
  }, []);

  useEffect(() => {
    void loadBoard();
    const poll = window.setInterval(() => void loadBoard(), 30000);
    const tick = window.setInterval(() => setNow(new Date()), 1000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, [loadBoard]);

  const liveClock = now.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const liveStatus = useMemo(() => {
    if (!data) return { shift: 'morning' as const, label: 'Bağlanıyor...', period: 0, remaining: 0 };
    const cfg = data.bellConfig;
    const cur = now.getHours() * 60 + now.getMinutes();
    const check = (list: BellPeriod[], sh: 'morning' | 'afternoon', prefix: string) => {
      const active = list.find((p) => cur >= toMin(p.start) && cur < toMin(p.end));
      if (active) {
        return {
          shift: sh,
          label: `${prefix} • ${active.label}`,
          period: active.period,
          remaining: toMin(active.end) - cur,
        };
      }
      const next = list.find((p) => cur < toMin(p.start));
      if (next && cur >= toMin(list[0]?.start || '07:00') - 30) {
        return {
          shift: sh,
          label: `${prefix} • Teneffüs (${next.label} başlıyor)`,
          period: next.period,
          remaining: toMin(next.start) - cur,
        };
      }
      return null;
    };
    const m = check(cfg.morningSchedule, 'morning', 'Sabahçı');
    if (m) return m;
    if (cfg.shiftMode === 'dual') {
      const a = check(cfg.afternoonSchedule, 'afternoon', 'Öğleci');
      if (a) return a;
    }
    return {
      shift: cur >= 13 * 60 + 30 ? ('afternoon' as const) : ('morning' as const),
      label: `${data.todayName} • Ders Saatleri Dışı`,
      period: 0,
      remaining: 0,
    };
  }, [data, now]);

  const activePeriodLessons = useMemo(() => {
    if (!data) return [];
    if (liveStatus.period > 0) {
      return data.todayLessons.filter(
        (l) => l.shift === liveStatus.shift && l.period === liveStatus.period
      );
    }
    return data.todayLessons.slice(0, 12);
  }, [data, liveStatus]);

  const lgsRemaining = data ? daysUntilIso(data.lgsDate) : 0;

  return (
    <div className="relative min-h-[100dvh] bg-[#000000] text-white p-4 sm:p-6 flex flex-col gap-4 select-none overflow-hidden">
      {/* OLED Keynote Ambient Backdrop */}
      <img
        src="/visuals/tv-board-backdrop.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 w-full h-full object-cover opacity-55"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-black/45 via-black/30 to-black/75"
      />

      {/* TOP BROADCAST HEADER */}
      <header className="relative z-10 rounded-3xl bg-[#0D0E10]/85 backdrop-blur-xl border border-white/12 px-5 py-4 flex flex-wrap items-center justify-between gap-4 shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
        <div className="flex items-center gap-3.5">
          <BrandLogo variant="mark" size="md" className="text-white" />
          <div>
            <p className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#C8FF00]">
              T.C. PURSAKLAR • KURUM KODU: {data?.schoolCode || '725531'}
            </p>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">
              {data?.schoolTitle || 'Pursaklar Turgut Özal Ortaokulu'} — Dijital TV Pano
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2 rounded-2xl bg-[#141619] border border-white/10 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">LGS Geri Sayım</p>
            <p className="text-lg font-black text-[#C8FF00] tabular-nums">{lgsRemaining} Gün</p>
          </div>

          <div className="px-4 py-2 rounded-2xl bg-[#C8FF00] text-black text-center min-w-[160px]">
            <p className="text-[11px] font-extrabold uppercase">{liveStatus.label}</p>
            <p className="text-xs font-bold tabular-nums">
              {liveStatus.remaining > 0 ? `Kalan: ${liveStatus.remaining} dk` : data?.turkeyDate || ''}
            </p>
          </div>

          <div className="px-4 py-2 rounded-2xl bg-[#141619] border border-white/10 text-right">
            <p className="text-2xl font-black tabular-nums tracking-tight leading-none">{liveClock}</p>
            <p className="text-[11px] text-zinc-400 mt-1">
              {data?.todayName || ''} • {data?.turkeyDate || ''}
            </p>
          </div>

          <button
            type="button"
            title="Tam Ekran Modu"
            onClick={() => {
              if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen?.().catch(() => {});
              } else {
                document.exitFullscreen?.().catch(() => {});
              }
            }}
            className="w-11 h-11 rounded-2xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <Maximize2 className="w-5 h-5" />
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-2xl bg-red-500/20 border border-red-500/40 px-4 py-2.5 text-sm text-red-200">
          Bağlantı yenileniyor: {error}
        </div>
      )}

      {/* MAIN TV GRID */}
      <div className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT 7 COLS: LIVE LESSONS MATRIX + ANNOUNCEMENTS */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <section
            className={`rounded-3xl bg-[#0D0E10]/85 backdrop-blur-xl border border-white/12 p-5 ${
              activePeriodLessons.length > 0 ? 'flex-1' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <h2 className="text-base font-extrabold flex items-center gap-2">
                <Tv className="w-5 h-5 text-[#C8FF00]" />
                {liveStatus.period > 0
                  ? `Şu An Derste Olan Sınıflar (${liveStatus.label})`
                  : `Günün Ders Akışı (${data?.todayName || ''})`}
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Canlı Akış
              </span>
            </div>

            {activePeriodLessons.length === 0 ? (
              <div className="rounded-2xl bg-[#141619] border border-white/10 px-4 py-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#C8FF00]/15 border border-[#C8FF00]/30 text-[#C8FF00] flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white">
                      {liveStatus.period > 0 ? 'Bu saat dilimi için ders kaydı girilmemiş' : liveStatus.label}
                    </p>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Ders saati başladığında dersteki sınıflar ve öğretmenler burada otomatik görünür.
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-white/8 border border-white/12 text-[11px] font-bold text-zinc-300 tabular-nums">
                  {liveClock}
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {activePeriodLessons.map((l) => (
                  <div
                    key={l.id}
                    className={`p-3 rounded-2xl border ${
                      l.isSubstituted
                        ? 'bg-amber-500/15 border-amber-400/40'
                        : 'bg-[#141619] border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-black text-[#C8FF00]">{l.className}</span>
                      <span className="text-[11px] font-mono text-zinc-400">
                        {l.period}. Ders • {l.room}
                      </span>
                    </div>
                    <p className="text-sm font-bold truncate mt-1">{l.subject}</p>
                    <p className="text-xs text-zinc-300 truncate mt-0.5">
                      {l.teacherName}
                      {l.isSubstituted ? ' (İkame)' : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section
            className={`rounded-3xl bg-[#0D0E10]/85 backdrop-blur-xl border border-white/12 p-5 ${
              activePeriodLessons.length === 0 ? 'flex-1 flex flex-col' : ''
            }`}
          >
            <h2 className="text-base font-extrabold flex items-center gap-2 mb-3">
              <Megaphone className="w-5 h-5 text-[#C8FF00]" />
              Okul Duyuruları
            </h2>
            {!data?.announcements.length ? (
              <div className="flex-1 rounded-2xl bg-[#141619] border border-white/10 p-5 flex items-center justify-center text-center">
                <p className="text-xs text-zinc-400">
                  Okul idaresi yeni genel duyuru yayınladığında bu alanda anlık olarak gösterilir.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {data.announcements.slice(0, activePeriodLessons.length === 0 ? 6 : 4).map((a) => (
                  <div
                    key={a.id}
                    className={`p-3.5 rounded-2xl border ${
                      a.priority === 'urgent'
                        ? 'bg-red-500/15 border-red-500/40'
                        : 'bg-[#141619] border-white/10'
                    }`}
                  >
                    <p className="text-sm font-extrabold line-clamp-1">{a.title}</p>
                    <p className="text-xs text-zinc-300 line-clamp-2 mt-1">{a.content}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT 5 COLS: DUTY TEACHERS, CLEANEST CLASSES, EXAMS & SPECIAL DAYS */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <section className="rounded-3xl bg-[#0D0E10] border border-white/10 p-5">
            <h2 className="text-base font-extrabold flex items-center gap-2 mb-3">
              <ShieldCheck className="w-5 h-5 text-[#C8FF00]" />
              Günün Nöbetçi Öğretmenleri
            </h2>
            {!data?.todayDuties.length ? (
              <p className="text-xs text-zinc-400">Bugün için kayıtlı nöbet çizelgesi bulunmuyor.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {data.todayDuties.map((d) => (
                  <div key={d.id} className="p-2.5 rounded-2xl bg-[#141619] border border-white/10">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold text-[#C8FF00]">{d.location}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10">
                        {d.shift === 'afternoon' ? 'Öğleci' : 'Sabahçı'}
                      </span>
                    </div>
                    <p className="text-xs font-bold mt-1">{d.teacherName}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-3xl bg-[#0D0E10] border border-white/10 p-5">
            <h2 className="text-base font-extrabold flex items-center gap-2 mb-3">
              <Sparkles className="w-5 h-5 text-amber-400" />
              Haftanın “Temiz Sınıflar” Liderleri
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  ['Sabahçı (6-8)', data?.cleanestClassesMorning || []],
                  ['Öğleci (5-7)', data?.cleanestClassesAfternoon || []],
                ] as const
              ).map(([lbl, list]) => (
                <div key={lbl} className="p-3 rounded-2xl bg-[#141619] border border-white/10 space-y-1.5">
                  <p className="text-[11px] font-bold text-zinc-400 uppercase">{lbl}</p>
                  {list.length === 0 ? (
                    <p className="text-xs text-zinc-500">Puan bekleniyor</p>
                  ) : (
                    list.slice(0, 3).map((c, idx) => (
                      <div key={c.className} className="flex items-center justify-between text-xs">
                        <span className="font-bold flex items-center gap-1">
                          {idx === 0 && <Award className="w-3.5 h-3.5 text-amber-400" />}
                          {c.className}
                        </span>
                        <span className="font-black text-[#C8FF00]">★ {c.avgScore.toFixed(1)}</span>
                      </div>
                    ))
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-3xl bg-[#0D0E10] border border-white/10 p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5 mb-2">
                <ClipboardCheck className="w-4 h-4 text-[#C8FF00]" />
                Yaklaşan Sınavlar
              </h3>
              {!data?.upcomingExams.length ? (
                <p className="text-xs text-zinc-500">Yayınlanmış yakın sınav yok.</p>
              ) : (
                <div className="space-y-1.5">
                  {data.upcomingExams.slice(0, 3).map((ex) => (
                    <div key={ex.id} className="text-xs p-2 rounded-xl bg-[#141619]">
                      <p className="font-bold truncate">{ex.courseName}</p>
                      <p className="text-[11px] text-zinc-400">
                        {ex.date} • {ex.time} ({ex.classNames.join(', ')})
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5 mb-2">
                <CalendarHeart className="w-4 h-4 text-[#C8FF00]" />
                Belirli Gün & Etkinlikler
              </h3>
              {!data?.upcomingSpecialDays.length ? (
                <p className="text-xs text-zinc-500">Yaklaşan etkinlik yok.</p>
              ) : (
                <div className="space-y-1.5">
                  {data.upcomingSpecialDays.slice(0, 3).map((sd) => (
                    <div key={sd.id} className="text-xs p-2 rounded-xl bg-[#141619]">
                      <p className="font-bold truncate">{sd.title}</p>
                      <p className="text-[11px] text-zinc-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {sd.date}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {data?.activeTournaments && data.activeTournaments.length > 0 && (
            <section className="rounded-3xl bg-[#0D0E10] border border-[#C8FF00]/25 p-5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#C8FF00] flex items-center gap-1.5 mb-2.5">
                <Trophy className="w-4 h-4" />
                Okul İçi Turnuva & Yarışmalar
              </h3>
              <div className="space-y-2">
                {data.activeTournaments.map((trn) => (
                  <div
                    key={trn.id}
                    className="p-2.5 rounded-2xl bg-[#141619] border border-white/10 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-extrabold truncate">
                        {trn.title}{' '}
                        <span className="text-[11px] font-semibold text-zinc-400">
                          ({trn.category})
                        </span>
                      </p>
                      {trn.recentMatch && (
                        <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                          {trn.recentMatch}
                        </p>
                      )}
                    </div>
                    {trn.leaderName && (
                      <span className="px-2 py-1 rounded-xl bg-[#C8FF00]/15 text-[#C8FF00] font-black text-[11px] shrink-0">
                        Lider: {trn.leaderName}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
