import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bus,
  Plus,
  Printer,
  Trash2,
  UserCheck,
  Wand2,
} from 'lucide-react';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { TurkishDateInput } from '@/components/ui/TurkishDateTimeInputs';
import { LgsSubjectBarChart } from '@/components/ui/VisualKit';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { LgsStudentResult, ShiftKind } from '@/types';
import { printOfficialSchoolDocument } from '@/utils/officialDocsPrint';

function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export const LgsAnalysisTab: React.FC = () => {
  const { state, runEcosystemAction, confirmAction, notify } = useApp();
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedTrialId, setSelectedTrialId] = useState<string>('');
  const [tTitle, setTTitle] = useState('');
  const [tDate, setTDate] = useState(() => todayIso());
  const [tGrade, setTGrade] = useState('8. Sınıf');
  const [csvText, setCsvText] = useState('');

  const activeTrial = useMemo(() => {
    if (!state.lgsTrials.length) return null;
    return state.lgsTrials.find((t) => t.id === selectedTrialId) || state.lgsTrials[0];
  }, [state.lgsTrials, selectedTrialId]);

  const classStats = useMemo(() => {
    if (!activeTrial) return [];
    const map = new Map<
      string,
      { count: number; netSum: number; scoreSum: number; tur: number; mat: number; fen: number }
    >();
    for (const r of activeTrial.results) {
      const cur = map.get(r.className) || { count: 0, netSum: 0, scoreSum: 0, tur: 0, mat: 0, fen: 0 };
      cur.count += 1;
      cur.netSum += r.totalNet;
      cur.scoreSum += r.score;
      cur.tur += r.turkce;
      cur.mat += r.mat;
      cur.fen += r.fen;
      map.set(r.className, cur);
    }
    return Array.from(map.entries())
      .map(([className, v]) => ({
        className,
        count: v.count,
        avgNet: Number((v.netSum / v.count).toFixed(2)),
        avgScore: Number((v.scoreSum / v.count).toFixed(1)),
        avgTur: Number((v.tur / v.count).toFixed(1)),
        avgMat: Number((v.mat / v.count).toFixed(1)),
        avgFen: Number((v.fen / v.count).toFixed(1)),
      }))
      .sort((a, b) => b.avgScore - a.avgScore);
  }, [activeTrial]);

  const subjectChartData = useMemo(() => {
    if (!activeTrial || activeTrial.results.length === 0) return [];
    const n = activeTrial.results.length;
    const avg = (fn: (r: LgsStudentResult) => number) =>
      activeTrial.results.reduce((s, r) => s + fn(r), 0) / n;
    return [
      { code: 'TR', label: 'Türkçe', avgNet: avg((r) => r.turkce), maxNet: 20 },
      { code: 'MAT', label: 'Matematik', avgNet: avg((r) => r.mat), maxNet: 20 },
      { code: 'FEN', label: 'Fen Bilimleri', avgNet: avg((r) => r.fen), maxNet: 20 },
      { code: 'İNK', label: 'T.C. İnkılap Tarihi', avgNet: avg((r) => r.inkilap), maxNet: 10 },
      { code: 'DİN', label: 'Din Kültürü', avgNet: avg((r) => r.din), maxNet: 10 },
      { code: 'İNG', label: 'Yabancı Dil (İng.)', avgNet: avg((r) => r.ing), maxNet: 10 },
    ];
  }, [activeTrial]);

  const dykRecommendations = useMemo(() => {
    if (!activeTrial || activeTrial.results.length === 0) return [];
    const avgMat =
      activeTrial.results.reduce((s, r) => s + r.mat, 0) / activeTrial.results.length;
    const avgFen =
      activeTrial.results.reduce((s, r) => s + r.fen, 0) / activeTrial.results.length;
    return activeTrial.results
      .filter((r) => r.mat < Math.max(8, avgMat * 0.75) || r.fen < Math.max(8, avgFen * 0.75))
      .slice(0, 12);
  }, [activeTrial]);

  const handleSaveTrial = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: Partial<LgsStudentResult>[] = lines
      .map((line) => {
        const p = line.split(/[;\t,]/).map((s) => s.trim());
        if (p.length < 4) return null;
        return {
          studentNo: p[0],
          studentName: p[1],
          className: p[2] || '8-A',
          turkce: Number(p[3]?.replace(',', '.')) || 0,
          mat: Number(p[4]?.replace(',', '.')) || 0,
          fen: Number(p[5]?.replace(',', '.')) || 0,
          inkilap: Number(p[6]?.replace(',', '.')) || 0,
          din: Number(p[7]?.replace(',', '.')) || 0,
          ing: Number(p[8]?.replace(',', '.')) || 0,
          score: Number(p[9]?.replace(',', '.')) || 0,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (!tTitle.trim() || parsed.length === 0) {
      notify(
        'Eksik veri',
        'Deneme başlığı ve en az 1 öğrenci satırı girin (No;Ad Soyad;Şube;Türkçe;Mat;Fen;İnk;Din;İng).',
        'normal',
        'warning'
      );
      return;
    }
    await runEcosystemAction(
      () => apiClient.createLgsTrial({ title: tTitle.trim(), date: tDate, grade: tGrade, results: parsed }),
      { title: 'LGS Deneme Analizi Yüklendi', description: `${parsed.length} öğrenci sonucu hesaplandı.` }
    );
    setTTitle('');
    setCsvText('');
    setCreateOpen(false);
  };

  const sortedResults = useMemo(
    () => (activeTrial ? [...activeTrial.results].sort((a, b) => b.score - a.score) : []),
    [activeTrial]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {state.lgsTrials.map((tr) => (
            <GlassButton
              key={tr.id}
              size="sm"
              variant={activeTrial?.id === tr.id ? 'primary' : 'secondary'}
              onClick={() => setSelectedTrialId(tr.id)}
            >
              {tr.title} ({tr.date})
            </GlassButton>
          ))}
        </div>
        <GlassButton size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus className="w-3.5 h-3.5" />
          Yeni Deneme Sonucu Yükle
        </GlassButton>
      </div>

      {!activeTrial ? (
        <EmptyState
          illustration="exams"
          title="Henüz LGS / Deneme analizi yüklenmedi"
          description="8. sınıf LGS veya tarama deneme sonuçlarını Excel/CSV yapıştırarak yükleyin; şube ortalamaları ve DYK hedef öğrenci grupları otomatik oluşsun."
        />
      ) : (
        <div className="space-y-4">
          {/* Visual 6-Subject Average Net Comparison Chart */}
          {subjectChartData.length > 0 && (
            <GlassCard className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[var(--accent-ink)]" />
                  Ders Bazlı Okul Net Ortalamaları
                </h4>
                <GlassBadge variant="outline">{activeTrial.results.length} Öğrenci</GlassBadge>
              </div>
              <LgsSubjectBarChart subjects={subjectChartData} />
            </GlassCard>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {classStats.map((cs) => (
              <GlassCard key={cs.className} className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-extrabold">{cs.className}</h4>
                  <GlassBadge variant="lime">{cs.avgScore} Puan</GlassBadge>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {cs.count} öğrenci • Ort. Toplam Net: <strong>{cs.avgNet}</strong>
                </p>
                <div className="grid grid-cols-3 gap-1.5 text-[11px] pt-1">
                  <div className="p-2 rounded-xl glass-pill text-center">
                    <span className="text-[var(--text-muted)] block">Türkçe</span>
                    <strong className="tabular-nums">{cs.avgTur}</strong>
                  </div>
                  <div className="p-2 rounded-xl glass-pill text-center">
                    <span className="text-[var(--text-muted)] block">Matematik</span>
                    <strong className="tabular-nums">{cs.avgMat}</strong>
                  </div>
                  <div className="p-2 rounded-xl glass-pill text-center">
                    <span className="text-[var(--text-muted)] block">Fen Bil.</span>
                    <strong className="tabular-nums">{cs.avgFen}</strong>
                  </div>
                </div>
              </GlassCard>
            ))}
          </div>

          {dykRecommendations.length > 0 && (
            <GlassCard className="space-y-2">
              <h4 className="text-sm font-extrabold">DYK / Etüt Destek Grubu Önerisi (Matematik & Fen Odaklı)</h4>
              <div className="flex flex-wrap gap-1.5">
                {dykRecommendations.map((r, i) => (
                  <GlassBadge key={`${r.studentNo}-${i}`} variant="warning">
                    {r.className} • {r.studentName} (Mat: {r.mat}, Fen: {r.fen})
                  </GlassBadge>
                ))}
              </div>
            </GlassCard>
          )}

          <GlassCard className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold">
                {activeTrial.title} — Öğrenci Sıralaması ({activeTrial.results.length})
              </h4>
              <GlassButton
                size="sm"
                variant="danger"
                onClick={async () => {
                  const ok = await confirmAction({
                    title: 'Denemeyi Sil',
                    message: `"${activeTrial.title}" analizi silinsin mi?`,
                    confirmLabel: 'Sil',
                    danger: true,
                  });
                  if (ok) {
                    await runEcosystemAction(() => apiClient.deleteLgsTrial(activeTrial.id), {
                      title: 'Deneme Silindi',
                    });
                  }
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Sil
              </GlassButton>
            </div>

            {/* Mobile Card Ranking (< md) */}
            <div className="space-y-2 md:hidden">
              {sortedResults.map((r, i) => (
                <div
                  key={`m-${r.studentNo}-${i}`}
                  className="p-3 rounded-2xl glass-pill border border-[var(--border-glass)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-[var(--surface-hover)] text-[11px] font-black flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold truncate">{r.studentName}</p>
                        <p className="text-[10px] text-[var(--text-secondary)]">
                          {r.className} • Toplam Net: <strong>{r.totalNet}</strong>
                        </p>
                      </div>
                    </div>
                    <GlassBadge variant={r.score >= 400 ? 'success' : r.score >= 300 ? 'lime' : 'outline'}>
                      {r.score} Puan
                    </GlassBadge>
                  </div>
                  <div className="grid grid-cols-6 gap-1 text-center text-[10px]">
                    {[
                      ['TR', r.turkce],
                      ['MAT', r.mat],
                      ['FEN', r.fen],
                      ['İNK', r.inkilap],
                      ['DİN', r.din],
                      ['İNG', r.ing],
                    ].map(([lbl, val]) => (
                      <div key={String(lbl)} className="py-1 rounded-lg bg-[var(--bg-secondary)]/70">
                        <span className="block text-[9px] text-[var(--text-muted)]">{lbl}</span>
                        <strong className="tabular-nums">{val}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-glass)] text-left text-[var(--text-secondary)]">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 pr-3">Öğrenci</th>
                    <th className="py-2 px-2">Şube</th>
                    <th className="py-2 px-2 text-center" title="Türkçe (20 Soru)">TR</th>
                    <th className="py-2 px-2 text-center" title="Matematik (20 Soru)">MAT</th>
                    <th className="py-2 px-2 text-center" title="Fen Bilimleri (20 Soru)">FEN</th>
                    <th className="py-2 px-2 text-center" title="T.C. İnkılap Tarihi (10 Soru)">İNK</th>
                    <th className="py-2 px-2 text-center" title="Din Kültürü ve Ahlak Bilgisi (10 Soru)">DİN</th>
                    <th className="py-2 px-2 text-center" title="Yabancı Dil / İngilizce (10 Soru)">İNG</th>
                    <th className="py-2 px-2 text-center">Net</th>
                    <th className="py-2 pl-2 text-right">LGS Puanı</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-glass)]">
                  {sortedResults.map((r, i) => (
                    <tr key={`${r.studentNo}-${i}`} className="hover:bg-[var(--surface-hover)]">
                      <td className="py-2 pr-2 text-[var(--text-muted)]">{i + 1}</td>
                      <td className="py-2 pr-3 font-semibold whitespace-nowrap">{r.studentName}</td>
                      <td className="py-2 px-2">{r.className}</td>
                      <td className="py-2 px-2 text-center tabular-nums">{r.turkce}</td>
                      <td className="py-2 px-2 text-center tabular-nums">{r.mat}</td>
                      <td className="py-2 px-2 text-center tabular-nums">{r.fen}</td>
                      <td className="py-2 px-2 text-center tabular-nums">{r.inkilap}</td>
                      <td className="py-2 px-2 text-center tabular-nums">{r.din}</td>
                      <td className="py-2 px-2 text-center tabular-nums">{r.ing}</td>
                      <td className="py-2 px-2 text-center font-bold tabular-nums">{r.totalNet}</td>
                      <td className="py-2 pl-2 text-right">
                        <GlassBadge variant={r.score >= 400 ? 'success' : r.score >= 300 ? 'lime' : 'outline'}>
                          {r.score}
                        </GlassBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </div>
      )}

      <GlassModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="LGS / Deneme Sınavı Sonucu Yükle"
        subtitle="Her satıra: No;Ad Soyad;Şube;Türkçe;Mat;Fen;İnkılap;Din;İngilizce (Puan otomatik hesaplanır)"
        size="lg"
      >
        <form onSubmit={handleSaveTrial} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Deneme Adı</label>
              <input
                required
                value={tTitle}
                onChange={(e) => setTTitle(e.target.value)}
                placeholder="Örn: 8. Sınıf LGS Deneme-3"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Tarih</label>
              <TurkishDateInput value={tDate} onChange={setTDate} />
            </div>
            <div>
              <label className={labelClass}>Sınıf Düzeyi</label>
              <select value={tGrade} onChange={(e) => setTGrade(e.target.value)} className={inputClass}>
                <option value="8. Sınıf">8. Sınıf (LGS)</option>
                <option value="7. Sınıf">7. Sınıf</option>
                <option value="6. Sınıf">6. Sınıf</option>
                <option value="5. Sınıf">5. Sınıf</option>
              </select>
            </div>
          </div>
          <textarea
            required
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={'101;Ali Yılmaz;8-A;18;16;17;9;10;9\n102;Zeynep Kaya;8-A;19;18;19;10;10;10'}
            className={`${inputClass} font-mono`}
          />
          <div className="flex justify-end gap-2">
            <GlassButton type="button" variant="ghost" onClick={() => setCreateOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary">Analizi Kaydet</GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  );
};

export const DutyStudentsAndBusesTab: React.FC = () => {
  const { state, runEcosystemAction } = useApp();
  const [autoShift, setAutoShift] = useState<ShiftKind>('morning');
  const [autoLoc, setAutoLoc] = useState('Ana Giriş & İdare Koridoru');

  // Bus modal
  const [busOpen, setBusOpen] = useState(false);
  const [plate, setPlate] = useState('');
  const [routeName, setRouteName] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [busShift, setBusShift] = useState<ShiftKind | 'both'>('both');

  return (
    <div className="space-y-4">
      {/* NÖBETÇİ ÖĞRENCİ ÇİZELGESİ */}
      <GlassCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[var(--accent-ink)]" />
              Haftalık Nöbetçi Öğrenci Çizelgesi ({state.dutyStudents.length})
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Öğrenci listelerinden adil sıra ile Sabahçı / Öğleci haftalık nöbetçi öğrenci dağıtımı ve A4 kapı çıktısı.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={autoShift}
              onChange={(e) => setAutoShift(e.target.value as ShiftKind)}
              className={`${inputClass} !w-36 !py-1.5`}
            >
              <option value="morning">Sabahçı (6-8)</option>
              <option value="afternoon">Öğleci (5-7)</option>
            </select>
            <input
              value={autoLoc}
              onChange={(e) => setAutoLoc(e.target.value)}
              className={`${inputClass} !w-44 !py-1.5`}
              placeholder="Nöbet noktası"
            />
            <GlassButton
              size="sm"
              variant="primary"
              onClick={() =>
                runEcosystemAction(
                  () =>
                    apiClient.autoGenerateDutyStudents({
                      shift: autoShift,
                      location: autoLoc,
                    }),
                  { title: '5 Günlük Nöbetçi Öğrenci Dağıtıldı' }
                )
              }
            >
              <Wand2 className="w-3.5 h-3.5" />
              Otomatik Dağıt
            </GlassButton>
            {state.dutyStudents.length > 0 && (
              <GlassButton
                size="sm"
                variant="secondary"
                onClick={() =>
                  printOfficialSchoolDocument({
                    kind: 'teblig_tebellug',
                    title: 'HAFTALIK NÖBETÇİ ÖĞRENCİ ÇİZELGESİ',
                    dateTr: new Date().toLocaleDateString('tr-TR'),
                    subjectText: 'Nöbetçi Öğrenci Görev Listesi',
                    bodyText: 'Aşağıda isimleri yazılı öğrenciler belirtilen tarih ve devrede nöbetçi öğrenci olarak görevlendirilmiştir.',
                    staffRows: state.dutyStudents.slice(0, 20).map((d) => ({
                      name: `${d.studentName} (${d.className} #${d.studentNo})`,
                      title: `${d.date} ${d.day} • ${d.shift === 'afternoon' ? 'Öğleci' : 'Sabahçı'} • ${d.location}`,
                    })),
                  })
                }
              >
                <Printer className="w-3.5 h-3.5" />
                A4 Çıktı
              </GlassButton>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {state.dutyStudents.slice(0, 12).map((ds) => (
            <div key={ds.id} className="p-3 rounded-2xl glass-pill flex items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold">
                  {ds.studentName} <span className="text-[var(--text-muted)]">({ds.className})</span>
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {ds.date} {ds.day} • {ds.shift === 'afternoon' ? 'Öğleci' : 'Sabahçı'} • {ds.location}
                </p>
              </div>
              <button
                type="button"
                onClick={() => runEcosystemAction(() => apiClient.deleteDutyStudent(ds.id))}
                className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* OKUL SERVİSLERİ & ÇIKIŞ BİLGİSİ */}
      <GlassCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <Bus className="w-4 h-4 text-[var(--accent-ink)]" />
              Okul Servisleri & Öğrenci Çıkış Listesi (Sabahçı 13:30 / Öğleci 19:20)
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Servis plakaları ve öğrenci çıkış modları Güvenlik & Kapı ekranıyla anlık senkronize olur.
            </p>
          </div>
          <GlassButton size="sm" variant="primary" onClick={() => setBusOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            Servis Aracı Ekle
          </GlassButton>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {state.schoolBuses.map((b) => (
            <div key={b.id} className="p-3 rounded-2xl glass-pill space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <GlassBadge variant="lime">{b.plate}</GlassBadge>
                <button
                  type="button"
                  onClick={() => runEcosystemAction(() => apiClient.deleteSchoolBus(b.id), { title: 'Servis Silindi' })}
                  className="w-7 h-7 rounded-lg glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="font-bold">{b.routeName}</p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Şoför: {b.driverName || '—'} {b.driverPhone ? `• ${b.driverPhone}` : ''}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Kayıtlı Öğrenci: {b.studentIds.length} kişi
              </p>
            </div>
          ))}
        </div>

        {state.students.length > 0 && (
          <div className="pt-2 border-t border-[var(--border-glass)] space-y-2">
            <p className="text-xs font-bold">Öğrenci Çıkış Şekli Atama (İlk 30 Öğrenci)</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {state.students.slice(0, 30).map((stu) => (
                <div key={stu.id} className="p-2.5 rounded-xl glass-pill flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-semibold">
                    {stu.className} • {stu.fullName}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <select
                      value={stu.dismissalMode || 'Yaya'}
                      onChange={(e) =>
                        runEcosystemAction(() =>
                          apiClient.updateStudentDismissal(
                            stu.id,
                            e.target.value as 'Servis' | 'Veli Alımı' | 'Yaya',
                            stu.busId
                          )
                        )
                      }
                      className={`${inputClass} !py-1 !text-[11px] !w-28`}
                    >
                      <option value="Yaya">Yaya</option>
                      <option value="Veli Alımı">Veli Alımı</option>
                      <option value="Servis">Servis</option>
                    </select>
                    {stu.dismissalMode === 'Servis' && state.schoolBuses.length > 0 && (
                      <select
                        value={stu.busId || ''}
                        onChange={(e) =>
                          runEcosystemAction(() =>
                            apiClient.updateStudentDismissal(stu.id, 'Servis', e.target.value)
                          )
                        }
                        className={`${inputClass} !py-1 !text-[11px] !w-28`}
                      >
                        <option value="">Servis...</option>
                        {state.schoolBuses.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.plate}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </GlassCard>

      <GlassModal open={busOpen} onClose={() => setBusOpen(false)} title="Yeni Okul Servisi Ekle">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!plate.trim() || !routeName.trim()) return;
            await runEcosystemAction(
              () =>
                apiClient.createSchoolBus({
                  plate: plate.trim(),
                  routeName: routeName.trim(),
                  driverName: driverName.trim(),
                  driverPhone: driverPhone.trim(),
                  shift: busShift,
                }),
              { title: 'Servis Aracı Eklendi' }
            );
            setPlate('');
            setRouteName('');
            setDriverName('');
            setDriverPhone('');
            setBusOpen(false);
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Plaka</label>
              <input required value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="06 C 1234" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Devre</label>
              <select
                value={busShift}
                onChange={(e) => setBusShift(e.target.value as ShiftKind | 'both')}
                className={inputClass}
              >
                <option value="both">Sabahçı & Öğleci</option>
                <option value="morning">Sadece Sabahçı</option>
                <option value="afternoon">Sadece Öğleci</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Güzergah</label>
            <input required value={routeName} onChange={(e) => setRouteName(e.target.value)} placeholder="Örn: Saray - Altınova - Fatih Mah." className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Şoför Adı</label>
              <input value={driverName} onChange={(e) => setDriverName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Şoför Telefon</label>
              <input value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setBusOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary">Kaydet</GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  );
};
