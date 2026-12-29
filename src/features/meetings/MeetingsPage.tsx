import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  CheckSquare,
  GraduationCap,
  MapPin,
  Plus,
  QrCode,
  Square,
  Trash2,
  Users,
} from 'lucide-react';
import { QrActionModal } from '@/components/qr/QrActionModal';
import {
  EmptyState,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  PageHeader,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { TurkishDateInput, TurkishTime24Input } from '@/components/ui/TurkishDateTimeInputs';
import { useApp } from '@/context/AppContext';
import { formatDateTr, formatTime24Tr } from '@/utils/format';
import { hasPermission } from '@/utils/rbac';

const DEFAULT_MIDDLE_SCHOOL_CLASSES = [
  '5-A', '5-B', '5-C', '5-D',
  '6-A', '6-B', '6-C', '6-D',
  '7-A', '7-B', '7-C', '7-D',
  '8-A', '8-B', '8-C', '8-D',
];

export const MeetingsPage: React.FC = () => {
  const {
    state,
    currentUser,
    createMeeting,
    updateMeetingStatus,
    deleteMeeting,
    toggleMeetingAction,
    addMeetingAction,
    addMeetingDecision,
    addMeetingStudentNote,
    deleteMeetingStudentNote,
    confirmAction,
  } = useApp();

  const [decisionInputs, setDecisionInputs] = useState<Record<string, string>>({});
  const [actionInputs, setActionInputs] = useState<Record<string, string>>({});
  const [selectedStudentByMeeting, setSelectedStudentByMeeting] = useState<Record<string, string>>({});
  const [studentNoteByMeeting, setStudentNoteByMeeting] = useState<Record<string, string>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [qrMeeting, setQrMeeting] = useState<{
    open: boolean;
    id?: string;
    label: string;
    mode?: 'generate' | 'verify';
  }>({
    open: false,
    label: '',
  });

  const [title, setTitle] = useState('');
  const [group, setGroup] = useState('Tüm Öğretmenler & İdare');
  const [targetClassName, setTargetClassName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('15:15');
  const [location, setLocation] = useState('Konferans Salonu');
  const [agendaText, setAgendaText] = useState('');
  const [creating, setCreating] = useState(false);

  const normalizeClassKey = (raw: string) =>
    (raw || '').trim().replace('/', '-').toLocaleLowerCase('tr-TR');

  const allClasses = useMemo(() => {
    const normalizeClass = (raw: string) => raw.trim().replace('/', '-').toLocaleUpperCase('tr-TR');
    const set = new Set<string>(DEFAULT_MIDDLE_SCHOOL_CLASSES);
    (state.students || []).forEach((s) => s.className && set.add(normalizeClass(s.className)));
    (state.examPanel.classes || []).forEach((c) => c.name && set.add(normalizeClass(c.name)));
    (state.lessons || []).forEach((l) => l.className && set.add(normalizeClass(l.className)));
    (state.scheduleStudio?.classes || []).forEach((c) => c.name && set.add(normalizeClass(c.name)));
    return Array.from(set)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'tr-TR', { numeric: true }));
  }, [state.students, state.examPanel.classes, state.lessons, state.scheduleStudio?.classes]);

  if (!currentUser) return null;
  const mgmt = hasPermission(currentUser, 'meetings_manage', state.rolePermissions);
  const isAcademic =
    currentUser.role === 'principal' ||
    currentUser.role === 'admin' ||
    currentUser.role === 'teacher';

  const handleAddDecision = (meetingId: string) => {
    const val = decisionInputs[meetingId]?.trim();
    if (!val) return;
    addMeetingDecision(meetingId, val);
    setDecisionInputs((prev) => ({ ...prev, [meetingId]: '' }));
  };

  const handleAddAction = (meetingId: string) => {
    const val = actionInputs[meetingId]?.trim();
    if (!val) return;
    addMeetingAction(meetingId, val, currentUser.name);
    setActionInputs((prev) => ({ ...prev, [meetingId]: '' }));
  };

  const handleAddStudentNote = async (meetingId: string) => {
    const stuId = selectedStudentByMeeting[meetingId];
    const note = studentNoteByMeeting[meetingId]?.trim();
    if (!stuId || !note) return;
    await addMeetingStudentNote(meetingId, stuId, note);
    setStudentNoteByMeeting((prev) => ({ ...prev, [meetingId]: '' }));
  };

  const handleCreateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date.trim() || creating) return;
    const agenda = agendaText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    setCreating(true);
    try {
      await createMeeting({
        title,
        group,
        targetClassName: targetClassName || undefined,
        date,
        time,
        location,
        agenda: agenda.length > 0 ? agenda : ['Genel değerlendirme ve gündem maddeleri'],
      });
      setTitle('');
      setTargetClassName('');
      setDate('');
      setAgendaText('');
      setCreateOpen(false);
    } catch {
      // toast handled by AppContext
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Calendar className="w-5 h-5" />}
        title="Zümre, ŞÖK & Kurul Toplantıları"
        subtitle="Gündem, karar takibi, QR kodlu katılım yoklaması ve ŞÖK öğrenci değerlendirme notları."
        badge={
          <GlassBadge variant="outline">
            {state.meetings.length} Toplantı
          </GlassBadge>
        }
        actions={
          mgmt ? (
            <GlassButton size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" />
              Yeni Toplantı / ŞÖK Oluştur
            </GlassButton>
          ) : undefined
        }
      />

      {state.meetings.length === 0 && (
        <EmptyState
          illustration="calendar"
          title="Henüz toplantı oluşturulmadı"
          description="Zümre, ŞÖK veya öğretmenler kurulu toplantısı oluşturarak QR kodlu katılım yoklaması ve öğrenci değerlendirme notları alabilirsiniz."
          action={
            mgmt ? (
              <GlassButton size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus className="w-4 h-4" />
                İlk Toplantıyı Oluştur
              </GlassButton>
            ) : undefined
          }
        />
      )}

      {state.meetings.map((meeting) => {
        const doneCount = meeting.actionItems.filter((a) => a.completed).length;
        const classStudents = meeting.targetClassName
          ? (state.students || []).filter(
              (s) => normalizeClassKey(s.className) === normalizeClassKey(meeting.targetClassName!)
            )
          : state.students || [];

        return (
          <GlassCard key={meeting.id} highlighted={meeting.status === 'Yaklaşan'}>
            <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <GlassBadge variant={meeting.status === 'Yaklaşan' ? 'lime' : 'success'}>
                  {meeting.status}
                </GlassBadge>
                <GlassBadge variant="outline">{meeting.group}</GlassBadge>
                {meeting.targetClassName && (
                  <GlassBadge variant="info">
                    <GraduationCap className="w-3 h-3" /> ŞÖK Şubesi: {meeting.targetClassName}
                  </GlassBadge>
                )}
              </div>
              <div className="flex items-center gap-2.5 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                  {formatDateTr(meeting.date)} • {formatTime24Tr(meeting.time)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {meeting.location}
                </span>
                {mgmt && (
                  <button
                    type="button"
                    aria-label="Toplantıyı Sil"
                    onClick={async () => {
                      const ok = await confirmAction({
                        title: 'Toplantıyı Sil',
                        message: `"${meeting.title}" kaydını silmek istiyor musunuz?`,
                        confirmLabel: 'Sil',
                        danger: true,
                      });
                      if (ok) deleteMeeting(meeting.id);
                    }}
                    className="p-1.5 rounded-xl hover:bg-[var(--semantic-danger-bg)] hover:text-[var(--semantic-danger)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <h3 className="text-base font-bold text-[var(--text-primary)]">{meeting.title}</h3>
            <div className="flex flex-wrap items-center justify-between gap-2 mt-1.5">
              <p className="text-xs text-[var(--text-secondary)]">
                Düzenleyen: {meeting.organizerName} • Katılımcı: {(meeting.attendees || []).length}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {mgmt ? (
                  <>
                    <GlassButton
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        updateMeetingStatus(
                          meeting.id,
                          meeting.status === 'Yaklaşan' ? 'Tamamlandı' : 'Yaklaşan'
                        )
                      }
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {meeting.status === 'Yaklaşan' ? 'Tamamlandı Yap' : 'Yaklaşan Yap'}
                    </GlassButton>
                    {meeting.status !== 'Tamamlandı' && (
                      <GlassButton
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          setQrMeeting({
                            open: true,
                            mode: 'generate',
                            id: meeting.id,
                            label: `Toplantı Yoklaması: ${meeting.title}`,
                          })
                        }
                      >
                        <QrCode className="w-3.5 h-3.5" /> QR Yoklama Ekranı
                      </GlassButton>
                    )}
                  </>
                ) : (meeting.attendees || []).some((a) => a.userId === currentUser.id) ? (
                  <GlassBadge variant="success">
                    <CheckCircle2 className="w-3 h-3" /> Yoklamada Kayıtlısınız
                  </GlassBadge>
                ) : meeting.status === 'Tamamlandı' ? (
                  <GlassBadge variant="default">Toplantı Tamamlandı</GlassBadge>
                ) : (
                  <GlassButton
                    size="sm"
                    variant="primary"
                    onClick={() =>
                      setQrMeeting({
                        open: true,
                        mode: 'verify',
                        id: meeting.id,
                        label: `Yoklama: ${meeting.title}`,
                      })
                    }
                  >
                    <QrCode className="w-3.5 h-3.5" /> QR ile Yoklamaya Katıl
                  </GlassButton>
                )}
              </div>
            </div>

            {(meeting.attendees || []).length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {(meeting.attendees || []).map((att, idx) => (
                  <GlassBadge key={idx} variant={att.viaQr ? 'success' : 'default'}>
                    <Users className="w-3 h-3" /> {att.name} {att.viaQr ? '(QR)' : ''}
                  </GlassBadge>
                ))}
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl glass-pill">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-2">
                    Gündem Maddeleri
                  </p>
                  <ul className="space-y-1.5 text-xs text-[var(--text-secondary)] list-disc list-inside">
                    {meeting.agenda.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-2xl glass-pill">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] mb-2">
                    Alınan Kararlar ({meeting.decisions.length})
                  </p>
                  {meeting.decisions.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">Henüz karar notu girilmedi.</p>
                  ) : (
                    <ul className="space-y-1.5 text-xs text-[var(--text-secondary)] list-disc list-inside">
                      {meeting.decisions.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  )}

                  {mgmt && (
                    <div className="mt-3 flex gap-2">
                      <input
                        type="text"
                        value={decisionInputs[meeting.id] || ''}
                        onChange={(e) =>
                          setDecisionInputs((prev) => ({
                            ...prev,
                            [meeting.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddDecision(meeting.id);
                          }
                        }}
                        placeholder="Yeni karar notu ekle..."
                        className={inputClass}
                      />
                      <GlassButton
                        size="sm"
                        variant="primary"
                        aria-label="Karar Notu Ekle"
                        onClick={() => handleAddDecision(meeting.id)}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </GlassButton>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl glass-pill flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                      Yapılacaklar Listesi
                    </p>
                    <GlassBadge variant="outline">
                      {doneCount}/{meeting.actionItems.length}
                    </GlassBadge>
                  </div>
                  {meeting.actionItems.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">
                      Bu toplantı için tanımlı görev maddesi yok.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {meeting.actionItems.map((ai) => (
                        <button
                          key={ai.id}
                          type="button"
                          onClick={() => toggleMeetingAction(meeting.id, ai.id)}
                          className="w-full flex items-start gap-2.5 p-2.5 rounded-xl hover:bg-[var(--surface-hover)] text-left cursor-pointer transition-colors"
                        >
                          {ai.completed ? (
                            <CheckSquare className="w-4 h-4 text-[var(--semantic-success)] shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <p
                              className={`text-xs font-medium ${
                                ai.completed
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {ai.text}
                            </p>
                            <p className="text-[11px] text-[var(--text-secondary)]">
                              Sorumlu: {ai.ownerName}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {mgmt && (
                  <div className="flex gap-2 pt-2 border-t border-[var(--border-glass)]">
                    <input
                      type="text"
                      value={actionInputs[meeting.id] || ''}
                      onChange={(e) =>
                        setActionInputs((prev) => ({
                          ...prev,
                          [meeting.id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddAction(meeting.id);
                        }
                      }}
                      placeholder="Yeni görev maddesi ekle..."
                      className={inputClass}
                    />
                    <GlassButton
                      size="sm"
                      variant="secondary"
                      aria-label="Görev Ekle"
                      onClick={() => handleAddAction(meeting.id)}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </GlassButton>
                  </div>
                )}
              </div>
            </div>

            {/* ŞÖK STUDENT OBSERVATION & PEDAGOGICAL DECISION NOTES (KVKK ACADEMIC STAFF ONLY) */}
            {isAcademic && (meeting.targetClassName || (meeting.studentNotes && meeting.studentNotes.length > 0)) && (
              <div className="mt-4 p-3.5 rounded-2xl glass-pill space-y-3 border border-[var(--accent-border)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 text-[var(--text-primary)]">
                    <GraduationCap className="w-4 h-4 text-[var(--accent-ink)]" />
                    ŞÖK Öğrenci Değerlendirme ve Gözlem Notları
                    {meeting.targetClassName ? ` (${meeting.targetClassName})` : ''}
                  </p>
                  <GlassBadge variant="lime">
                    {(meeting.studentNotes || []).length} Öğrenci Notu
                  </GlassBadge>
                </div>

                {(meeting.studentNotes || []).length > 0 && (
                  <div className="space-y-1.5">
                    {(meeting.studentNotes || []).map((sn) => (
                      <div
                        key={sn.id}
                        className="p-2.5 rounded-xl bg-[var(--surface-subtle)] flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[var(--text-primary)]">
                            #{sn.studentNo} {sn.studentName}{' '}
                            <span className="font-normal text-[var(--text-secondary)]">
                              ({sn.className}) — {sn.authorName}
                            </span>
                          </p>
                          <p className="text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                            {sn.note}
                          </p>
                        </div>
                        {mgmt && (
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await confirmAction({
                                title: 'Öğrenci Notunu Sil',
                                message: `${sn.studentName} adlı öğrenciye ait ŞÖK notunu silmek istediğinize emin misiniz?`,
                                confirmLabel: 'Sil',
                                danger: true,
                              });
                              if (ok) await deleteMeetingStudentNote(meeting.id, sn.id);
                            }}
                            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--semantic-danger)] cursor-pointer shrink-0"
                            aria-label="Öğrenci Notunu Sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {classStudents.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <select
                      value={selectedStudentByMeeting[meeting.id] || ''}
                      onChange={(e) =>
                        setSelectedStudentByMeeting((prev) => ({
                          ...prev,
                          [meeting.id]: e.target.value,
                        }))
                      }
                      className={`${inputClass} sm:col-span-4 text-xs`}
                    >
                      <option value="">Öğrenci seçin...</option>
                      {classStudents.map((s) => (
                        <option key={s.id} value={s.id}>
                          #{s.studentNo} — {s.fullName} ({s.className})
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={studentNoteByMeeting[meeting.id] || ''}
                      onChange={(e) =>
                        setStudentNoteByMeeting((prev) => ({
                          ...prev,
                          [meeting.id]: e.target.value,
                        }))
                      }
                      placeholder="Öğrenci akademik/davranış gözlem veya kurul kararı yazın..."
                      className={`${inputClass} sm:col-span-6 text-xs`}
                    />
                    <GlassButton
                      size="sm"
                      variant="primary"
                      className="sm:col-span-2"
                      disabled={
                        !selectedStudentByMeeting[meeting.id] ||
                        !studentNoteByMeeting[meeting.id]?.trim()
                      }
                      onClick={() => handleAddStudentNote(meeting.id)}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Ekle
                    </GlassButton>
                  </div>
                ) : (
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Öğrenci bazlı ŞÖK notu eklemek için önce “Öğrenci Listeleri” ekranından bu şubenin öğrenci listesini yükleyin.
                  </p>
                )}
              </div>
            )}
          </GlassCard>
        );
      })}

      {/* Create Meeting Modal */}
      <GlassModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Yeni Zümre / ŞÖK / Kurul Toplantısı"
        subtitle="ŞÖK toplantılarında şube seçerek öğrenci listesini doğrudan toplantıya bağlayabilirsiniz"
      >
        <form onSubmit={handleCreateMeeting} className="space-y-4">
          <div>
            <label className={labelClass}>Toplantı Başlığı</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn: 8-A Şube Öğretmenler Kurulu (ŞÖK)"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Katılımcı Grubu</label>
              <input
                type="text"
                required
                value={group}
                onChange={(e) => setGroup(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>ŞÖK Şubesi (İsteğe Bağlı)</label>
              <select
                value={targetClassName}
                onChange={(e) => setTargetClassName(e.target.value)}
                className={inputClass}
              >
                <option value="">Genel Kurul / Şube Yok</option>
                {allClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls} Şubesi (Öğrenci Listesi Bağlı)
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Yer</label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Tarih (GG.AA.YYYY)</label>
              <TurkishDateInput
                required
                value={date}
                onChange={setDate}
                ariaLabel="Toplantı Tarihi"
              />
            </div>
            <div>
              <label className={labelClass}>Saat (24 Saat)</label>
              <TurkishTime24Input
                value={time}
                onChange={setTime}
                ariaLabel="Toplantı Saati"
              />
            </div>
          </div>
          <div>
            <label className={labelClass}>Gündem Maddeleri (Her satıra bir madde)</label>
            <textarea
              rows={3}
              value={agendaText}
              onChange={(e) => setAgendaText(e.target.value)}
              placeholder={'1. Akademik başarı değerlendirmesi\n2. Öğrenci bireysel destek kararları'}
              className={inputClass}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              İptal
            </GlassButton>
            <GlassButton type="submit" variant="primary">
              Toplantıyı Oluştur
            </GlassButton>
          </div>
        </form>
      </GlassModal>

      <QrActionModal
        open={qrMeeting.open}
        onClose={() => setQrMeeting({ open: false, label: '' })}
        initialMode={qrMeeting.mode || 'generate'}
        kind="meeting_attendance"
        targetId={qrMeeting.id}
        defaultLabel={qrMeeting.label}
      />
    </div>
  );
};
