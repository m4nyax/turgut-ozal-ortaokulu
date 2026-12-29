import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CalendarPlus, Clock, Info, MapPin, Search, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { GlassBadge, GlassButton, GlassCard, inputClass } from '@/components/ui/GlassUI';
import { SolarEclipseToggle } from '@/components/ui/SolarEclipseToggle';
import { apiClient } from '@/services/apiClient';
import { PublicExamScheduleDTO } from '@/types';
import { formatTrFullDate } from '@/utils/examScheduler';
import { SmartCalendarEvent, SmartCalendarModal } from '@/utils/calendarHelper';

export const PublicExamSchedulePage: React.FC = () => {
  const { publicCode } = useParams<{ publicCode: string }>();
  const [data, setData] = useState<PublicExamScheduleDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [query, setQuery] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);

  useEffect(() => {
    if (!publicCode) return;
    setLoading(true);
    setError(null);
    apiClient
      .getPublicExamSchedule(publicCode)
      .then((res) => setData(res))
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Sınav takvimi yüklenemedi.')
      )
      .finally(() => setLoading(false));
  }, [publicCode]);

  const filteredExams = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLocaleLowerCase('tr-TR');
    return data.exams.filter((ex) => {
      if (selectedClassId && !ex.classIds.includes(selectedClassId)) return false;
      if (q) {
        return (
          ex.courseName.toLocaleLowerCase('tr-TR').includes(q) ||
          ex.courseCode.toLocaleLowerCase('tr-TR').includes(q) ||
          ex.classNames.some((cn) => cn.toLocaleLowerCase('tr-TR').includes(q))
        );
      }
      return true;
    });
  }, [data, selectedClassId, query]);

  const calendarEvents = useMemo<SmartCalendarEvent[]>(() => {
    if (!data) return [];
    return filteredExams.map((ex) => ({
      uid: ex.id,
      date: ex.date,
      startTime: ex.time,
      durationMin: ex.durationMin || 40,
      title: `${ex.courseName} (${ex.classNames.join(', ')})`,
      location: ex.rooms.map((r) => r.name).join(', ') || 'Turgut Özal Ortaokulu',
      description: `${data.term.title} • Şubeler: ${ex.classNames.join(', ')}`,
    }));
  }, [data, filteredExams]);

  if (loading) {
    return (
      <div className="min-h-[100dvh] app-canvas flex flex-col items-center justify-center gap-3 p-6">
        <BrandLogo variant="tile" size="lg" />
        <p className="text-xs font-semibold text-[var(--text-secondary)]">
          Sınav takvimi yükleniyor...
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-[100dvh] app-canvas flex items-center justify-center p-4">
        <GlassCard className="max-w-md w-full text-center space-y-3">
          <BrandLogo variant="tile" size="md" className="mx-auto" />
          <h1 className="text-base font-extrabold">Sınav Takvimi Bulunamadı</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            {error || 'Bu bağlantı geçersiz veya henüz yayınlanmamış.'}
          </p>
          <Link
            to="/"
            className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] text-xs font-bold"
          >
            Personel Girişine Dön
          </Link>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] app-canvas text-[var(--text-primary)] pb-12 safe-bottom">
      <SmartCalendarModal
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        title="Sınav Takvimini Telefona Ekle"
        events={calendarEvents}
      />
      <header className="glass-panel-strong border-b border-[var(--border-glass)] safe-top sticky top-0 z-20">
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo variant="tile" size="sm" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] truncate">
                {data.governorateTitle} • {data.schoolTitle}
              </p>
              <h1 className="text-sm sm:text-base font-extrabold line-clamp-2 leading-snug">
                {data.term.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <SolarEclipseToggle size="sm" />
            <GlassButton
              size="sm"
              variant="outline"
              disabled={filteredExams.length === 0}
              onClick={() => setCalendarOpen(true)}
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Takvime Ekle</span>
            </GlassButton>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
        {/* Filter Bar */}
        <GlassCard className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <GlassBadge variant={data.term.status === 'published' ? 'success' : 'warning'}>
                {data.term.status === 'published' ? 'Resmi Yayın' : 'Taslak Önizleme'}
              </GlassBadge>
              <GlassBadge variant="outline">Sürüm {data.term.versionLabel}</GlassBadge>
              <GlassBadge variant="info">{filteredExams.length} Sınav</GlassBadge>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> KVKK Uyumlu Veli / Öğrenci Görünümü
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              aria-label="Şube Seçin"
              className={inputClass}
            >
              <option value="">Tüm Sınıflar ve Şubeler ({data.classes.length})</option>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.grade})
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ders veya şube ara..."
                className={`${inputClass} pl-10`}
              />
            </div>
          </div>
        </GlassCard>

        {/* Quick Class Filter Pills on Mobile */}
        {data.classes.length > 0 && (
          <div className="pill-rail">
            <button
              type="button"
              onClick={() => setSelectedClassId('')}
              className={`shrink-0 min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                selectedClassId === ''
                  ? 'bg-[#CCFF00] text-[#0A0A0A] border-black/10'
                  : 'glass-pill text-[var(--text-secondary)]'
              }`}
            >
              Tümü
            </button>
            {data.classes.map((cls) => (
              <button
                key={cls.id}
                type="button"
                onClick={() => setSelectedClassId(cls.id)}
                className={`shrink-0 min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                  selectedClassId === cls.id
                    ? 'bg-[#CCFF00] text-[#0A0A0A] border-black/10'
                    : 'glass-pill text-[var(--text-secondary)]'
                }`}
              >
                {cls.name}
              </button>
            ))}
          </div>
        )}

        {/* Chronological Exam Cards */}
        {filteredExams.length === 0 ? (
          <GlassCard className="py-10 text-center text-xs text-[var(--text-secondary)]">
            Seçili şube veya arama kriterine uygun planlanmış sınav bulunamadı.
          </GlassCard>
        ) : (
          <div className="space-y-2.5">
            {filteredExams.map((ex) => (
              <GlassCard
                key={ex.id}
                className={ex.revised ? 'border-l-4 border-l-[var(--semantic-warning)]' : ''}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ex.classNames.map((cn) => (
                      <GlassBadge key={cn} variant="lime">
                        {cn}
                      </GlassBadge>
                    ))}
                    {ex.deliveryMode === 'butterfly' && (
                      <GlassBadge variant="info">Kelebek Salon Dağıtımı</GlassBadge>
                    )}
                  </div>
                  {ex.revised && <GlassBadge variant="warning">SAAT / TARİH GÜNCELLENDİ</GlassBadge>}
                </div>

                <h2 className="text-base font-extrabold">{ex.courseName}</h2>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm mt-1.5 tabular-nums">
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <Clock className="w-4 h-4 text-[var(--accent-ink)]" />
                    {formatTrFullDate(ex.date)} • Saat {ex.time}
                  </span>
                  <span className="text-xs text-[var(--text-secondary)]">
                    Süre: {ex.durationMin} dk
                  </span>
                </div>

                {ex.revised && ex.previousDate && (
                  <p className="text-[11px] text-[var(--semantic-warning)] mt-1 tabular-nums">
                    Önceki tarih/saat: {ex.previousDate} {ex.previousTime}
                  </p>
                )}

                <div className="mt-2.5 pt-2.5 border-t border-[var(--border-glass)] flex flex-wrap items-center gap-1.5 text-xs">
                  <MapPin className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                  <span className="text-[var(--text-secondary)]">Sınav Salonu:</span>
                  {ex.rooms.length === 0 ? (
                    <span className="font-medium">Okul panosunda ilan edilecek</span>
                  ) : (
                    ex.rooms.map((r, i) => (
                      <GlassBadge key={i} variant="outline">
                        {r.name} {r.floor ? `(${r.floor})` : ''}
                      </GlassBadge>
                    ))
                  )}
                </div>
              </GlassCard>
            ))}
          </div>
        )}

        {/* Official Exam Rules */}
        {data.rulesText && (
          <GlassCard className="space-y-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-[var(--semantic-info)]" />
              Sınav Kuralları ve Hatırlatmalar
            </h3>
            <p className="text-xs text-[var(--text-secondary)] whitespace-pre-line leading-relaxed">
              {data.rulesText}
            </p>
          </GlassCard>
        )}
      </main>
    </div>
  );
};
