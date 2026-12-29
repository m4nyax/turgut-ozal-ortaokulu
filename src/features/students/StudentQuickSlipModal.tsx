import React, { useMemo, useState } from 'react';
import { Clock, DoorOpen, HeartPulse, MessageCircleHeart, Search } from 'lucide-react';
import {
  GlassBadge,
  GlassButton,
  GlassModal,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { StudentOperationalLogType, StudentRecord } from '@/types';

const SLIP_TYPES: {
  id: StudentOperationalLogType;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'late_slip',
    label: 'Geç Kağıdı',
    desc: 'Derse geç kalan öğrenci giriş fişi',
    icon: Clock,
  },
  {
    id: 'infirmary',
    label: 'Revir / Sağlık Sevk',
    desc: 'Rahatsızlanan öğrenci gözlem kaydı',
    icon: HeartPulse,
  },
  {
    id: 'early_leave',
    label: 'Veli İzniyle Çıkış',
    desc: 'Veli onayıyla okuldan erken ayrılış',
    icon: DoorOpen,
  },
  {
    id: 'guidance_referral',
    label: 'Rehberlik Yönlendirme',
    desc: 'Rehberlik servisi görüşme kaydı',
    icon: MessageCircleHeart,
  },
];

export const StudentQuickSlipModal: React.FC<{
  open: boolean;
  onClose: () => void;
  preselectedStudent?: StudentRecord | null;
}> = ({ open, onClose, preselectedStudent = null }) => {
  const { state, createStudentLog, notify } = useApp();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [slipType, setSlipType] = useState<StudentOperationalLogType>('late_slip');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedId(preselectedStudent?.id || '');
      setSlipType('late_slip');
      setNote('');
    }
  }, [open, preselectedStudent]);

  const activeStudent = useMemo(() => {
    if (preselectedStudent) return preselectedStudent;
    return (state.students || []).find((s) => s.id === selectedId) || null;
  }, [preselectedStudent, state.students, selectedId]);

  const matches = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    const list = state.students || [];
    if (!q) return list.slice(0, 12);
    return list
      .filter(
        (s) =>
          s.fullName.toLocaleLowerCase('tr-TR').includes(q) ||
          s.studentNo.toLocaleLowerCase('tr-TR').includes(q) ||
          s.className.toLocaleLowerCase('tr-TR').includes(q)
      )
      .slice(0, 15);
  }, [state.students, query]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent) return;
    setSaving(true);
    try {
      await createStudentLog({
        studentId: activeStudent.id,
        type: slipType,
        note: note.trim() || undefined,
      });
      const label = SLIP_TYPES.find((t) => t.id === slipType)?.label || 'Öğrenci Fişi';
      notify(
        `${label} Oluşturuldu`,
        `${activeStudent.fullName} (${activeStudent.className})`,
        'normal',
        'success'
      );
      setNote('');
      setSelectedId('');
      setQuery('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <GlassModal
      open={open}
      onClose={onClose}
      title="Hızlı Öğrenci İşlem Fişi (Nöbet & İdare)"
      subtitle="Geç kağıdı, revir sevki veya veli izniyle çıkış kaydını anında işleyin"
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!preselectedStudent && (
          <div className="space-y-2">
            <label className={labelClass}>Öğrenci Seçin (Ad, Okul No veya Şube)</label>
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Örn: 142 veya 8-A..."
                className={`${inputClass} pl-10`}
              />
            </div>

            {matches.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)] px-1">
                Öğrenci bulunamadı. Önce “Öğrenci Listeleri” ekranından sınıf listesi ekleyin.
              </p>
            ) : (
              <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                {matches.map((s) => {
                  const chosen = activeStudent?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedId(s.id)}
                      className={`w-full px-3 py-2 rounded-2xl border text-left flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                        chosen
                          ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/15 font-bold'
                          : 'glass-pill hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <span className="truncate">
                        #{s.studentNo} — {s.fullName}
                      </span>
                      <GlassBadge variant={chosen ? 'inverted' : 'outline'}>
                        {s.className}
                      </GlassBadge>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeStudent && (
          <div className="p-3 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-[var(--text-primary)]">
                {activeStudent.fullName}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Okul No: {activeStudent.studentNo} • Şube: {activeStudent.className}
              </p>
            </div>
            <GlassBadge variant="lime">{activeStudent.className}</GlassBadge>
          </div>
        )}

        <div>
          <label className={labelClass}>İşlem Türü</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {SLIP_TYPES.map((t) => {
              const Icon = t.icon;
              const active = slipType === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSlipType(t.id)}
                  className={`p-3 rounded-2xl border text-left flex items-start gap-2.5 cursor-pointer transition-all active:scale-[0.98] ${
                    active
                      ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/15 font-bold'
                      : 'glass-pill hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold">{t.label}</p>
                    <p
                      className={`text-[10px] mt-0.5 ${
                        active ? 'opacity-80' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {t.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className={labelClass}>Kısa Açıklama (İsteğe Bağlı)</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Örn: 1. derse 10 dk geç kaldı / Velisi Ayşe Hanım teslim aldı..."
            className={inputClass}
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <GlassButton type="button" variant="ghost" onClick={onClose}>
            Vazgeç
          </GlassButton>
          <GlassButton
            type="submit"
            variant="primary"
            disabled={!activeStudent || saving}
          >
            {saving ? 'Kaydediliyor...' : 'İşlem Fişini Kaydet'}
          </GlassButton>
        </div>
      </form>
    </GlassModal>
  );
};
