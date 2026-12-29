import React, { useMemo, useState } from 'react';
import { Award, CalendarCheck2, CheckCircle2, Plus, Trash2 } from 'lucide-react';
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
import { AdminCalendarTask, StaffCertificateRecord } from '@/types';
import { getTurkeyTodayIso } from '@/utils/format';

const MONTHS_TR = [
  'Tümü',
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

function daysUntil(dateIso?: string): number | null {
  if (!dateIso) return null;
  const target = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - now.getTime()) / 86400000);
}

// ============================================================================
// #4: 12 AYLIK MEB İDARECİ MEVZUAT & RUTİN İŞ TAKVİMİ
// ============================================================================
export const AdminCalendarTab: React.FC = () => {
  const { state, runEcosystemAction } = useApp();
  const [monthFilter, setMonthFilter] = useState<number>(() => new Date().getMonth() + 1);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AdminCalendarTask['category']>('Mevzuat');
  const [dueDayHint, setDueDayHint] = useState('Ayın ilk haftası');
  const [assigneeId, setAssigneeId] = useState('');

  const managers = useMemo(
    () => state.users.filter((u) => u.active && (u.role === 'principal' || u.role === 'admin')),
    [state.users]
  );

  const visibleTasks = useMemo(() => {
    return state.adminCalendarTasks
      .filter((t) => monthFilter === 0 || t.month === monthFilter)
      .sort((a, b) => a.month - b.month || Number(a.completed) - Number(b.completed));
  }, [state.adminCalendarTasks, monthFilter]);

  const completedCount = visibleTasks.filter((t) => t.completed).length;

  return (
    <div className="space-y-4">
      <GlassCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold flex items-center gap-2">
              <CalendarCheck2 className="w-4 h-4 text-[var(--accent-ink)]" />
              12 Aylık MEB İdareci Mevzuat & Rutin İş Takvimi
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Eylül–Haziran arası KBS ek ders, TEFBİS, ŞÖK, Taşınır sayım ve karne işlerini müdür yardımcılarına atayıp takip edin.
            </p>
          </div>
          <GlassBadge variant={completedCount === visibleTasks.length && visibleTasks.length > 0 ? 'success' : 'lime'}>
            {completedCount} / {visibleTasks.length} Tamamlandı
          </GlassBadge>
        </div>

        {/* Month pills */}
        <div className="flex flex-wrap gap-1.5">
          {MONTHS_TR.map((mName, idx) => (
            <button
              key={mName}
              type="button"
              onClick={() => setMonthFilter(idx)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                monthFilter === idx
                  ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                  : 'glass-pill text-[var(--text-secondary)]'
              }`}
            >
              {mName}
            </button>
          ))}
        </div>

        {/* Add Task Form */}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim()) return;
            await runEcosystemAction(
              () =>
                apiClient.createAdminCalendarTask({
                  month: monthFilter === 0 ? new Date().getMonth() + 1 : monthFilter,
                  title: title.trim(),
                  category,
                  dueDayHint: dueDayHint.trim() || 'Ay içinde',
                  assigneeId: assigneeId || undefined,
                }),
              { title: 'İdare Takvimine Görev Eklendi' }
            );
            setTitle('');
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end pt-1"
        >
          <div className="md:col-span-4">
            <label className={labelClass}>Yeni Görev / Mevzuat İşlemi</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn. 1. Dönem TEFBİS gelir-gider kapanışı"
              className={inputClass}
            />
          </div>
          <div className="md:col-span-3">
            <label className={labelClass}>Kategori</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as AdminCalendarTask['category'])}
              className={inputClass}
            >
              <option value="Mevzuat">Mevzuat</option>
              <option value="Sınav & e-Okul">Sınav & e-Okul</option>
              <option value="İSG & Denetim">İSG & Denetim</option>
              <option value="Personel & KBS">Personel & KBS</option>
              <option value="Sosyal & Kurul">Sosyal & Kurul</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Zaman Notu</label>
            <input
              type="text"
              value={dueDayHint}
              onChange={(e) => setDueDayHint(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="md:col-span-3 flex gap-2">
            <select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className={inputClass}
            >
              <option value="">Sorumlu Seç...</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <GlassButton type="submit" variant="primary">
              <Plus className="w-4 h-4" />
            </GlassButton>
          </div>
        </form>
      </GlassCard>

      <div className="space-y-2">
        {visibleTasks.map((t) => (
          <GlassCard
            key={t.id}
            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
              t.completed ? 'opacity-70' : ''
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() =>
                  runEcosystemAction(() =>
                    apiClient.updateAdminCalendarTask(t.id, { completed: !t.completed })
                  )
                }
                className={`mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  t.completed
                    ? 'bg-emerald-500 text-white'
                    : 'glass-pill text-[var(--text-muted)]'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <GlassBadge variant="lime">{MONTHS_TR[t.month]}</GlassBadge>
                  <GlassBadge variant="info">{t.category}</GlassBadge>
                  <span className="text-[11px] text-[var(--text-secondary)]">{t.dueDayHint}</span>
                </div>
                <p
                  className={`text-sm font-bold mt-1 ${
                    t.completed ? 'line-through text-[var(--text-secondary)]' : ''
                  }`}
                >
                  {t.title}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <select
                value={t.assigneeId || ''}
                onChange={(e) =>
                  runEcosystemAction(
                    () => apiClient.updateAdminCalendarTask(t.id, { assigneeId: e.target.value }),
                    { title: 'Sorumlu Atandı' }
                  )
                }
                className="px-2.5 py-1.5 rounded-xl glass-pill text-xs font-semibold"
              >
                <option value="">Sorumlu Atanmadı</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <GlassButton
                size="sm"
                variant="ghost"
                onClick={() =>
                  runEcosystemAction(() => apiClient.deleteAdminCalendarTask(t.id), {
                    title: 'Görev Silindi',
                  })
                }
              >
                <Trash2 className="w-3.5 h-3.5" />
              </GlassButton>
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// #20: PERSONEL SERTİFİKA, İLK YARDIM & ÖBA SEMİNER TAKİBİ
// ============================================================================
export const StaffCertificatesTab: React.FC = () => {
  const { state, currentUser, runEcosystemAction } = useApp();
  const [userId, setUserId] = useState(currentUser?.id || '');
  const [category, setCategory] = useState<StaffCertificateRecord['category']>('İlk Yardım');
  const [title, setTitle] = useState('');
  const [issuedDate, setIssuedDate] = useState(() => getTurkeyTodayIso());
  const [expiresDate, setExpiresDate] = useState('');
  const [note, setNote] = useState('');

  const isManager = currentUser?.role === 'principal' || currentUser?.role === 'admin';

  return (
    <div className="space-y-4">
      <GlassCard className="space-y-3.5">
        <div>
          <h3 className="text-sm font-extrabold flex items-center gap-2">
            <Award className="w-4 h-4 text-[var(--accent-ink)]" />
            Personel Sertifika, İlk Yardım, İSG & ÖBA Seminer Takibi
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Okuldaki sertifikalı ilk yardımcı ve İSG eğitimli personeli takip edin; geçerlilik süresi 30 günün altına düşen belgeler otomatik uyarır.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim()) return;
            await runEcosystemAction(
              () =>
                apiClient.createStaffCertificate({
                  userId: isManager ? userId : undefined,
                  category,
                  title: title.trim(),
                  issuedDate,
                  expiresDate: expiresDate || undefined,
                  note: note.trim() || undefined,
                }),
              { title: 'Personel Sertifikası Kaydedildi' }
            );
            setTitle('');
            setNote('');
          }}
          className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
        >
          {isManager && (
            <div className="md:col-span-3">
              <label className={labelClass}>Personel</label>
              <select value={userId} onChange={(e) => setUserId(e.target.value)} className={inputClass}>
                {state.users
                  .filter((u) => u.active)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
              </select>
            </div>
          )}
          <div className="md:col-span-2">
            <label className={labelClass}>Belge Türü</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as StaffCertificateRecord['category'])}
              className={inputClass}
            >
              <option value="İlk Yardım">İlk Yardım</option>
              <option value="İSG Eğitimi">İSG Eğitimi</option>
              <option value="ÖBA Seminer">ÖBA Seminer</option>
              <option value="Robotik / Zeka Oyunları">Robotik / Zeka</option>
              <option value="Diğer">Diğer</option>
            </select>
          </div>
          <div className={isManager ? 'md:col-span-3' : 'md:col-span-5'}>
            <label className={labelClass}>Sertifika / Eğitim Adı</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn. Temel İlk Yardım Sertifikası"
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Alınma Tarihi</label>
            <input
              type="date"
              value={issuedDate}
              onChange={(e) => setIssuedDate(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2 flex gap-2">
            <div className="flex-1">
              <label className={labelClass}>Geçerlilik (Ops.)</label>
              <input
                type="date"
                value={expiresDate}
                onChange={(e) => setExpiresDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <GlassButton type="submit" variant="primary" className="self-end">
              <Plus className="w-4 h-4" />
            </GlassButton>
          </div>
        </form>
      </GlassCard>

      {state.staffCertificates.length === 0 ? (
        <EmptyState
          icon={<Award className="w-7 h-7" />}
          title="Henüz sertifika kaydı yok"
          description="İlk yardım, İSG ve ÖBA seminer sertifikalarını yukarıdan kaydedin."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {state.staffCertificates.map((c) => {
            const left = daysUntil(c.expiresDate);
            return (
              <GlassCard key={c.id} className="flex items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <GlassBadge variant="lime">{c.category}</GlassBadge>
                    {left !== null && (
                      <GlassBadge variant={left < 0 ? 'danger' : left <= 30 ? 'warning' : 'success'}>
                        {left < 0
                          ? 'Süresi Doldu!'
                          : left <= 30
                          ? `${left} gün kaldı`
                          : `Bitiş: ${c.expiresDate?.split('-').reverse().join('.')}`}
                      </GlassBadge>
                    )}
                  </div>
                  <h4 className="text-sm font-extrabold truncate">{c.title}</h4>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {c.userName} • Alınma: {c.issuedDate.split('-').reverse().join('.')}
                  </p>
                </div>
                {(isManager || c.userId === currentUser?.id) && (
                  <GlassButton
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      runEcosystemAction(() => apiClient.deleteStaffCertificate(c.id), {
                        title: 'Sertifika Silindi',
                      })
                    }
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </GlassButton>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
