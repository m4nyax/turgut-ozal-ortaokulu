import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  CheckSquare,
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
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { hasPermission } from '@/utils/rbac';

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
    confirmAction,
  } = useApp();

  const [decisionInputs, setDecisionInputs] = useState<Record<string, string>>({});
  const [actionInputs, setActionInputs] = useState<Record<string, string>>({});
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
  const [date, setDate] = useState('');
  const [time, setTime] = useState('15:15');
  const [location, setLocation] = useState('Konferans Salonu');
  const [agendaText, setAgendaText] = useState('');

  if (!currentUser) return null;
  const mgmt = hasPermission(currentUser, 'meetings_manage', state.rolePermissions);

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

  const handleCreateMeeting = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date.trim()) return;
    const agenda = agendaText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    createMeeting({
      title,
      group,
      date,
      time,
      location,
      agenda: agenda.length > 0 ? agenda : ['Genel değerlendirme ve gündem maddeleri'],
    });
    setTitle('');
    setDate('');
    setAgendaText('');
    setCreateOpen(false);
  };

  return (
    <div className="space-y-4">
      {mgmt && (
        <div className="flex justify-end">
          <GlassButton size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            Yeni Toplantı Oluştur
          </GlassButton>
        </div>
      )}

      {state.meetings.length === 0 && (
        <EmptyState
          icon={<Calendar className="w-5 h-5" />}
          title="Henüz toplantı oluşturulmadı"
          description="Zümre veya öğretmenler kurulu toplantısı oluşturarak QR kodlu katılım yoklaması alabilirsiniz."
        />
      )}

      {state.meetings.map((meeting) => {
        const doneCount = meeting.actionItems.filter((a) => a.completed).length;
        return (
          <GlassCard key={meeting.id} highlighted={meeting.status === 'Yaklaşan'}>
            <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <GlassBadge variant={meeting.status === 'Yaklaşan' ? 'lime' : 'success'}>
                  {meeting.status}
                </GlassBadge>
                <GlassBadge variant="outline">{meeting.group}</GlassBadge>
              </div>
              <div className="flex items-center gap-2.5 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                  {meeting.date} • {meeting.time}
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
                    className="p-1 rounded-lg hover:bg-[var(--semantic-danger-bg)] hover:text-[var(--semantic-danger)] cursor-pointer"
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
                  </>
                ) : (meeting.attendees || []).some((a) => a.userId === currentUser.id) ? (
                  <GlassBadge variant="success">
                    <CheckCircle2 className="w-3 h-3" /> Yoklamada Kayıtlısınız
                  </GlassBadge>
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
                      Aksiyon Kontrol Listesi
                    </p>
                    <GlassBadge variant="outline">
                      {doneCount}/{meeting.actionItems.length}
                    </GlassBadge>
                  </div>
                  {meeting.actionItems.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">
                      Bu toplantı için tanımlı aksiyon maddesi yok.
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
                      placeholder="Yeni aksiyon görevi ekle..."
                      className={inputClass}
                    />
                    <GlassButton
                      size="sm"
                      variant="secondary"
                      aria-label="Aksiyon Ekle"
                      onClick={() => handleAddAction(meeting.id)}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </GlassButton>
                  </div>
                )}
              </div>
            </div>
          </GlassCard>
        );
      })}

      {/* Create Meeting Modal */}
      <GlassModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Yeni Zümre / Kurul Toplantısı"
        subtitle="Katılımcı grubu ve gündem maddelerini belirleyin"
      >
        <form onSubmit={handleCreateMeeting} className="space-y-4">
          <div>
            <label className={labelClass}>Toplantı Başlığı</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Örn: Zümre Başkanları Kurulu"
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
              <label className={labelClass}>Yer</label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Tarih</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Saat</label>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <label className={labelClass}>Gündem Maddeleri (Her satıra bir madde)</label>
            <textarea
              rows={3}
              value={agendaText}
              onChange={(e) => setAgendaText(e.target.value)}
              placeholder={'1. Ortak yazılı değerlendirmesi\n2. Nöbet düzeni'}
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
