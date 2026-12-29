import React, { useState } from 'react';
import { Lock, Plus, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  SegmentedRail,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { TurkishDateInput } from '@/components/ui/TurkishDateTimeInputs';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { PdrCategory, PdrConfidentialSession, PdrReferralStatus } from '@/types';
import { isPdrAuthorized } from '@/utils/rbac';

const PDR_CATEGORIES: PdrCategory[] = [
  'Devamsızlık',
  'Akademik Destek',
  'Akran İlişkileri',
  'Duygusal/Sosyal',
  'Aile/Veli Görüşmesi',
  'Diğer',
];

function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export const PdrPage: React.FC = () => {
  const { state, currentUser, runEcosystemAction, confirmAction } = useApp();
  const [tab, setTab] = useState<'referrals' | 'sessions'>('referrals');

  // New Referral modal
  const [refOpen, setRefOpen] = useState(false);
  const [refStudentId, setRefStudentId] = useState('');
  const [refCat, setRefCat] = useState<PdrCategory>('Akademik Destek');
  const [refUrgency, setRefUrgency] = useState<'Normal' | 'Öncelikli' | 'Acil'>('Normal');
  const [refReason, setRefReason] = useState('');

  // New Confidential Session modal (PDR & Principal ONLY)
  const [sesOpen, setSesOpen] = useState(false);
  const [sesStudentId, setSesStudentId] = useState('');
  const [sesDate, setSesDate] = useState(() => todayIso());
  const [sesType, setSesType] = useState<PdrConfidentialSession['sessionType']>('Bireysel Öğrenci');
  const [sesRisk, setSesRisk] = useState<PdrConfidentialSession['riskLevel']>('Düşük');
  const [sesNotes, setSesNotes] = useState('');
  const [sesFollowUp, setSesFollowUp] = useState('');

  if (!currentUser) return null;

  const canAccessPdrVault = isPdrAuthorized(currentUser, state.rolePermissions);

  return (
    <div className="space-y-4">
      <GlassCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold flex items-center gap-2">
              PDR / Rehberlik Servisi — Yüksek KVKK İzolasyonlu Katman
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {canAccessPdrVault
                ? 'Yetkili PDR / Okul Müdürü görünümündesiniz. Tüm yönlendirmeleri ve gizli görüşme kayıtlarını yönetebilirsiniz.'
                : 'Öğretmen görünümündesiniz. Yalnızca kendi açtığınız yönlendirmelerin durumunu görebilirsiniz; görüşme notları tamamen gizlidir.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <GlassButton
            size="sm"
            variant="primary"
            onClick={() => {
              setRefStudentId(state.students[0]?.id || '');
              setRefOpen(true);
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            Rehberliğe Yönlendir
          </GlassButton>
          {canAccessPdrVault && (
            <GlassButton
              size="sm"
              variant="secondary"
              onClick={() => {
                setSesStudentId(state.students[0]?.id || '');
                setSesOpen(true);
              }}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
              Gizli Görüşme Kaydı
            </GlassButton>
          )}
        </div>
      </GlassCard>

      <SegmentedRail
        value={tab}
        onChange={setTab}
        items={[
          { id: 'referrals', label: 'Yönlendirmeler', badge: state.pdrReferrals.length },
          ...(canAccessPdrVault
            ? [{ id: 'sessions' as const, label: 'Gizli Görüşme Kasası (KVKK)', badge: state.pdrSessions.length }]
            : []),
        ]}
      />

      {tab === 'referrals' && (
        <div className="space-y-3">
          {state.pdrReferrals.length === 0 ? (
            <EmptyState
              icon={<UserCheck className="w-5 h-5" />}
              title="Rehberlik yönlendirmesi yok"
              description="Devamsızlık, akran ilişkileri veya akademik destek gerektiren bir öğrenciyi yukarıdan güvenle yönlendirebilirsiniz."
            />
          ) : (
            state.pdrReferrals.map((ref) => (
              <GlassCard key={ref.id} className="space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <GlassBadge
                        variant={
                          ref.urgency === 'Acil'
                            ? 'danger'
                            : ref.urgency === 'Öncelikli'
                            ? 'warning'
                            : 'outline'
                        }
                      >
                        {ref.urgency}
                      </GlassBadge>
                      <GlassBadge variant="info">{ref.category}</GlassBadge>
                      <span className="text-sm font-extrabold">
                        {ref.studentName} ({ref.className} • #{ref.studentNo})
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">{ref.briefReason}</p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-1">
                      Yönlendiren: {ref.referrerName} • {new Date(ref.createdAt).toLocaleDateString('tr-TR')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {canAccessPdrVault ? (
                      <select
                        value={ref.status}
                        onChange={(e) =>
                          runEcosystemAction(
                            () =>
                              apiClient.updatePdrReferral(ref.id, {
                                status: e.target.value as PdrReferralStatus,
                              }),
                            { title: 'Yönlendirme Durumu Güncellendi' }
                          )
                        }
                        className={`${inputClass} !py-1.5 !text-xs !w-auto`}
                      >
                        <option value="Bekliyor">Bekliyor</option>
                        <option value="Görüşüldü">Görüşüldü</option>
                        <option value="Takip Ediliyor">Takip Ediliyor</option>
                        <option value="Kapandı">Kapandı</option>
                      </select>
                    ) : (
                      <GlassBadge
                        variant={
                          ref.status === 'Kapandı' || ref.status === 'Görüşüldü'
                            ? 'success'
                            : ref.status === 'Takip Ediliyor'
                            ? 'info'
                            : 'warning'
                        }
                      >
                        {ref.status}
                      </GlassBadge>
                    )}

                    {(canAccessPdrVault || (ref.referrerId === currentUser.id && ref.status === 'Bekliyor')) && (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirmAction({
                            title: 'Yönlendirmeyi Sil',
                            message: 'Bu yönlendirme kaydı silinsin mi?',
                            confirmLabel: 'Sil',
                            danger: true,
                          });
                          if (ok) {
                            await runEcosystemAction(() => apiClient.deletePdrReferral(ref.id), {
                              title: 'Yönlendirme Silindi',
                            });
                          }
                        }}
                        className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </GlassCard>
            ))
          )}
        </div>
      )}

      {tab === 'sessions' && canAccessPdrVault && (
        <div className="space-y-3">
          {state.pdrSessions.length === 0 ? (
            <EmptyState
              icon={<Lock className="w-5 h-5" />}
              title="Gizli görüşme kaydı bulunmuyor"
              description="Buradaki kayıtlar sunucu düzeyinde izoledir ve diğer öğretmen veya destek personeline kesinlikle gönderilmez."
            />
          ) : (
            state.pdrSessions.map((s) => (
              <GlassCard key={s.id} className="space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <GlassBadge variant="outline">{s.sessionType}</GlassBadge>
                      <GlassBadge
                        variant={
                          s.riskLevel === 'Yüksek'
                            ? 'danger'
                            : s.riskLevel === 'Orta'
                            ? 'warning'
                            : 'success'
                        }
                      >
                        Risk: {s.riskLevel}
                      </GlassBadge>
                      <span className="text-sm font-extrabold">
                        {s.studentName} ({s.className})
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-primary)] mt-2 whitespace-pre-wrap">
                      {s.confidentialNotes}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-1.5">
                      Tarih: {s.date} • Uzman: {s.counselorName}
                      {s.followUpDate ? ` • Takip Randevusu: ${s.followUpDate}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmAction({
                        title: 'Görüşme Kaydını Sil',
                        message: 'Bu gizli görüşme kaydını kalıcı olarak silmek istiyor musunuz?',
                        confirmLabel: 'Sil',
                        danger: true,
                      });
                      if (ok) {
                        await runEcosystemAction(() => apiClient.deletePdrSession(s.id), {
                          title: 'Görüşme Kaydı Silindi',
                        });
                      }
                    }}
                    className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </GlassCard>
            ))
          )}
        </div>
      )}

      {/* NEW REFERRAL MODAL */}
      <GlassModal open={refOpen} onClose={() => setRefOpen(false)} title="Rehberlik Servisine Yönlendir">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!refStudentId || !refReason.trim()) return;
            await runEcosystemAction(
              () =>
                apiClient.createPdrReferral({
                  studentId: refStudentId,
                  category: refCat,
                  urgency: refUrgency,
                  briefReason: refReason.trim(),
                }),
              { title: 'Rehberlik Yönlendirmesi İletildi' }
            );
            setRefReason('');
            setRefOpen(false);
          }}
          className="space-y-3"
        >
          <div>
            <label className={labelClass}>Öğrenci</label>
            <select required value={refStudentId} onChange={(e) => setRefStudentId(e.target.value)} className={inputClass}>
              <option value="">Öğrenci seçin...</option>
              {state.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.className} • #{s.studentNo} {s.fullName}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Konu / Kategori</label>
              <select value={refCat} onChange={(e) => setRefCat(e.target.value as PdrCategory)} className={inputClass}>
                {PDR_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Öncelik</label>
              <select
                value={refUrgency}
                onChange={(e) => setRefUrgency(e.target.value as 'Normal' | 'Öncelikli' | 'Acil')}
                className={inputClass}
              >
                <option value="Normal">Normal</option>
                <option value="Öncelikli">Öncelikli</option>
                <option value="Acil">Acil</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Kısa Gözlem / Gerekçe</label>
            <textarea
              required
              rows={3}
              value={refReason}
              onChange={(e) => setRefReason(e.target.value)}
              placeholder="Sadece rehber öğretmen ve okul müdürü tarafından görülür..."
              className={inputClass}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setRefOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary" disabled={!refStudentId}>Yönlendir</GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* NEW CONFIDENTIAL SESSION MODAL */}
      <GlassModal
        open={sesOpen}
        onClose={() => setSesOpen(false)}
        title="Gizli PDR Görüşme Kaydı"
        subtitle="Yalnızca PDR Uzmanı ve Okul Müdürü görebilir (KVKK İzole)"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!sesStudentId || !sesNotes.trim()) return;
            await runEcosystemAction(
              () =>
                apiClient.createPdrSession({
                  studentId: sesStudentId,
                  date: sesDate,
                  sessionType: sesType,
                  riskLevel: sesRisk,
                  confidentialNotes: sesNotes.trim(),
                  followUpDate: sesFollowUp || undefined,
                }),
              { title: 'Gizli Görüşme Kaydedildi' }
            );
            setSesNotes('');
            setSesOpen(false);
          }}
          className="space-y-3"
        >
          <div>
            <label className={labelClass}>Öğrenci</label>
            <select required value={sesStudentId} onChange={(e) => setSesStudentId(e.target.value)} className={inputClass}>
              <option value="">Öğrenci seçin...</option>
              {state.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.className} • #{s.studentNo} {s.fullName}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className={labelClass}>Tarih</label>
              <TurkishDateInput value={sesDate} onChange={setSesDate} />
            </div>
            <div>
              <label className={labelClass}>Görüşme Türü</label>
              <select
                value={sesType}
                onChange={(e) => setSesType(e.target.value as PdrConfidentialSession['sessionType'])}
                className={inputClass}
              >
                <option value="Bireysel Öğrenci">Bireysel Öğrenci</option>
                <option value="Veli Görüşmesi">Veli Görüşmesi</option>
                <option value="Öğretmen Müşavirliği">Öğretmen Müşavirliği</option>
                <option value="Risk Takibi">Risk Takibi</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Risk Düzeyi</label>
              <select
                value={sesRisk}
                onChange={(e) => setSesRisk(e.target.value as PdrConfidentialSession['riskLevel'])}
                className={inputClass}
              >
                <option value="Düşük">Düşük</option>
                <option value="Orta">Orta</option>
                <option value="Yüksek">Yüksek</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Gizli Görüşme Notları</label>
            <textarea required rows={4} value={sesNotes} onChange={(e) => setSesNotes(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Takip Tarihi (İsteğe Bağlı)</label>
            <TurkishDateInput value={sesFollowUp} onChange={setSesFollowUp} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setSesOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary" disabled={!sesStudentId}>Kaydet</GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  );
};
