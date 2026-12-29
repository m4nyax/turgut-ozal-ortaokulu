import React, { useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, Clock, FileCheck2, HeartPulse, UserX } from 'lucide-react';
import { GlassBadge, GlassButton, GlassModal, inputClass } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { getTurkeyTodayIso } from '@/utils/format';

export interface AttendanceModalTarget {
  className: string;
  subject: string;
  day: string;
  period: number;
  kind: 'lesson' | 'dyk';
  sourceId?: string;
}

type MarkState = 'present' | 'absent' | 'late' | 'excused';

export const AttendanceModal: React.FC<{
  open: boolean;
  onClose: () => void;
  target: AttendanceModalTarget | null;
}> = ({ open, onClose, target }) => {
  const { state, saveAttendance, notify } = useApp();
  const [marks, setMarks] = useState<Record<string, MarkState>>({});
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const todayIso = getTurkeyTodayIso();

  const classStudents = useMemo(() => {
    if (!target) return [];
    const norm = target.className.trim().toLocaleLowerCase('tr-TR');
    return (state.students || [])
      .filter((s) => s.className.trim().toLocaleLowerCase('tr-TR') === norm)
      .sort((a, b) => a.studentNo.localeCompare(b.studentNo, 'tr-TR', { numeric: true }));
  }, [state.students, target]);

  const existingRecord = useMemo(() => {
    if (!target) return undefined;
    const norm = target.className.trim().toLocaleLowerCase('tr-TR');
    return (state.attendanceRecords || []).find((r) => {
      if (r.date !== todayIso || r.period !== target.period || r.kind !== target.kind) return false;
      if (r.className.trim().toLocaleLowerCase('tr-TR') !== norm) return false;
      if (target.sourceId || r.sourceId) return r.sourceId === target.sourceId;
      return true;
    });
  }, [state.attendanceRecords, target, todayIso]);

  useEffect(() => {
    if (!open || !target) return;
    const next: Record<string, MarkState> = {};
    if (existingRecord) {
      existingRecord.absentStudentIds.forEach((id) => {
        next[id] = 'absent';
      });
      existingRecord.lateStudentIds.forEach((id) => {
        next[id] = 'late';
      });
      existingRecord.excusedStudentIds.forEach((id) => {
        next[id] = 'excused';
      });
      setNote(existingRecord.note || '');
    } else {
      setNote('');
    }
    setMarks(next);
  }, [open, target, existingRecord]);

  if (!target) return null;

  const setStudentMark = (studentId: string, nextState: MarkState) => {
    setMarks((prev) => {
      const copy = { ...prev };
      if (nextState === 'present') {
        delete copy[studentId];
      } else {
        copy[studentId] = nextState;
      }
      return copy;
    });
  };

  const absentIds = classStudents.filter((s) => marks[s.id] === 'absent').map((s) => s.id);
  const lateIds = classStudents.filter((s) => marks[s.id] === 'late').map((s) => s.id);
  const excusedIds = classStudents.filter((s) => marks[s.id] === 'excused').map((s) => s.id);
  const presentCount = classStudents.length - absentIds.length - lateIds.length - excusedIds.length;

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveAttendance({
        date: todayIso,
        day: target.day,
        period: target.period,
        className: target.className,
        subject: target.subject,
        kind: target.kind,
        sourceId: target.sourceId,
        absentStudentIds: absentIds,
        lateStudentIds: lateIds,
        excusedStudentIds: excusedIds,
        note: note.trim() || undefined,
      });
      notify(
        `${target.className} Yoklaması Kaydedildi`,
        `${presentCount} var • ${absentIds.length} yok • ${lateIds.length} geç`,
        'normal',
        'success'
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <GlassModal
      open={open}
      onClose={onClose}
      title={`${target.className} — 10 Saniyede Hızlı Yoklama`}
      subtitle={`${target.subject} • ${target.day} ${target.period}. Ders (Herkes varsayılan "Var" seçilidir)`}
      maxWidth="max-w-xl"
    >
      <div className="space-y-4">
        {/* Live Counters */}
        <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
          <div className="p-2.5 rounded-2xl bg-emerald-500/12 border border-emerald-500/30">
            <p className="text-lg font-extrabold text-emerald-500">{presentCount}</p>
            <p className="text-[10px] font-semibold text-[var(--text-secondary)]">Var</p>
          </div>
          <div className="p-2.5 rounded-2xl bg-[#FF3B30]/12 border border-[#FF3B30]/30">
            <p className="text-lg font-extrabold text-[#FF3B30]">{absentIds.length}</p>
            <p className="text-[10px] font-semibold text-[var(--text-secondary)]">Yok</p>
          </div>
          <div className="p-2.5 rounded-2xl bg-amber-500/12 border border-amber-500/30">
            <p className="text-lg font-extrabold text-amber-500">{lateIds.length}</p>
            <p className="text-[10px] font-semibold text-[var(--text-secondary)]">Geç</p>
          </div>
          <div className="p-2.5 rounded-2xl bg-sky-500/12 border border-sky-500/30">
            <p className="text-lg font-extrabold text-sky-500">{excusedIds.length}</p>
            <p className="text-[10px] font-semibold text-[var(--text-secondary)]">İzinli</p>
          </div>
        </div>

        {classStudents.length === 0 ? (
          <div className="p-5 rounded-2xl glass-pill text-center space-y-2">
            <p className="text-xs font-bold text-[var(--text-primary)]">
              {target.className} şubesine henüz öğrenci listesi eklenmemiş.
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Müdür veya Müdür Yardımcısı “Öğrenci Listeleri” ekranından şube listesini yüklediğinde burada otomatik listelenir. Yine de ders yoklamasını “Tam Kadro” olarak kaydedebilirsiniz.
            </p>
          </div>
        ) : (
          <div className="max-h-[46dvh] overflow-y-auto space-y-1.5 pr-1">
            {classStudents.map((stu) => {
              const st: MarkState = marks[stu.id] || 'present';
              return (
                <div
                  key={stu.id}
                  className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 transition-colors ${
                    st === 'absent'
                      ? 'bg-[#FF3B30]/12 border-[#FF3B30]/40'
                      : st === 'late'
                      ? 'bg-amber-500/12 border-amber-500/40'
                      : st === 'excused'
                      ? 'bg-sky-500/12 border-sky-500/40'
                      : 'glass-pill'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                        <span className="font-mono text-[11px] text-[var(--text-secondary)] mr-1.5">
                          #{stu.studentNo}
                        </span>
                        {stu.fullName}
                      </p>
                      {stu.healthAlert?.condition && (
                        <span
                          title={`Acil Müdahale: ${stu.healthAlert.actionPlan}${stu.healthAlert.emergencyPhone ? ` • Tel: ${stu.healthAlert.emergencyPhone}` : ''}`}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-[#FF3B30] text-white text-[10px] font-extrabold shrink-0"
                        >
                          <HeartPulse className="w-3 h-3" />
                          {stu.healthAlert.condition}
                        </span>
                      )}
                    </div>
                    {stu.healthAlert?.actionPlan && (
                      <p className="text-[10px] text-[#FF3B30] font-semibold mt-0.5 line-clamp-1">
                        Acil: {stu.healthAlert.actionPlan}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setStudentMark(stu.id, 'present')}
                      className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-bold cursor-pointer transition-colors ${
                        st === 'present'
                          ? 'bg-emerald-500 text-white'
                          : 'glass-pill text-[var(--text-secondary)]'
                      }`}
                    >
                      <Check className="w-3 h-3 inline mr-0.5" />
                      Var
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentMark(stu.id, st === 'absent' ? 'present' : 'absent')}
                      className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-bold cursor-pointer transition-colors ${
                        st === 'absent'
                          ? 'bg-[#FF3B30] text-white'
                          : 'glass-pill text-[var(--text-secondary)]'
                      }`}
                    >
                      <UserX className="w-3 h-3 inline mr-0.5" />
                      Yok
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentMark(stu.id, st === 'late' ? 'present' : 'late')}
                      className={`min-h-[34px] px-2 rounded-xl text-[11px] font-bold cursor-pointer transition-colors ${
                        st === 'late'
                          ? 'bg-amber-500 text-black'
                          : 'glass-pill text-[var(--text-secondary)]'
                      }`}
                    >
                      <Clock className="w-3 h-3 inline mr-0.5" />
                      Geç
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentMark(stu.id, st === 'excused' ? 'present' : 'excused')}
                      className={`min-h-[34px] px-2 rounded-xl text-[11px] font-bold cursor-pointer transition-colors ${
                        st === 'excused'
                          ? 'bg-sky-500 text-white'
                          : 'glass-pill text-[var(--text-secondary)]'
                      }`}
                    >
                      <FileCheck2 className="w-3 h-3 inline mr-0.5" />
                      İzinli
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="İdareye yoklama notu (isteğe bağlı)..."
          className={inputClass}
        />

        <div className="flex items-center justify-between gap-2 pt-1">
          {existingRecord ? (
            <GlassBadge variant="success">Daha önce alındı • Güncellenebilir</GlassBadge>
          ) : (
            <span className="text-[11px] text-[var(--text-muted)]">
              Kaydedildiğinde idare ekranına anında düşer
            </span>
          )}
          <div className="flex items-center gap-2">
            <GlassButton variant="ghost" onClick={onClose}>
              Vazgeç
            </GlassButton>
            <GlassButton variant="primary" onClick={handleSave} disabled={saving}>
              <CheckCircle2 className="w-4 h-4" />
              {saving ? 'Kaydediliyor...' : 'Yoklamayı Kaydet'}
            </GlassButton>
          </div>
        </div>
      </div>
    </GlassModal>
  );
};
