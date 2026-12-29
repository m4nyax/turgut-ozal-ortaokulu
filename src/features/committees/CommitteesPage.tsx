import React, { useMemo, useState } from 'react';
import {
  CalendarHeart,
  CheckCircle2,
  FolderKanban,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  PageHeader,
  SegmentedRail,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { TurkishDateInput } from '@/components/ui/TurkishDateTimeInputs';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { TournamentsTab, TripsAndSocialActivitiesTab } from '@/features/committees/CommitteesProTabs';
import { CommitteeKind, SpecialDayEvent } from '@/types';

const COMMITTEE_KINDS: CommitteeKind[] = [
  'Kurul',
  'Komisyon',
  'Kulüp',
  'Proje (TÜBİTAK / eTwinning)',
];

function daysUntil(dateIso: string): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return 999;
  const target = Date.UTC(y, m - 1, d);
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - todayUtc) / 86400000);
}

export const CommitteesPage: React.FC = () => {
  const { state, currentUser, runEcosystemAction, confirmAction } = useApp();
  const [tab, setTab] = useState<'committees' | 'special_days' | 'trips_social' | 'tournaments'>('committees');
  const [onlyMine, setOnlyMine] = useState(false);

  // Create committee modal
  const [comOpen, setComOpen] = useState(false);
  const [cKind, setCKind] = useState<CommitteeKind>('Proje (TÜBİTAK / eTwinning)');
  const [cName, setCName] = useState('');
  const [cLead, setCLead] = useState('');
  const [cMembers, setCMembers] = useState<string[]>([]);
  const [cDesc, setCDesc] = useState('');
  const [cSched, setCSched] = useState('');

  // Deliverable inline input
  const [delInputs, setDelInputs] = useState<Record<string, string>>({});

  // Create special day modal
  const [sdOpen, setSdOpen] = useState(false);
  const [sdTitle, setSdTitle] = useState('');
  const [sdDate, setSdDate] = useState('2027-04-23');
  const [sdCat, setSdCat] = useState<SpecialDayEvent['category']>('Okul Etkinliği / Fuar');
  const [sdTeachers, setSdTeachers] = useState<string[]>([]);
  const [sdClass, setSdClass] = useState('');
  const [sdNote, setSdNote] = useState('');

  const teachers = useMemo(
    () =>
      state.users.filter(
        (u) => u.active && (u.role === 'teacher' || u.role === 'admin' || u.role === 'principal')
      ),
    [state.users]
  );

  const visibleCommittees = useMemo(() => {
    if (!currentUser || !onlyMine) return state.committees;
    return state.committees.filter(
      (c) => c.leadTeacherId === currentUser.id || c.memberIds.includes(currentUser.id)
    );
  }, [state.committees, onlyMine, currentUser]);

  if (!currentUser) return null;

  const isAcademic =
    currentUser.role === 'principal' ||
    currentUser.role === 'admin' ||
    currentUser.role === 'teacher';
  const isManager = currentUser.role === 'principal' || currentUser.role === 'admin';
  const getUserName = (id?: string) => state.users.find((u) => u.id === id)?.name || '—';

  const toggleId = (id: string, list: string[], setter: (next: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<FolderKanban className="w-5 h-5" />}
        title="Kurul, Kulüp & Projeler"
        subtitle="TÜBİTAK 4006, eTwinning, okul kulüpleri, okul gezileri, e-Okul sosyal etkinlikler ve sınıflar arası turnuvalar."
        actions={
          <>
            {tab === 'committees' && (
              <>
                <GlassButton
                  size="sm"
                  variant={onlyMine ? 'primary' : 'secondary'}
                  onClick={() => setOnlyMine((v) => !v)}
                >
                  <Users className="w-3.5 h-3.5" />
                  {onlyMine ? 'Sadece Benim Görevlerim' : 'Tümü'}
                </GlassButton>
                {isAcademic && (
                  <GlassButton size="sm" variant="primary" onClick={() => setComOpen(true)}>
                    <Plus className="w-3.5 h-3.5" />
                    Kurul / Kulüp / Proje Ekle
                  </GlassButton>
                )}
              </>
            )}
            {tab === 'special_days' && isAcademic && (
              <GlassButton size="sm" variant="primary" onClick={() => setSdOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                Belirli Gün / Tören Ekle
              </GlassButton>
            )}
          </>
        }
      />

      <SegmentedRail
        value={tab}
        onChange={setTab}
        items={[
          { id: 'committees', label: 'Kurul, Kulüp & Proje', badge: state.committees.length },
          { id: 'special_days', label: 'Belirli Gün & Haftalar', badge: state.specialDays.length },
          ...(isAcademic
            ? [
                {
                  id: 'trips_social' as const,
                  label: 'Okul Gezileri & Sosyal Etkinlik',
                  badge: state.schoolTrips.length + state.socialActivities.length || undefined,
                },
                {
                  id: 'tournaments' as const,
                  label: 'Turnuva & Yarışmalar',
                  badge: state.tournaments.length || undefined,
                },
              ]
            : []),
        ]}
      />

      {/* TAB 1: COMMITTEES, CLUBS & PROJECTS */}
      {tab === 'committees' && (
        <div className="space-y-3">
          {visibleCommittees.length === 0 ? (
            <EmptyState
              illustration="sparkles"
              title="Kayıtlı kurul, kulüp veya proje yok"
              description="TÜBİTAK 4006 Bilim Fuarı, eTwinning, Spor Kulüpleri (Basketbol, Voleybol, Dart, Futbol) ve sene başı komisyonlarını buradan yönetebilirsiniz."
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {visibleCommittees.map((com) => (
                <GlassCard key={com.id} className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <GlassBadge variant="lime">{com.kind}</GlassBadge>
                      <h3 className="text-sm font-extrabold mt-1">{com.name}</h3>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        Koordinatör: <strong>{getUserName(com.leadTeacherId)}</strong>
                        {com.meetingSchedule ? ` • ${com.meetingSchedule}` : ''}
                      </p>
                    </div>
                    {isManager && (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirmAction({
                            title: 'Kaydı Sil',
                            message: `"${com.name}" silinsin mi?`,
                            confirmLabel: 'Sil',
                            danger: true,
                          });
                          if (ok) {
                            await runEcosystemAction(() => apiClient.deleteCommittee(com.id), {
                              title: 'Kayıt Silindi',
                            });
                          }
                        }}
                        className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {com.description && (
                    <p className="text-xs text-[var(--text-secondary)]">{com.description}</p>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {com.memberIds.map((mid) => (
                      <GlassBadge key={mid} variant="outline">
                        {getUserName(mid)}
                      </GlassBadge>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-[var(--border-glass)] space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Görevler & Teslimatlar ({com.deliverables.filter((d) => d.completed).length}/
                      {com.deliverables.length})
                    </p>
                    {com.deliverables.map((del) => (
                      <button
                        key={del.id}
                        type="button"
                        onClick={() =>
                          runEcosystemAction(() => apiClient.toggleCommitteeDeliverable(com.id, del.id))
                        }
                        className="w-full p-2 rounded-xl glass-pill flex items-center justify-between gap-2 text-xs text-left cursor-pointer hover:bg-[var(--surface-hover)]"
                      >
                        <span className={del.completed ? 'line-through text-[var(--text-muted)]' : 'font-semibold'}>
                          {del.title}
                        </span>
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${
                            del.completed ? 'text-[var(--semantic-success)]' : 'text-[var(--text-muted)]'
                          }`}
                        />
                      </button>
                    ))}

                    {isAcademic && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const val = (delInputs[com.id] || '').trim();
                          if (!val) return;
                          await runEcosystemAction(() => apiClient.addCommitteeDeliverable(com.id, val));
                          setDelInputs((prev) => ({ ...prev, [com.id]: '' }));
                        }}
                        className="flex gap-2"
                      >
                        <input
                          value={delInputs[com.id] || ''}
                          onChange={(e) => setDelInputs((prev) => ({ ...prev, [com.id]: e.target.value }))}
                          placeholder="Yeni görev / alt proje adımı ekle..."
                          className={`${inputClass} !py-1.5 !text-xs`}
                        />
                        <GlassButton type="submit" size="sm" variant="secondary">
                          Ekle
                        </GlassButton>
                      </form>
                    )}
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BELİRLİ GÜN VE HAFTALAR TAKVİMİ */}
      {tab === 'special_days' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {state.specialDays.map((sd) => {
            const rem = daysUntil(sd.date);
            const isSoon = rem >= 0 && rem <= 10 && !sd.completed;
            return (
              <GlassCard key={sd.id} highlighted={isSoon} className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <GlassBadge variant="outline">{sd.category}</GlassBadge>
                      {sd.completed ? (
                        <GlassBadge variant="success">Tamamlandı</GlassBadge>
                      ) : rem >= 0 ? (
                        <GlassBadge variant={isSoon ? 'warning' : 'info'}>
                          {rem === 0 ? 'BUGÜN' : `${rem} gün kaldı`}
                        </GlassBadge>
                      ) : (
                        <GlassBadge variant="default">Geçti</GlassBadge>
                      )}
                    </div>
                    <h4 className="text-sm font-extrabold mt-1.5 flex items-center gap-1.5">
                      <CalendarHeart className="w-4 h-4 text-[var(--accent-ink)] shrink-0" />
                      {sd.title}
                    </h4>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
                      Tarih: <strong>{sd.date}</strong>
                      {sd.responsibleClass ? ` • Sorumlu Şube: ${sd.responsibleClass}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {isAcademic && (
                      <button
                        type="button"
                        title={sd.completed ? 'Tekrar Aç' : 'Tamamlandı İşaretle'}
                        onClick={() =>
                          runEcosystemAction(() =>
                            apiClient.updateSpecialDay(sd.id, { completed: !sd.completed })
                          )
                        }
                        className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer"
                      >
                        <CheckCircle2
                          className={`w-4 h-4 ${
                            sd.completed ? 'text-[var(--semantic-success)]' : 'text-[var(--text-muted)]'
                          }`}
                        />
                      </button>
                    )}
                    {isManager && (
                      <button
                        type="button"
                        onClick={() =>
                          runEcosystemAction(() => apiClient.deleteSpecialDay(sd.id), {
                            title: 'Etkinlik Silindi',
                          })
                        }
                        className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer text-[var(--text-secondary)] hover:text-[var(--semantic-danger)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {sd.note && <p className="text-xs text-[var(--text-secondary)]">{sd.note}</p>}
                {sd.responsibleTeacherIds.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {sd.responsibleTeacherIds.map((tid) => (
                      <GlassBadge key={tid} variant="lime">
                        {getUserName(tid)}
                      </GlassBadge>
                    ))}
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}

      {tab === 'trips_social' && isAcademic && <TripsAndSocialActivitiesTab />}
      {tab === 'tournaments' && isAcademic && <TournamentsTab />}

      {/* CREATE COMMITTEE MODAL */}
      <GlassModal open={comOpen} onClose={() => setComOpen(false)} title="Yeni Kurul, Kulüp veya Proje">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!cName.trim()) return;
            await runEcosystemAction(
              () =>
                apiClient.createCommittee({
                  kind: cKind,
                  name: cName.trim(),
                  leadTeacherId: cLead || currentUser.id,
                  memberIds: cMembers.length ? cMembers : [currentUser.id],
                  description: cDesc.trim() || undefined,
                  meetingSchedule: cSched.trim() || undefined,
                }),
              { title: 'Kurul / Proje Oluşturuldu' }
            );
            setCName('');
            setCDesc('');
            setCSched('');
            setCMembers([]);
            setComOpen(false);
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Tür</label>
              <select value={cKind} onChange={(e) => setCKind(e.target.value as CommitteeKind)} className={inputClass}>
                {COMMITTEE_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Koordinatör / Başkan</label>
              <select value={cLead} onChange={(e) => setCLead(e.target.value)} className={inputClass}>
                <option value="">Ben ({currentUser.name})</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Adı</label>
            <input
              required
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              placeholder="Örn: TÜBİTAK 4006 Bilim Fuarı veya Yıldız Basketbol Takımı"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Çalışma / Toplantı Zamanı</label>
            <input
              value={cSched}
              onChange={(e) => setCSched(e.target.value)}
              placeholder="Örn: Çarşamba 15:30 • Çok Amaçlı Salon"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Üye Öğretmenler</label>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl glass-pill">
              {teachers.map((t) => {
                const active = cMembers.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleId(t.id, cMembers, setCMembers)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                        : 'glass-pill text-[var(--text-secondary)]'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {t.name}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className={labelClass}>Açıklama</label>
            <textarea rows={2} value={cDesc} onChange={(e) => setCDesc(e.target.value)} className={inputClass} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setComOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary">Kaydet</GlassButton>
          </div>
        </form>
      </GlassModal>

      {/* CREATE SPECIAL DAY MODAL */}
      <GlassModal open={sdOpen} onClose={() => setSdOpen(false)} title="Belirli Gün / Tören Ekle">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!sdTitle.trim()) return;
            await runEcosystemAction(
              () =>
                apiClient.createSpecialDay({
                  title: sdTitle.trim(),
                  date: sdDate,
                  category: sdCat,
                  responsibleTeacherIds: sdTeachers,
                  responsibleClass: sdClass.trim() || undefined,
                  note: sdNote.trim() || undefined,
                }),
              { title: 'Belirli Gün Eklendi' }
            );
            setSdTitle('');
            setSdNote('');
            setSdTeachers([]);
            setSdOpen(false);
          }}
          className="space-y-3"
        >
          <div>
            <label className={labelClass}>Etkinlik / Gün Adı</label>
            <input required value={sdTitle} onChange={(e) => setSdTitle(e.target.value)} className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Tarih</label>
              <TurkishDateInput value={sdDate} onChange={setSdDate} />
            </div>
            <div>
              <label className={labelClass}>Kategori</label>
              <select
                value={sdCat}
                onChange={(e) => setSdCat(e.target.value as SpecialDayEvent['category'])}
                className={inputClass}
              >
                <option value="Resmî Bayram">Resmî Bayram</option>
                <option value="Anma Günü">Anma Günü</option>
                <option value="Belirli Hafta">Belirli Hafta</option>
                <option value="Okul Etkinliği / Fuar">Okul Etkinliği / Fuar</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Sorumlu Şube (İsteğe Bağlı)</label>
            <input value={sdClass} onChange={(e) => setSdClass(e.target.value)} placeholder="Örn: 7-A & 7-B" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Sorumlu Öğretmenler</label>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 rounded-xl glass-pill">
              {teachers.map((t) => {
                const active = sdTeachers.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleId(t.id, sdTeachers, setSdTeachers)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                        : 'glass-pill text-[var(--text-secondary)]'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {t.name}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className={labelClass}>Not</label>
            <input value={sdNote} onChange={(e) => setSdNote(e.target.value)} className={inputClass} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setSdOpen(false)}>İptal</GlassButton>
            <GlassButton type="submit" variant="primary">Kaydet</GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  );
};
