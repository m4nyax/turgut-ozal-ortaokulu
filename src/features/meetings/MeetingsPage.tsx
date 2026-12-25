import React, { useState } from 'react';
import { Calendar, CheckSquare, MapPin, Plus, Square } from 'lucide-react';
import { GlassBadge, GlassButton, GlassCard, inputClass } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { isManagement } from '@/utils/rbac';

export const MeetingsPage: React.FC = () => {
  const { state, currentUser, toggleMeetingAction, addMeetingDecision } = useApp();
  const [decisionInputs, setDecisionInputs] = useState<Record<string, string>>({});

  if (!currentUser) return null;
  const mgmt = isManagement(currentUser.role);

  const handleAddDecision = (meetingId: string) => {
    const val = decisionInputs[meetingId]?.trim();
    if (!val) return;
    addMeetingDecision(meetingId, val);
    setDecisionInputs((prev) => ({ ...prev, [meetingId]: '' }));
  };

  return (
    <div className="space-y-4">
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
                  <Calendar className="w-3.5 h-3.5 text-[#CCFF00]" />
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
                        className={`${inputClass} py-1.5 text-xs`}
                      />
                      <GlassButton
                        size="sm"
                        variant="primary"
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
                  <div className="space-y-2">
                    {meeting.actionItems.map((ai) => (
                      <button
                        key={ai.id}
                        type="button"
                        onClick={() => toggleMeetingAction(meeting.id, ai.id)}
                        className="w-full flex items-start gap-2.5 p-2.5 rounded-xl hover:bg-[var(--surface-hover)] text-left cursor-pointer transition-colors"
                      >
                        {ai.completed ? (
                          <CheckSquare className="w-4 h-4 text-[#CCFF00] shrink-0 mt-0.5" />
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
                </div>
              </div>
            </div>
          </GlassCard>
        );
      })}
    </div>
  );
};
