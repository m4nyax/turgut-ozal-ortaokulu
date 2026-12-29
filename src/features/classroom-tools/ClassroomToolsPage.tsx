import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  Check,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  Printer,
  RotateCcw,
  Shuffle,
  Sparkles,
  Timer,
  Users,
  X,
} from 'lucide-react';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  PageHeader,
  SegmentedRail,
  StatCard,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { printOfficialSchoolDocument } from '@/utils/officialDocsPrint';

export const MEB_ELECTIVE_COURSES = [
  "Kur'an-ı Kerim",
  'Peygamberimizin Hayatı',
  'Temel Dini Bilgiler',
  'Yabancı Dil (İngilizce)',
  'Matematik Uygulamaları',
  'Bilim Uygulamaları',
  'Zeka Oyunları',
  'Yazarlık ve Yazma Becerileri',
  'Okuma Becerileri',
  'Bilişim Teknolojileri ve Yazılım',
  'Çevre Eğitimi ve İklim Değişikliği',
  'Medya Okuryazarlığı',
  'Halk Kültürü',
  'Drama',
  'Görsel Sanatlar',
  'Müzik',
  'Spor ve Fiziki Etkinlikler',
];

function playTimerChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.16);
      osc.stop(ctx.currentTime + i * 0.16 + 0.46);
    });
  } catch {
    // AudioContext blocked or unsupported
  }
}

export const ClassroomToolsPage: React.FC = () => {
  const { state, currentUser, runEcosystemAction, notify } = useApp();
  const [tab, setTab] = useState<'tools' | 'electives'>('tools');

  // --- Shared Class & Subject selector for #18 ---
  const classNames = useMemo(() => {
    const set = new Set<string>();
    (state.students || []).forEach((s) => set.add(s.className));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'tr-TR', { numeric: true }));
  }, [state.students]);

  const [selectedClass, setSelectedClass] = useState<string>('');
  const activeClass = selectedClass || classNames[0] || '';
  const [subject, setSubject] = useState<string>(
    currentUser?.branch || currentUser?.branches?.[0] || 'Matematik'
  );

  const classStudents = useMemo(
    () =>
      (state.students || [])
        .filter((s) => s.className === activeClass)
        .sort((a, b) => a.studentNo.localeCompare(b.studentNo, 'tr-TR', { numeric: true })),
    [state.students, activeClass]
  );

  // --- Tool 1: Fair Random Student Picker ---
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [currentPicked, setCurrentPicked] = useState<string | null>(null);
  const [fairMode, setFairMode] = useState(true);

  const handlePickRandom = () => {
    if (classStudents.length === 0) return;
    let pool = fairMode
      ? classStudents.filter((s) => !pickedIds.includes(s.id))
      : classStudents;
    if (pool.length === 0) {
      setPickedIds([]);
      pool = classStudents;
      notify('Yeni Tur Başladı', 'Sınıftaki tüm öğrenciler en az bir kez seçildi.', 'normal', 'info');
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    setCurrentPicked(chosen.id);
    if (fairMode) setPickedIds((prev) => (prev.includes(chosen.id) ? prev : [...prev, chosen.id]));
  };

  // --- Tool 2: Fullscreen Classroom Countdown Timer ---
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);
  const timerBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playTimerChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const minsStr = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secsStr = String(secondsLeft % 60).padStart(2, '0');

  // --- Tool 3: Automatic Group Builder ---
  const [groupSize, setGroupSize] = useState(4);
  const [groups, setGroups] = useState<(typeof classStudents)[]>([]);

  const handleBuildGroups = () => {
    if (classStudents.length === 0) return;
    const shuffled = [...classStudents].sort(() => Math.random() - 0.5);
    const out: (typeof classStudents)[] = [];
    for (let i = 0; i < shuffled.length; i += groupSize) {
      out.push(shuffled.slice(i, i + groupSize));
    }
    setGroups(out);
  };

  // --- Tool 4: Quick Marks (+/- / Homework) ---
  const marksByStudent = useMemo(() => {
    const map = new Map<string, (typeof state.classroomMarks)[number]>();
    for (const m of state.classroomMarks) {
      if (m.subject.toLocaleLowerCase('tr-TR') === subject.trim().toLocaleLowerCase('tr-TR')) {
        map.set(m.studentId, m);
      }
    }
    return map;
  }, [state.classroomMarks, subject]);

  // --- #16 Elective Course State ---
  const [elStudentId, setElStudentId] = useState('');
  const [elTargetGrade, setElTargetGrade] = useState('6. Sınıf');
  const [el1, setEl1] = useState(MEB_ELECTIVE_COURSES[4]);
  const [el2, setEl2] = useState(MEB_ELECTIVE_COURSES[6]);
  const [el3, setEl3] = useState(MEB_ELECTIVE_COURSES[9]);

  const electiveDemand = useMemo(() => {
    const map = new Map<string, { course: string; firstChoice: number; totalMentions: number }>();
    for (const rec of state.electiveChoices) {
      [rec.choice1, rec.choice2, rec.choice3].forEach((c, idx) => {
        if (!c) return;
        const cur = map.get(c) || { course: c, firstChoice: 0, totalMentions: 0 };
        if (idx === 0) cur.firstChoice += 1;
        cur.totalMentions += 1;
        map.set(c, cur);
      });
    }
    return Array.from(map.values()).sort((a, b) => b.totalMentions - a.totalMentions);
  }, [state.electiveChoices]);

  const printElectiveSummary = () => {
    const principal =
      state.users.find((u) => u.role === 'principal' && u.active)?.name || 'Okul Müdürü';
    printOfficialSchoolDocument({
      kind: 'denetim_tutanagi',
      title: 'SEÇMELİ DERS TERCİH DAĞILIMI VE AÇILACAK GRUP TUTANAĞI',
      dateTr: new Date().toLocaleDateString('tr-TR'),
      subjectText: `Toplam ${state.electiveChoices.length} Öğrenci Tercihi (MEB En Az 10 Öğrenci Kuralı)`,
      bodyText:
        'Veli Portalı ve sınıf rehber öğretmenleri aracılığıyla toplanan seçmeli ders tercihleri doğrultusunda ders bazlı öğrenci sayıları ve açılabilecek grup adetleri aşağıda hesaplanmıştır.',
      tableHeaders: ['Seçmeli Ders Adı', '1. Tercih', 'Toplam Talep', 'Açılacak Grup (Min 10 Öğr.)'],
      tableRows: electiveDemand.map((row) => [
        row.course,
        String(row.firstChoice),
        String(row.totalMentions),
        row.totalMentions >= 10
          ? `${Math.max(1, Math.ceil(row.totalMentions / 24))} Grup Açılabilir`
          : 'Yetersiz (<10)',
      ]),
      principalName: principal,
    });
  };

  if (currentUser?.role === 'staff' || currentUser?.role === 'parent') {
    return (
      <GlassCard>
        <p className="text-sm font-bold">Akademik Ders Araçları Alanı</p>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          Bu modül yalnızca Okul Müdürü, Müdür Yardımcıları ve Öğretmenler içindir.
        </p>
      </GlassCard>
    );
  }

  const pickedStudent = classStudents.find((s) => s.id === currentPicked);

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Sparkles className="w-5 h-5" />}
        title="Ders Araçları & Seçmeli"
        subtitle="Reklamsız, internet kesilse bile çalışan sınıf içi ders yardımcısı (rastgele seçici, kronometre, grup kurucu, +/- çetele) ve MEB seçmeli ders tercih havuzu."
        badge={<GlassBadge variant="lime">ETAP Akıllı Tahta Uyumlu</GlassBadge>}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Aktif Şube Öğrencisi"
          value={classStudents.length}
          hint={activeClass || 'Şube seçin'}
          icon={<Users className="w-4 h-4" />}
        />
        <StatCard
          label="Adil Tur Kalan"
          value={Math.max(0, classStudents.length - pickedIds.length)}
          hint={`${pickedIds.length} kişi söz aldı`}
          tone="accent"
          icon={<Sparkles className="w-4 h-4" />}
        />
        <StatCard
          label="Seçmeli Tercih"
          value={state.electiveChoices.length}
          hint="Veli Portalı + Öğretmen"
          tone="info"
          icon={<BookMarked className="w-4 h-4" />}
        />
        <StatCard
          label="Açılabilir Seçmeli"
          value={electiveDemand.filter((d) => d.totalMentions >= 10).length}
          hint="En az 10 talep alan ders"
          tone="success"
          icon={<Check className="w-4 h-4" />}
        />
      </div>

      <SegmentedRail
        value={tab}
        onChange={setTab}
        items={[
          { id: 'tools', label: 'Ders Yardımcım (Akıllı Tahta)' },
          {
            id: 'electives',
            label: 'Seçmeli Ders Tercih & Grup Hesabı',
            badge: state.electiveChoices.length || undefined,
          },
        ]}
      />

      {/* ====================================================================
          TAB 1: CLASSROOM SMARTBOARD TOOLS (#18)
         ==================================================================== */}
      {tab === 'tools' && (
        <div className="space-y-4">
          {/* Class & Subject Selector Bar */}
          <GlassCard className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Çalışılan Şube</label>
              <select
                value={activeClass}
                onChange={(e) => {
                  setSelectedClass(e.target.value);
                  setPickedIds([]);
                  setCurrentPicked(null);
                  setGroups([]);
                }}
                className={inputClass}
              >
                {classNames.length === 0 ? (
                  <option value="">Henüz öğrenci listesi yok</option>
                ) : (
                  classNames.map((cn) => (
                    <option key={cn} value={cn}>
                      {cn} Şubesi ({state.students.filter((s) => s.className === cn).length} öğrenci)
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className={labelClass}>Ders (Artı / Ödev Çetelesi İçin)</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Örn. Matematik"
                className={inputClass}
              />
            </div>
          </GlassCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* 1. Fair Random Student Picker */}
            <GlassCard className="space-y-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[var(--accent-ink)]" />
                    Adil Rastgele Öğrenci Seçici
                  </h3>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Adil Tur açıkken sınıftaki herkes söz almadan aynı öğrenci tekrar seçilmez.
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fairMode}
                    onChange={(e) => setFairMode(e.target.checked)}
                    className="accent-[var(--accent-color)]"
                  />
                  Adil Tur
                </label>
              </div>

              <div className="py-6 px-4 rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] text-center">
                {pickedStudent ? (
                  <>
                    <span className="font-mono text-xs font-extrabold text-[var(--accent-ink)]">
                      {pickedStudent.className} • #{pickedStudent.studentNo}
                    </span>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight mt-1">
                      {pickedStudent.fullName}
                    </p>
                  </>
                ) : (
                  <p className="text-sm font-semibold text-[var(--text-secondary)]">
                    Tahtaya kalkacak öğrenciyi seçmek için butona dokunun
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <GlassButton
                  variant="primary"
                  onClick={handlePickRandom}
                  disabled={classStudents.length === 0}
                  className="flex-1"
                >
                  <Shuffle className="w-4 h-4" />
                  Rastgele Öğrenci Seç
                </GlassButton>
                <GlassButton
                  variant="secondary"
                  onClick={() => {
                    setPickedIds([]);
                    setCurrentPicked(null);
                  }}
                >
                  <RotateCcw className="w-4 h-4" />
                  Turu Sıfırla
                </GlassButton>
              </div>
            </GlassCard>

            {/* 2. Fullscreen Countdown Timer */}
            <div ref={timerBoxRef}>
              <GlassCard className="space-y-3.5 h-full flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold flex items-center gap-2">
                      <Timer className="w-4 h-4 text-[var(--accent-ink)]" />
                      Sınav & Etkinlik Kronometresi
                    </h3>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Süre bitiminde yumuşak zil sesi çalar; akıllı tahtada tam ekran açılabilir.
                    </p>
                  </div>
                  <GlassButton
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      if (document.fullscreenElement) {
                        void document.exitFullscreen();
                      } else {
                        void timerBoxRef.current?.requestFullscreen?.();
                      }
                    }}
                    title="Tam Ekran"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </GlassButton>
                </div>

                <div className="py-5 text-center rounded-2xl glass-pill">
                  <p
                    className={`text-5xl sm:text-6xl font-black tabular-nums tracking-tight ${
                      secondsLeft <= 30 && secondsLeft > 0 ? 'text-[#FF3B30] animate-pulse' : ''
                    }`}
                  >
                    {minsStr}:{secsStr}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {[1, 3, 5, 10, 20, 40].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setTimerRunning(false);
                          setSecondsLeft(m * 60);
                        }}
                        className="px-2.5 py-1.5 rounded-xl glass-pill text-xs font-bold hover:border-[var(--accent-border)] cursor-pointer"
                      >
                        {m} dk
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <GlassButton
                      variant="primary"
                      className="flex-1"
                      onClick={() => setTimerRunning((r) => !r)}
                    >
                      {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      {timerRunning ? 'Duraklat' : 'Başlat'}
                    </GlassButton>
                    <GlassButton
                      variant="secondary"
                      onClick={() => {
                        setTimerRunning(false);
                        setSecondsLeft(300);
                      }}
                    >
                      <RotateCcw className="w-4 h-4" />
                    </GlassButton>
                  </div>
                </div>
              </GlassCard>
            </div>
          </div>

          {/* 3. Automatic Group Builder */}
          <GlassCard className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <Users className="w-4 h-4 text-[var(--accent-ink)]" />
                  Otomatik Dengeli Grup Oluşturucu
                </h3>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Sınıf içi proje, deney veya münazara çalışmaları için öğrencileri rastgele eşit gruplara ayırın.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={groupSize}
                  onChange={(e) => setGroupSize(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl glass-pill text-xs font-bold"
                >
                  {[2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}’li Gruplar
                    </option>
                  ))}
                </select>
                <GlassButton
                  size="sm"
                  variant="primary"
                  onClick={handleBuildGroups}
                  disabled={classStudents.length === 0}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Grupları Karıştır
                </GlassButton>
              </div>
            </div>

            {groups.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {groups.map((grp, idx) => (
                  <div key={idx} className="p-3 rounded-2xl glass-pill space-y-1.5">
                    <GlassBadge variant="lime">{idx + 1}. Grup ({grp.length} kişi)</GlassBadge>
                    <ul className="space-y-1 text-xs font-semibold">
                      {grp.map((s) => (
                        <li key={s.id} className="truncate">
                          #{s.studentNo} {s.fullName}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>

          {/* 4. Quick + / - / Homework Tally Board */}
          <GlassCard className="space-y-3">
            <div>
              <h3 className="text-sm font-extrabold">
                Hızlı Artı (+) / Eksi (-) & Ödev Çetelesi — {activeClass || 'Şube'} ({subject})
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Yalnızca size ve okul idaresine görünür. Artı, eksi ve ödev işaretlerine göre dönem sonu önerilen ders içi katılım notu otomatik hesaplanır.
              </p>
            </div>

            {classStudents.length === 0 ? (
              <EmptyState
                icon={<Users className="w-7 h-7" />}
                title="Bu şubede öğrenci listesi bulunmuyor"
                description="Öğrenci Listeleri ekranından şube öğrencilerini eklediğinizde burada anlık + / - ve ödev takibi yapabilirsiniz."
              />
            ) : (
              <div className="space-y-2">
                {classStudents.map((stu) => {
                  const mk = marksByStudent.get(stu.id);
                  const plus = mk?.plusCount || 0;
                  const minus = mk?.minusCount || 0;
                  const hwDone = mk?.homeworkDone || 0;
                  const hwMiss = mk?.homeworkMissing || 0;
                  const suggestedScore = Math.max(
                    45,
                    Math.min(100, 80 + plus * 3 + hwDone * 2 - minus * 4 - hwMiss * 5)
                  );
                  return (
                    <div
                      key={stu.id}
                      className="p-2.5 rounded-2xl glass-pill flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)]">
                          #{stu.studentNo}
                        </span>
                        <span className="text-xs font-extrabold truncate">{stu.fullName}</span>
                        <GlassBadge
                          variant={
                            suggestedScore >= 85
                              ? 'success'
                              : suggestedScore >= 70
                              ? 'info'
                              : 'warning'
                          }
                        >
                          Öneri: {suggestedScore}
                        </GlassBadge>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0 tabular-nums">
                        <button
                          type="button"
                          onClick={() =>
                            runEcosystemAction(() =>
                              apiClient.bumpClassroomMark({
                                className: activeClass,
                                studentId: stu.id,
                                subject,
                                field: 'plusCount',
                              })
                            )
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-500 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> {plus}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            runEcosystemAction(() =>
                              apiClient.bumpClassroomMark({
                                className: activeClass,
                                studentId: stu.id,
                                subject,
                                field: 'minusCount',
                              })
                            )
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-[#FF3B30]/15 border border-[#FF3B30]/35 text-[#FF3B30] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" /> {minus}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            runEcosystemAction(() =>
                              apiClient.bumpClassroomMark({
                                className: activeClass,
                                studentId: stu.id,
                                subject,
                                field: 'homeworkDone',
                              })
                            )
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-sky-500/15 border border-sky-500/35 text-sky-500 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Ödev {hwDone}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            runEcosystemAction(() =>
                              apiClient.bumpClassroomMark({
                                className: activeClass,
                                studentId: stu.id,
                                subject,
                                field: 'homeworkMissing',
                              })
                            )
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-500 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Eksik {hwMiss}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        </div>
      )}

      {/* ====================================================================
          TAB 2: ELECTIVE COURSE PREFERENCES & GROUP PLANNER (#16)
         ==================================================================== */}
      {tab === 'electives' && (
        <div className="space-y-4">
          <GlassCard className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold flex items-center gap-2">
                  <BookMarked className="w-4 h-4 text-[var(--accent-ink)]" />
                  Seçmeli Ders Tercih Girişi (Veli Portalı ile Canlı Senkron)
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Veliler /veli ekranından kendi tercihlerini girebilir; sınıf öğretmenleri de buradan öğrenci adına tercih kaydedebilir.
                </p>
              </div>
              {electiveDemand.length > 0 && (
                <GlassButton size="sm" variant="secondary" onClick={printElectiveSummary}>
                  <Printer className="w-3.5 h-3.5" />
                  A4 Grup Dağılım Tutanağı
                </GlassButton>
              )}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!elStudentId) return;
                await runEcosystemAction(
                  () =>
                    apiClient.saveElectiveChoice({
                      studentId: elStudentId,
                      targetGrade: elTargetGrade,
                      choice1: el1,
                      choice2: el2,
                      choice3: el3,
                    }),
                  { title: 'Seçmeli Ders Tercihi Kaydedildi' }
                );
              }}
              className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
            >
              <div className="md:col-span-3">
                <label className={labelClass}>Öğrenci</label>
                <select
                  required
                  value={elStudentId}
                  onChange={(e) => setElStudentId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Öğrenci seçin...</option>
                  {state.students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.className} • #{s.studentNo} {s.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Gelecek Yıl</label>
                <select
                  value={elTargetGrade}
                  onChange={(e) => setElTargetGrade(e.target.value)}
                  className={inputClass}
                >
                  <option value="5. Sınıf">5. Sınıf</option>
                  <option value="6. Sınıf">6. Sınıf</option>
                  <option value="7. Sınıf">7. Sınıf</option>
                  <option value="8. Sınıf">8. Sınıf</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>1. Tercih</label>
                <select value={el1} onChange={(e) => setEl1(e.target.value)} className={inputClass}>
                  {MEB_ELECTIVE_COURSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>2. Tercih</label>
                <select value={el2} onChange={(e) => setEl2(e.target.value)} className={inputClass}>
                  {MEB_ELECTIVE_COURSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3 flex gap-2">
                <div className="flex-1">
                  <label className={labelClass}>3. Tercih</label>
                  <select value={el3} onChange={(e) => setEl3(e.target.value)} className={inputClass}>
                    {MEB_ELECTIVE_COURSES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <GlassButton type="submit" variant="primary" className="self-end" disabled={!elStudentId}>
                  Kaydet
                </GlassButton>
              </div>
            </form>
          </GlassCard>

          {/* Live Demand & Auto Group Count */}
          <GlassCard className="space-y-3">
            <h3 className="text-sm font-extrabold">
              Ders Bazlı Talep & Otomatik Açılacak Grup Hesabı (Min. 10 Öğrenci)
            </h3>
            {electiveDemand.length === 0 ? (
              <EmptyState
                icon={<BookMarked className="w-7 h-7" />}
                title="Henüz seçmeli ders tercihi girilmedi"
                description="Öğretmenler veya veliler tercih girdikçe hangi derslerde kaç grup açılacağı burada anlık hesaplanır."
              />
            ) : (
              <div className="space-y-2.5">
                {electiveDemand.map((row) => {
                  const maxVal = electiveDemand[0]?.totalMentions || 1;
                  const pct = Math.round((row.totalMentions / maxVal) * 100);
                  const groupsOpen =
                    row.totalMentions >= 10 ? Math.max(1, Math.ceil(row.totalMentions / 24)) : 0;
                  return (
                    <div key={row.course} className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold">{row.course}</span>
                        <div className="flex items-center gap-2 tabular-nums">
                          <span className="text-[var(--text-secondary)]">
                            1. Tercih: <strong>{row.firstChoice}</strong> • Toplam:{' '}
                            <strong>{row.totalMentions}</strong>
                          </span>
                          <GlassBadge variant={groupsOpen > 0 ? 'success' : 'warning'}>
                            {groupsOpen > 0 ? `${groupsOpen} Grup Açılır` : '10 Altı'}
                          </GlassBadge>
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--surface-hover)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--accent-color)]"
                          style={{ width: `${Math.max(5, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        </div>
      )}
    </div>
  );
};
