import React, { useState } from 'react';
import { Gavel, Plus, Printer, ShieldAlert, Trash2 } from 'lucide-react';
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
import { BehaviorCaseRecord } from '@/types';
import { getTurkeyTodayIso } from '@/utils/format';
import { printOfficialSchoolDocument } from '@/utils/officialDocsPrint';

const STAGES: BehaviorCaseRecord['stage'][] = [
  'Sözlü Uyarı (EK-1)',
  'Öğrenci Sözleşmesi',
  'Veli Görüşmesi',
  'ÖDDK Sevk / Savunma',
  'Kurul Kararı',
];

const DECISIONS: NonNullable<BehaviorCaseRecord['decision']>[] = [
  'Devam Ediyor',
  'Uyarma',
  'Kınama',
  'Okul Değiştirme',
  'Kapatıldı (Olumlu)',
];

export const BehaviorBoardTab: React.FC = () => {
  const { state, currentUser, runEcosystemAction, confirmAction } = useApp();
  const [studentId, setStudentId] = useState('');
  const [stage, setStage] = useState<BehaviorCaseRecord['stage']>('Sözlü Uyarı (EK-1)');
  const [incidentDate, setIncidentDate] = useState(() => getTurkeyTodayIso());
  const [summary, setSummary] = useState('');
  const [parentNotified, setParentNotified] = useState(false);
  const [referToPdr, setReferToPdr] = useState(true);
  const [saving, setSaving] = useState(false);

  const isPrincipal = currentUser?.role === 'principal';
  const principalName =
    state.users.find((u) => u.role === 'principal' && u.active)?.name || 'Okul Müdürü';

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !summary.trim()) return;
    setSaving(true);
    try {
      await runEcosystemAction(
        () =>
          apiClient.createBehaviorCase({
            studentId,
            stage,
            incidentDate,
            summary: summary.trim(),
            parentNotified,
            referToPdr,
          }),
        {
          title: 'ÖDDK Süreç Kaydı Açıldı',
          description: referToPdr
            ? 'Rehberlik servisine otomatik destek yönlendirmesi de oluşturuldu.'
            : 'KVKK izole dosyası kaydedildi.',
        }
      );
      setSummary('');
    } finally {
      setSaving(false);
    }
  };

  const printCaseDoc = (c: BehaviorCaseRecord) => {
    printOfficialSchoolDocument({
      kind: 'gorevlendirme_yazisi',
      title: `ÖĞRENCİ DAVRANIŞLARINI DEĞERLENDİRME KURULU (ÖDDK) — ${c.stage.toUpperCase()}`,
      dateTr: c.incidentDate.split('-').reverse().join('.'),
      subjectText: `MEB İlköğretim Kurumları Yönetmeliği Davranış Değerlendirme Tutanağı (${c.stage})`,
      personName: `${c.studentName} (No: ${c.studentNo})`,
      personClassOrTitle: `${c.className} Şubesi`,
      principalName,
      bodyText: `Olay / Gözlem Tarihi: ${c.incidentDate.split('-').reverse().join('.')}\nGüncel Aşama: ${c.stage}\nKurul Kararı / Durum: ${c.decision || 'Devam Ediyor'}\nVeli Bilgilendirmesi: ${c.parentNotified ? 'Yapıldı' : 'Planlanıyor'}\nRehberlik (PDR) Desteği: ${c.referredToPdr ? 'Yönlendirildi' : '—'}\n\nKayıt Özeti:\n${c.summary}\n\nİşbu tutanak 6698 sayılı KVKK ve MEB Okul Öncesi Eğitim ve İlköğretim Kurumları Yönetmeliği gizlilik esasları uyarınca düzenlenmiştir.`,
    });
  };

  return (
    <div className="space-y-4">
      <GlassCard className="space-y-3.5 border-l-4 border-l-amber-500">
        <div>
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <Gavel className="w-4 h-4 text-amber-500" />
            ÖDDK — Öğrenci Davranışlarını Değerlendirme Kurulu (KVKK İzole)
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Yalnızca Okul Müdürü, Müdür Yardımcıları ve Rehber Öğretmen görebilir. MEB aşamalarını adım adım yürütüp tek tıkla resmî A4 tutanak yazdırın.
          </p>
        </div>

        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className={labelClass}>Öğrenci</label>
              <select
                required
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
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
            <div>
              <label className={labelClass}>Başlangıç Aşaması</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as BehaviorCaseRecord['stage'])}
                className={inputClass}
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Olay / Görüşme Tarihi</label>
              <input
                type="date"
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Olay Özeti / Yapıcı Önlem Notu</label>
            <textarea
              rows={2}
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Gözlem, alınan sözlü/yazılı önlem ve öğrenci görüşmesi notunu girin..."
              className={inputClass}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={parentNotified}
                  onChange={(e) => setParentNotified(e.target.checked)}
                  className="accent-[var(--accent-color)]"
                />
                Veli bilgilendirildi
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={referToPdr}
                  onChange={(e) => setReferToPdr(e.target.checked)}
                  className="accent-[var(--accent-color)]"
                />
                PDR Rehberlik Servisine otomatik yönlendir
              </label>
            </div>

            <GlassButton type="submit" variant="primary" disabled={saving || !studentId}>
              <Plus className="w-3.5 h-3.5" />
              ÖDDK Dosyası Aç
            </GlassButton>
          </div>
        </form>
      </GlassCard>

      {state.behaviorCases.length === 0 ? (
        <EmptyState
          icon={<ShieldAlert className="w-7 h-7" />}
          title="Aktif ÖDDK dosyası bulunmuyor"
          description="Sözlü uyarı (EK-1), öğrenci sözleşmesi veya kurul süreçlerini yukarıdan KVKK korumalı olarak başlatabilirsiniz."
        />
      ) : (
        <div className="space-y-2.5">
          {state.behaviorCases.map((c) => (
            <GlassCard key={c.id} className="space-y-2.5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <GlassBadge variant="warning">{c.stage}</GlassBadge>
                    <GlassBadge
                      variant={
                        c.decision === 'Kapatıldı (Olumlu)'
                          ? 'success'
                          : c.decision === 'Kınama' || c.decision === 'Okul Değiştirme'
                          ? 'danger'
                          : 'info'
                      }
                    >
                      {c.decision || 'Devam Ediyor'}
                    </GlassBadge>
                    <span className="text-sm font-extrabold">
                      {c.studentName} ({c.className} • #{c.studentNo})
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">{c.summary}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Tarih: {c.incidentDate.split('-').reverse().join('.')} • Açan: {c.createdByName}
                    {c.referredToPdr ? ' • PDR Yönlendirildi' : ''}
                    {c.parentNotified ? ' • Veli Bilgilendirildi' : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <select
                    value={c.stage}
                    onChange={(e) =>
                      runEcosystemAction(
                        () =>
                          apiClient.updateBehaviorCase(c.id, {
                            stage: e.target.value as BehaviorCaseRecord['stage'],
                          }),
                        { title: 'ÖDDK Aşaması Güncellendi' }
                      )
                    }
                    className="px-2.5 py-1.5 rounded-xl glass-pill text-xs font-semibold"
                  >
                    {STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <select
                    value={c.decision || 'Devam Ediyor'}
                    onChange={(e) =>
                      runEcosystemAction(
                        () =>
                          apiClient.updateBehaviorCase(c.id, {
                            decision: e.target.value as BehaviorCaseRecord['decision'],
                          }),
                        { title: 'Karar Güncellendi' }
                      )
                    }
                    className="px-2.5 py-1.5 rounded-xl glass-pill text-xs font-semibold"
                  >
                    {DECISIONS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <GlassButton size="sm" variant="secondary" onClick={() => printCaseDoc(c)}>
                    <Printer className="w-3.5 h-3.5" />
                    A4 Tutanak
                  </GlassButton>
                  {isPrincipal && (
                    <GlassButton
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        const ok = await confirmAction({
                          title: 'ÖDDK Dosyasını Sil',
                          message: `${c.studentName} kaydı kalıcı olarak silinsin mi?`,
                          danger: true,
                        });
                        if (ok) {
                          await runEcosystemAction(() => apiClient.deleteBehaviorCase(c.id), {
                            title: 'Kayıt Silindi',
                          });
                        }
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </GlassButton>
                  )}
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
};
