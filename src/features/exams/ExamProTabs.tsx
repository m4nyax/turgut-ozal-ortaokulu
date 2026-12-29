import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { printOfficialSchoolDocument } from '@/utils/officialDocsPrint';

// ============================================================================
// #10: TÜRKİYE YÜZYILI MAARİF MODELİ — ORTAK SINAV KAZANIM ANALİZİ
// ============================================================================
export const MaarifOutcomeAnalysisTab: React.FC = () => {
  const { state, runEcosystemAction, confirmAction } = useApp();
  const [title, setTitle] = useState('1. Dönem 1. Ortak Yazılı Analizi');
  const [grade, setGrade] = useState('6. Sınıf');
  const [subject, setSubject] = useState('Matematik');
  const [term, setTerm] = useState('1. Dönem 1. Yazılı');
  const [maarifPlanNote, setMaarifPlanNote] = useState('');
  const [questions, setQuestions] = useState<
    { no: number; outcomeText: string; successPct: number }[]
  >([
    { no: 1, outcomeText: 'Doğal sayılarla işlem önceliği', successPct: 78 },
    { no: 2, outcomeText: 'Bölünebilme kuralları uygulaması', successPct: 44 },
    { no: 3, outcomeText: 'Kesirlerle problem çözme', successPct: 62 },
    { no: 4, outcomeText: 'Oran ve veri yorumlama', successPct: 39 },
  ]);
  const [saving, setSaving] = useState(false);

  const addQuestionRow = () => {
    setQuestions((prev) => [
      ...prev,
      { no: prev.length + 1, outcomeText: '', successPct: 65 },
    ]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = questions
      .filter((q) => q.outcomeText.trim())
      .map((q, idx) => ({ ...q, no: idx + 1 }));
    if (cleaned.length === 0) return;
    setSaving(true);
    try {
      await runEcosystemAction(
        () =>
          apiClient.createExamOutcome({
            title: title.trim(),
            grade,
            subject: subject.trim(),
            term: term.trim(),
            maarifPlanNote: maarifPlanNote.trim() || undefined,
            questions: cleaned,
          }),
        {
          title: 'Maarif Kazanım Analizi Kaydedildi',
          description: '%50 altı kazanımlar telafi planı uyarısıyla işaretlendi.',
        }
      );
      setMaarifPlanNote('');
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = (analysis: (typeof state.examOutcomeAnalyses)[number]) => {
    const principal =
      state.users.find((u) => u.role === 'principal' && u.active)?.name || 'Okul Müdürü';
    const avg =
      analysis.questions.length > 0
        ? Math.round(
            analysis.questions.reduce((s, q) => s + q.successPct, 0) / analysis.questions.length
          )
        : 0;
    const weakCount = analysis.questions.filter((q) => q.successPct < 50).length;
    printOfficialSchoolDocument({
      kind: 'denetim_tutanagi',
      title: `ORTAK SINAV SORU / KAZANIM BAŞARI ANALİZ RAPORU`,
      dateTr: new Date().toLocaleDateString('tr-TR'),
      subjectText: `${analysis.grade} ${analysis.subject} — ${analysis.term} (${analysis.title})`,
      bodyText: `Öğretmen / Zümre: ${analysis.teacherName}\nGenel Ortalama Başarı: %${avg} • %50 Altı Telafi Gerektiren Kazanım Sayısı: ${weakCount}\nTelafi / DYK Planı: ${
        analysis.maarifPlanNote || 'Başarı oranı %50 altında kalan kazanımlar bir sonraki hafta ders içi ve DYK saatlerinde tekrar edilecektir.'
      }`,
      tableHeaders: ['Soru No', 'Ölçülen Kazanım / Öğrenme Çıktısı', 'Başarı (%)', 'Durum'],
      tableRows: analysis.questions.map((q) => [
        String(q.no),
        q.outcomeText,
        `%${q.successPct}`,
        q.successPct < 50 ? 'TELAFİ GEREKLİ (<%50)' : q.successPct < 70 ? 'Geliştirilmeli' : 'Yeterli',
      ]),
      principalName: principal,
    });
  };

  return (
    <div className="space-y-4">
      <GlassCard className="space-y-4">
        <div>
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[var(--accent-ink)]" />
            Türkiye Yüzyılı Maarif Modeli — Ortak Sınav Soru / Kazanım Analizi
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Her soru için kazanım başarı yüzdesini girin. %50 altındaki kazanımlar otomatik kırmızı telafi uyarısıyla raporlanır ve tek tıkla A4 Zümre Analiz Tutanağı alınır.
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div>
              <label className={labelClass}>Analiz Başlığı</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Sınıf Düzeyi</label>
              <select value={grade} onChange={(e) => setGrade(e.target.value)} className={inputClass}>
                <option value="5. Sınıf">5. Sınıf</option>
                <option value="6. Sınıf">6. Sınıf</option>
                <option value="7. Sınıf">7. Sınıf</option>
                <option value="8. Sınıf">8. Sınıf</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Ders</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Dönem / Sınav</label>
              <input
                type="text"
                required
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className={labelClass}>Soru Bazlı Kazanım Başarı Oranları (%)</label>
              <GlassButton type="button" size="sm" variant="secondary" onClick={addQuestionRow}>
                <Plus className="w-3.5 h-3.5" />
                Soru Ekle
              </GlassButton>
            </div>
            {questions.map((q, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-2 sm:col-span-1 text-center text-xs font-extrabold glass-pill py-2.5 rounded-xl">
                  S{idx + 1}
                </div>
                <div className="col-span-7 sm:col-span-8">
                  <input
                    type="text"
                    required
                    value={q.outcomeText}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, outcomeText: e.target.value } : row
                        )
                      )
                    }
                    placeholder="Örn. Çok adımlı kesir problemlerini çözer"
                    className={inputClass}
                  />
                </div>
                <div className="col-span-3 sm:col-span-2">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={q.successPct}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, successPct: Number(e.target.value) } : row
                        )
                      )
                    }
                    className={inputClass}
                  />
                </div>
                <div className="hidden sm:flex sm:col-span-1 justify-end">
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-2 rounded-xl text-[var(--text-muted)] hover:text-[#FF3B30] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div>
            <label className={labelClass}>Zümre Telafi & DYK Aksiyon Notu</label>
            <input
              type="text"
              value={maarifPlanNote}
              onChange={(e) => setMaarifPlanNote(e.target.value)}
              placeholder="Örn. %50 altındaki 2. ve 4. kazanımlar Cuma DYK etüdünde tekrar edilecektir."
              className={inputClass}
            />
          </div>

          <div className="flex justify-end">
            <GlassButton type="submit" variant="primary" disabled={saving}>
              Kazanım Analizini Kaydet
            </GlassButton>
          </div>
        </form>
      </GlassCard>

      {/* Saved Analyses */}
      {state.examOutcomeAnalyses.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="w-7 h-7" />}
          title="Kayıtlı sınav kazanım analizi yok"
          description="Ortak sınav soru başarı yüzdelerini kaydettiğinizde otomatik grafik ve A4 Zümre raporu burada listelenir."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {state.examOutcomeAnalyses.map((an) => {
            const avg = Math.round(
              an.questions.reduce((s, q) => s + q.successPct, 0) / Math.max(1, an.questions.length)
            );
            const weak = an.questions.filter((q) => q.successPct < 50);
            return (
              <GlassCard key={an.id} className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <GlassBadge variant="lime">{an.grade}</GlassBadge>
                      <GlassBadge variant="info">{an.subject}</GlassBadge>
                      <GlassBadge variant={avg >= 65 ? 'success' : avg >= 50 ? 'warning' : 'danger'}>
                        Ort. %{avg}
                      </GlassBadge>
                    </div>
                    <h4 className="text-sm font-extrabold mt-1.5">{an.title}</h4>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {an.term} • {an.teacherName}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <GlassButton size="sm" variant="secondary" onClick={() => handlePrint(an)}>
                      <Printer className="w-3.5 h-3.5" />
                      A4 Rapor
                    </GlassButton>
                    <GlassButton
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        const ok = await confirmAction({
                          title: 'Analizi Sil',
                          message: `"${an.title}" analizini silmek istiyor musunuz?`,
                          danger: true,
                        });
                        if (ok) {
                          await runEcosystemAction(() => apiClient.deleteExamOutcome(an.id), {
                            title: 'Analiz Silindi',
                          });
                        }
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </GlassButton>
                  </div>
                </div>

                <div className="space-y-2">
                  {an.questions.map((q) => (
                    <div key={q.no} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="truncate font-semibold">
                          S{q.no}. {q.outcomeText}
                        </span>
                        <span
                          className={`font-extrabold tabular-nums shrink-0 ${
                            q.successPct < 50
                              ? 'text-[#FF3B30]'
                              : q.successPct < 70
                              ? 'text-amber-500'
                              : 'text-emerald-500'
                          }`}
                        >
                          %{q.successPct}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--surface-hover)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            q.successPct < 50
                              ? 'bg-[#FF3B30]'
                              : q.successPct < 70
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(4, q.successPct))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {weak.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-[#FF3B30]/10 border border-[#FF3B30]/30 text-[11px] flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#FF3B30] shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-[#FF3B30]">
                        {weak.length} kazanımda %50 altı başarı tespit edildi.
                      </strong>
                      {an.maarifPlanNote && (
                        <p className="text-[var(--text-secondary)] mt-0.5">{an.maarifPlanNote}</p>
                      )}
                    </div>
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// #13: DÖNEM SONU e-OKUL NOT GİRİŞİ & KARNE KAPANIŞ TAKİBİ
// ============================================================================
export const TermClosureTab: React.FC = () => {
  const { state, currentUser, runEcosystemAction } = useApp();
  const [className, setClassName] = useState('8-A');
  const [subject, setSubject] = useState('Matematik');
  const [saving, setSaving] = useState(false);

  const isManager = currentUser?.role === 'principal' || currentUser?.role === 'admin';

  const rows = useMemo(() => {
    if (isManager) return state.termClosureChecks;
    return state.termClosureChecks.filter((r) => r.teacherId === currentUser?.id);
  }, [state.termClosureChecks, isManager, currentUser]);

  const schoolProgress = useMemo(() => {
    if (rows.length === 0) return 0;
    const totalChecks = rows.length * 5;
    const doneChecks = rows.reduce(
      (sum, r) =>
        sum +
        (r.exam1Done ? 1 : 0) +
        (r.exam2Done ? 1 : 0) +
        (r.participationDone ? 1 : 0) +
        (r.projectDone ? 1 : 0) +
        (r.reportCommentDone ? 1 : 0),
      0
    );
    return Math.round((doneChecks / totalChecks) * 100);
  }, [rows]);

  const handleAddRow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim() || !subject.trim()) return;
    setSaving(true);
    try {
      await runEcosystemAction(
        () =>
          apiClient.upsertTermClosure({
            className: className.trim(),
            subject: subject.trim(),
            exam1Done: false,
            exam2Done: false,
            participationDone: false,
            projectDone: false,
            reportCommentDone: false,
          }),
        { title: 'e-Okul Kapanış Satırı Eklendi' }
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleField = async (
    row: (typeof rows)[number],
    field: 'exam1Done' | 'exam2Done' | 'participationDone' | 'projectDone' | 'reportCommentDone'
  ) => {
    await runEcosystemAction(() =>
      apiClient.upsertTermClosure({
        className: row.className,
        subject: row.subject,
        teacherId: row.teacherId,
        exam1Done: field === 'exam1Done' ? !row.exam1Done : row.exam1Done,
        exam2Done: field === 'exam2Done' ? !row.exam2Done : row.exam2Done,
        participationDone:
          field === 'participationDone' ? !row.participationDone : row.participationDone,
        projectDone: field === 'projectDone' ? !row.projectDone : row.projectDone,
        reportCommentDone:
          field === 'reportCommentDone' ? !row.reportCommentDone : row.reportCommentDone,
      })
    );
  };

  return (
    <div className="space-y-4">
      <GlassCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-[var(--accent-ink)]" />
              Dönem Sonu e-Okul Not Girişi & Karne Kapanış Takibi
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Karne haftasında hangi sınıf ve dersin not, proje ve karne görüşü girişlerinin bittiğini tek ekranda görün.
            </p>
          </div>
          <GlassBadge variant={schoolProgress === 100 ? 'success' : 'lime'}>
            Tamamlanma: %{schoolProgress}
          </GlassBadge>
        </div>

        <div className="h-2.5 rounded-full bg-[var(--surface-hover)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--accent-color)] transition-all"
            style={{ width: `${schoolProgress}%` }}
          />
        </div>

        <form onSubmit={handleAddRow} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end pt-1">
          <div className="sm:col-span-4">
            <label className={labelClass}>Şube</label>
            <input
              type="text"
              required
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="Örn. 8-A"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-5">
            <label className={labelClass}>Ders</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Örn. Matematik"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-3">
            <GlassButton type="submit" variant="primary" className="w-full" disabled={saving}>
              <Plus className="w-3.5 h-3.5" />
              Ders Satırı Ekle
            </GlassButton>
          </div>
        </form>
      </GlassCard>

      {rows.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="w-7 h-7" />}
          title="Henüz kapanış takip satırı eklenmedi"
          description="Sorumlu olduğunuz şube ve dersi ekleyerek e-Okul not girişi ilerlemenizi işaretleyin."
        />
      ) : (
        <GlassCard className="overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-[var(--border-glass)] text-[var(--text-secondary)] text-left">
                <th className="py-2.5 px-2">Şube / Ders</th>
                <th className="py-2.5 px-2">Öğretmen</th>
                <th className="py-2.5 px-2 text-center">1. Yazılı</th>
                <th className="py-2.5 px-2 text-center">2. Yazılı</th>
                <th className="py-2.5 px-2 text-center">Katılım</th>
                <th className="py-2.5 px-2 text-center">Proje</th>
                <th className="py-2.5 px-2 text-center">Karne Görüşü</th>
                <th className="py-2.5 px-2 text-right">Durum</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-glass)]">
              {rows.map((r) => {
                const done = [
                  r.exam1Done,
                  r.exam2Done,
                  r.participationDone,
                  r.projectDone,
                  r.reportCommentDone,
                ].filter(Boolean).length;
                const fields: (
                  | 'exam1Done'
                  | 'exam2Done'
                  | 'participationDone'
                  | 'projectDone'
                  | 'reportCommentDone'
                )[] = [
                  'exam1Done',
                  'exam2Done',
                  'participationDone',
                  'projectDone',
                  'reportCommentDone',
                ];
                return (
                  <tr key={r.id} className="hover:bg-[var(--surface-hover)]/40">
                    <td className="py-2.5 px-2 font-bold">
                      {r.className} • {r.subject}
                    </td>
                    <td className="py-2.5 px-2 text-[var(--text-secondary)]">{r.teacherName}</td>
                    {fields.map((f) => (
                      <td key={f} className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => void toggleField(r, f)}
                          className={`w-8 h-8 rounded-xl inline-flex items-center justify-center cursor-pointer transition-colors ${
                            r[f]
                              ? 'bg-emerald-500 text-white'
                              : 'glass-pill text-[var(--text-muted)]'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                      </td>
                    ))}
                    <td className="py-2.5 px-2 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <GlassBadge variant={done === 5 ? 'success' : 'warning'}>
                          {done}/5
                        </GlassBadge>
                        <button
                          type="button"
                          onClick={() =>
                            runEcosystemAction(() => apiClient.deleteTermClosure(r.id), {
                              title: 'Satır Silindi',
                            })
                          }
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[#FF3B30] cursor-pointer"
                          title="Sil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </GlassCard>
      )}
    </div>
  );
};
