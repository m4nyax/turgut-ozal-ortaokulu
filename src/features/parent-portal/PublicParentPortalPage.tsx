import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BookMarked,
  Bus,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  KeyRound,
  Megaphone,
  PackageSearch,
  UtensilsCrossed,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { GlassBadge, GlassButton, GlassCard, inputClass, labelClass } from '@/components/ui/GlassUI';
import { TurkishDateInput, TurkishTime24Input } from '@/components/ui/TurkishDateTimeInputs';
import { MEB_ELECTIVE_COURSES } from '@/features/classroom-tools/ClassroomToolsPage';
import { apiClient } from '@/services/apiClient';
import { PublicParentPortalDTO } from '@/types';

export const PublicParentPortalPage: React.FC = () => {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [portal, setPortal] = useState<PublicParentPortalDTO | null>(null);

  // Parent appointment request form
  const [teacherId, setTeacherId] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [aptDate, setAptDate] = useState(() =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
  );
  const [aptTime, setAptTime] = useState('10:20');
  const [aptTopic, setAptTopic] = useState('Öğrenci Gelişim Görüşmesi');
  const [aptSent, setAptSent] = useState(false);

  // #16 Elective preference state
  const [el1, setEl1] = useState(MEB_ELECTIVE_COURSES[4]);
  const [el2, setEl2] = useState(MEB_ELECTIVE_COURSES[6]);
  const [el3, setEl3] = useState(MEB_ELECTIVE_COURSES[9]);
  const [elSaved, setElSaved] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.lookupParentPortal(code.trim().toUpperCase());
      setPortal(res);
      setTeacherId(res.teacherOfficeHours[0]?.teacherId || '');
      if (res.currentElectiveChoice) {
        setEl1(res.currentElectiveChoice.choice1 || MEB_ELECTIVE_COURSES[4]);
        setEl2(res.currentElectiveChoice.choice2 || MEB_ELECTIVE_COURSES[6]);
        setEl3(res.currentElectiveChoice.choice3 || MEB_ELECTIVE_COURSES[9]);
      }
      setElSaved(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erişim kodu doğrulanamadı.');
      setPortal(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveElectives = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !el1) return;
    try {
      const res = await apiClient.submitPublicParentElectives({
        code: code.trim().toUpperCase(),
        choice1: el1,
        choice2: el2,
        choice3: el3,
      });
      setElSaved(true);
      if (portal) {
        setPortal({
          ...portal,
          currentElectiveChoice: {
            choice1: res.choice.choice1,
            choice2: res.choice.choice2,
            choice3: res.choice.choice3,
            updatedAt: res.choice.updatedAt,
          },
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Seçmeli ders tercihi kaydedilemedi.');
    }
  };

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherId || !parentName.trim()) return;
    try {
      await apiClient.requestParentPortalAppointment({
        code: code.trim().toUpperCase(),
        teacherId,
        parentName: parentName.trim(),
        parentPhone: parentPhone.trim() || undefined,
        date: aptDate,
        time: aptTime,
        topic: aptTopic.trim(),
      });
      setAptSent(true);
      setParentName('');
      setParentPhone('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Randevu talebi gönderilemedi.');
    }
  };

  return (
    <div className="min-h-[100dvh] app-canvas text-[var(--text-primary)] p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-5">
        <header className="relative rounded-3xl overflow-hidden border border-[var(--border-glass)] shadow-[var(--shadow-elevated)] min-h-[168px] sm:min-h-[196px] flex flex-col justify-end">
          <img
            src="/visuals/parent-portal-cover.jpg"
            alt="Pursaklar Turgut Özal Ortaokulu Kampüsü"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/25"
          />
          <div className="relative z-10 p-5 sm:p-6 flex flex-wrap items-end justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <BrandLogo variant="mark" size="md" className="text-white" />
              <div className="text-white">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#CCFF00]">
                  T.C. PURSAKLAR • KURUM KODU: 725531
                </p>
                <h1 className="text-lg sm:text-2xl font-black tracking-tight leading-snug">
                  Turgut Özal Ortaokulu Veli Portalı
                </h1>
                <p className="text-xs text-white/80 mt-0.5">
                  Şifresiz, KVKK korumalı öğrenci sınav, devamsızlık, servis ve randevu takibi
                </p>
              </div>
            </div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-black/55 backdrop-blur-md border border-white/20 text-white text-xs font-bold hover:bg-black/75 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Personel Girişi
            </Link>
          </div>
        </header>

        {!portal ? (
          <GlassCard className="max-w-lg mx-auto p-6 space-y-4">
            <div className="text-center space-y-1.5">
              <div className="w-12 h-12 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] flex items-center justify-center mx-auto">
                <KeyRound className="w-6 h-6" />
              </div>
              <h2 className="text-base font-extrabold">Veli Erişim Koduyla Giriş</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Şifre veya üyelik gerekmez. Sınıf öğretmeninizden aldığınız <strong>VELI-XXXXXX</strong> kodunu girerek yalnızca öğrencinize ait sınav, devamsızlık, servis ve yemekhane bilgilerini görebilirsiniz.
              </p>
            </div>

            <form onSubmit={handleLookup} className="space-y-3">
              <div>
                <label className={labelClass}>Veli Erişim Kodu</label>
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="Örn: VELI-A1B2C3"
                  className={`${inputClass} text-center font-mono text-base tracking-widest uppercase`}
                />
              </div>
              {error && (
                <p className="text-xs font-semibold text-[var(--semantic-danger)] text-center">{error}</p>
              )}
              <GlassButton type="submit" variant="primary" className="w-full" disabled={loading}>
                {loading ? 'Doğrulanıyor...' : 'Öğrenci Bilgilerini Görüntüle'}
              </GlassButton>
            </form>
          </GlassCard>
        ) : (
          <div className="space-y-4">
            {/* STUDENT PROFILE & DISMISSAL */}
            <GlassCard highlighted className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold">{portal.student.fullName}</h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Şube: <strong>{portal.student.className}</strong> • Okul No:{' '}
                    <strong>{portal.student.studentNo}</strong> • Çıkış:{' '}
                    <strong>{portal.student.dismissalMode}</strong>
                  </p>
                  {portal.student.busInfo && (
                    <p className="text-xs text-[var(--accent-ink)] font-semibold mt-0.5 flex items-center gap-1">
                      <Bus className="w-3.5 h-3.5" />
                      Servis: {portal.student.busInfo.plate} ({portal.student.busInfo.routeName}) •{' '}
                      {portal.student.busInfo.driverName} {portal.student.busInfo.driverPhone}
                    </p>
                  )}
                </div>
              </div>
              <GlassButton size="sm" variant="secondary" onClick={() => setPortal(null)}>
                Farklı Kod Gir
              </GlassButton>
            </GlassCard>

            {/* ATTENDANCE & EXAMS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <GlassCard className="space-y-3">
                <h3 className="text-sm font-extrabold">Devamsızlık, Geç Kalma & Revir Özeti</h3>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-2xl glass-pill">
                    <p className="text-[11px] text-[var(--text-secondary)]">Yoklama Devamsız</p>
                    <p className="text-lg font-extrabold">{portal.attendanceSummary.absentCount}</p>
                  </div>
                  <div className="p-2.5 rounded-2xl glass-pill">
                    <p className="text-[11px] text-[var(--text-secondary)]">Geç Kalma</p>
                    <p className="text-lg font-extrabold">{portal.attendanceSummary.lateCount}</p>
                  </div>
                  <div className="p-2.5 rounded-2xl glass-pill">
                    <p className="text-[11px] text-[var(--text-secondary)]">İzinli / Raporlu</p>
                    <p className="text-lg font-extrabold">{portal.attendanceSummary.excusedCount}</p>
                  </div>
                </div>
                {portal.attendanceSummary.recentLogs.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[var(--border-glass)]">
                    {portal.attendanceSummary.recentLogs.map((l, i) => (
                      <div key={i} className="text-xs flex items-center justify-between p-2 rounded-xl glass-pill">
                        <span className="font-semibold">{l.type}</span>
                        <span className="text-[var(--text-muted)] tabular-nums">
                          {l.date} • {l.time}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>

              <GlassCard className="space-y-3">
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-[var(--accent-ink)]" />
                  Yaklaşan Ortak Sınavlar ({portal.student.className})
                </h3>
                {portal.upcomingExams.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    Yayınlanmış yaklaşan sınav kaydı bulunmuyor.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {portal.upcomingExams.map((ex) => (
                      <div key={ex.id} className="p-2.5 rounded-2xl glass-pill flex items-center justify-between text-xs">
                        <div>
                          <p className="font-bold">{ex.courseName}</p>
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            {ex.rooms.join(', ') || 'Salon açıklanacak'}
                          </p>
                        </div>
                        <GlassBadge variant="lime">
                          {ex.date} • {ex.time}
                        </GlassBadge>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>
            </div>

            {/* TEACHER APPOINTMENT BOOKING */}
            <GlassCard className="space-y-3">
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[var(--accent-ink)]" />
                Öğretmen Veli Görüşme Randevusu Talep Et
              </h3>
              {portal.teacherOfficeHours.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {portal.teacherOfficeHours.map((oh, idx) => (
                    <GlassBadge key={idx} variant="outline">
                      {oh.teacherName} ({oh.branch}): {oh.day} {oh.timeRange}
                    </GlassBadge>
                  ))}
                </div>
              )}

              {aptSent ? (
                <div className="p-3.5 rounded-2xl bg-[var(--semantic-success-bg)] border border-[var(--semantic-success-border)] text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--semantic-success)]" />
                  Randevu talebiniz ilgili öğretmene iletildi. Onaylandığında okul kapı listesine otomatik eklenecektir.
                </div>
              ) : portal.teacherOfficeHours.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">
                  Şu an çevrim içi görüşme saati tanımlı öğretmen bulunmuyor.
                </p>
              ) : (
                <form onSubmit={handleBookAppointment} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  <div>
                    <label className={labelClass}>Öğretmen</label>
                    <select value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className={inputClass}>
                      {Array.from(
                        new Map(portal.teacherOfficeHours.map((x) => [x.teacherId, x])).values()
                      ).map((t) => (
                        <option key={t.teacherId} value={t.teacherId}>
                          {t.teacherName} ({t.branch})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Veli Adı Soyadı</label>
                    <input required value={parentName} onChange={(e) => setParentName(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Telefon (İsteğe Bağlı)</label>
                    <input value={parentPhone} onChange={(e) => setParentPhone(e.target.value)} placeholder="05xx..." className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Tarih</label>
                    <TurkishDateInput value={aptDate} onChange={setAptDate} />
                  </div>
                  <div>
                    <label className={labelClass}>Saat</label>
                    <TurkishTime24Input value={aptTime} onChange={setAptTime} />
                  </div>
                  <div>
                    <label className={labelClass}>Konu</label>
                    <input value={aptTopic} onChange={(e) => setAptTopic(e.target.value)} className={inputClass} />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
                    <GlassButton type="submit" variant="primary" size="sm">
                      Randevu Talebi Gönder
                    </GlassButton>
                  </div>
                </form>
              )}
            </GlassCard>

            {/* CAFETERIA MENU & SCHOOL ANNOUNCEMENTS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <GlassCard className="space-y-2.5">
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <UtensilsCrossed className="w-4 h-4 text-[var(--accent-ink)]" />
                  Haftalık Yemekhane Menüsü
                </h3>
                {portal.preschoolMenu.every((m) => !m.breakfast && !m.lunch && !m.snack) ? (
                  <p className="text-xs text-[var(--text-secondary)]">Haftalık yemek listesi henüz girilmedi.</p>
                ) : (
                  <div className="space-y-1.5 text-xs">
                    {portal.preschoolMenu.map((m) => (
                      <div key={m.day} className="p-2.5 rounded-xl glass-pill">
                        <strong className="text-[var(--accent-ink)]">{m.day}:</strong>{' '}
                        {[m.breakfast, m.lunch, m.snack].filter(Boolean).join(' • ') || '—'}
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>

              <GlassCard className="space-y-2.5">
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-[var(--accent-ink)]" />
                  Genel Okul Duyuruları
                </h3>
                {portal.schoolAnnouncements.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)]">Aktif duyuru bulunmuyor.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {portal.schoolAnnouncements.map((a) => (
                      <div key={a.id} className="p-2.5 rounded-xl glass-pill">
                        <p className="font-bold">{a.title}</p>
                        <p className="text-[var(--text-secondary)] mt-0.5 line-clamp-2">{a.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>
            </div>

            {/* #12 KVKK MEDIA CONSENT STATUS + #16 ELECTIVE COURSE PREFERENCES */}
            <GlassCard className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <BookMarked className="w-4 h-4 text-[var(--accent-ink)]" />
                  Seçmeli Ders Tercih Bildirimi & KVKK Görsel İzin Durumu
                </h3>
                <GlassBadge
                  variant={
                    portal.student.mediaConsent === 'approved'
                      ? 'success'
                      : portal.student.mediaConsent === 'denied'
                      ? 'warning'
                      : 'default'
                  }
                >
                  <Camera className="w-3 h-3" />
                  KVKK Fotoğraf İzni:{' '}
                  {portal.student.mediaConsent === 'approved'
                    ? 'Onaylı'
                    : portal.student.mediaConsent === 'denied'
                    ? 'Paylaşılmasın'
                    : 'Belirtilmedi'}
                </GlassBadge>
              </div>

              {elSaved ? (
                <div className="p-3 rounded-2xl bg-[var(--semantic-success-bg)] border border-[var(--semantic-success-border)] text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--semantic-success)]" />
                  Seçmeli ders tercihleriniz okul idaresine kaydedildi ({el1}, {el2}, {el3}).
                </div>
              ) : (
                <form onSubmit={handleSaveElectives} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                  <div>
                    <label className={labelClass}>1. Seçmeli Ders Tercihi</label>
                    <select value={el1} onChange={(e) => setEl1(e.target.value)} className={inputClass}>
                      {MEB_ELECTIVE_COURSES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>2. Seçmeli Ders Tercihi</label>
                    <select value={el2} onChange={(e) => setEl2(e.target.value)} className={inputClass}>
                      {MEB_ELECTIVE_COURSES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <label className={labelClass}>3. Tercih</label>
                      <select value={el3} onChange={(e) => setEl3(e.target.value)} className={inputClass}>
                        {MEB_ELECTIVE_COURSES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <GlassButton type="submit" variant="primary" size="sm">
                      Kaydet
                    </GlassButton>
                  </div>
                </form>
              )}
            </GlassCard>

            {/* #5 PUBLIC LOST & FOUND VITRINE */}
            {portal.lostItems && portal.lostItems.length > 0 && (
              <GlassCard className="space-y-3">
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <PackageSearch className="w-4 h-4 text-[var(--accent-ink)]" />
                  Okul Güvenliği Kayıp Eşya Vitrini ({portal.lostItems.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {portal.lostItems.map((item) => (
                    <div key={item.id} className="p-2.5 rounded-2xl glass-pill space-y-1.5">
                      {item.photoDataUrl && (
                        <img
                          src={item.photoDataUrl}
                          alt={item.title}
                          className="w-full h-28 object-cover rounded-xl"
                        />
                      )}
                      <p className="text-xs font-extrabold">{item.title}</p>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {item.category} • {item.foundLocation} ({item.foundDate})
                      </p>
                    </div>
                  ))}
                </div>
              </GlassCard>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
