import React, { useState } from 'react';
import { Calendar, CheckSquare, MapPin, Plus, Square } from 'lucide-react';
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { isManagement } from '@/utils/rbac';

export const MeetingsPage: React.FC = () => {
  const { state, currentUser, createMeeting, toggleMeetingAction, addMeetingDecision } = useApp();
  const [decisionInputs, setDecisionInputs] = useState<Record<string, string>>({});
  const [createOpen, setCreateOpen] = useState(false);

  // Create form state
  const [title, setTitle] = useState('');
  const [group, setGroup] = useState('Tüm Öğretmenler & İdare');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('15:15');
  const [location, setLocation] = useState('Konferans Salonu');
  const [agendaText, setAgendaText] = useState('');

  if (!currentUser) return null;
  const mgmt = isManagement(currentUser.role);

  const handleAddDecision = (meetingId: string) => {
    const val = decisionInputs[meetingId]?.trim();
    if (!val) return;
    addMeetingDecision(meetingId, val);
    setDecisionInputs((prev) => ({ ...prev, [meetingId]: '' }));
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
          <GlassButton variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            Yeni Toplantı Oluştur
          </GlassButton>
        </div>
      )}

      {state.meetings.map((meeting) => {
        const doneCount = meeting.actionItems.filter((a) => a.completed).length;
        return (
          <GlassCard key={meeting.id} highlighted={meeting.status === 'Yaklaşan'}>
            <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <GlassBadge variant={meeting.status === 'Yaklaşan' ? 'lime' : 'default'}>
                  {meeting.status}
                </GlassBadge>
                <GlassBadge variant="outline">{meeting.group}</GlassBadge>
              </div>
              <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                  {meeting.date} • {meeting.time}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {meeting.location}
                </span>
              </div>
            </div>

            <h3 className="text-base font-bold text-[var(--text-primary)]">{meeting.title}</h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Düzenleyen: {meeting.organizerName}
            </p>

            <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Agenda & Decisions */}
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
                        aria-label="Yeni karar notu"
                        className={`${inputClass} py-1.5 text-xs`}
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

              {/* Action Items Checklist */}
              <div className="p-3.5 rounded-2xl glass-pill flex flex-col justify-between">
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
                    <div className="space-y-2">
                      {meeting.actionItems.map((ai) => (
                        <button
                          key={ai.id}
                          type="button"
                          onClick={() => toggleMeetingAction(meeting.id, ai.id)}
                          className="w-full flex items-start gap-2.5 p-2.5 rounded-xl hover:bg-[var(--surface-hover)] text-left cursor-pointer transition-colors"
                        >
                          {ai.completed ? (
                            <CheckSquare className="w-4 h-4 text-[var(--accent-ink)] shrink-0 mt-0.5" />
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
              placeholder="Örn: Mart Ayı Zümre Başkanları Kurulu"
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
                type="text"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                placeholder="Örn: Gelecek Çarşamba"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Saat</label>
              <input
                type="text"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                placeholder="15:15"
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
              placeholder={'1. Dönem içi ölçme-değerlendirme\n2. Nöbet düzeni değerlendirmesi'}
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
    </div>
  );
};
