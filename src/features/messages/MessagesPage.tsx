import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, Hash, MessageSquare, Send, User as UserIcon } from 'lucide-react';
import { EmptyState, GlassBadge, GlassButton, GlassCard, inputClass } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { formatTimeClock } from '@/utils/format';

export const MessagesPage: React.FC = () => {
  const { state, currentUser, sendMessage } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [text, setText] = useState('');
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  if (!currentUser) return null;

  const visibleChannels = useMemo(() => {
    return state.channels.filter(
      (c) => c.type === 'group' || c.participantIds.includes(currentUser.id)
    );
  }, [state.channels, currentUser.id]);

  const activeId = searchParams.get('channel') || visibleChannels[0]?.id || '';
  const activeChannel = visibleChannels.find((c) => c.id === activeId) || visibleChannels[0];

  const getChannelDisplay = (ch: (typeof visibleChannels)[number]) => {
    if (ch.type !== 'direct') {
      return { title: ch.name, subtitle: ch.description };
    }
    const otherId = ch.participantIds.find((id) => id !== currentUser.id);
    const otherUser = state.users.find((u) => u.id === otherId);
    if (otherUser) {
      return {
        title: otherUser.name,
        subtitle: otherUser.title,
      };
    }
    return { title: ch.name, subtitle: ch.description };
  };

  useEffect(() => {
    if (searchParams.get('channel')) {
      setMobileShowChat(true);
    }
  }, [searchParams]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChannel?.messages.length, activeChannel?.id]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChannel || !text.trim()) return;
    sendMessage(activeChannel.id, text);
    setText('');
  };

  if (!activeChannel) {
    return (
      <EmptyState
        icon={<MessageSquare className="w-5 h-5" />}
        title="Sohbet kanalı bulunamadı"
        description="Rehber üzerinden bir çalışma arkadaşınızla doğrudan mesaj başlatabilirsiniz."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[68vh]">
      {/* Channel List */}
      <GlassCard
        className={`lg:col-span-4 flex flex-col p-3 sm:p-4 ${
          mobileShowChat ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <div className="flex items-center justify-between mb-3 px-1">
          <h3 className="text-sm font-bold">Kanallar & Mesajlar</h3>
          <GlassBadge variant="outline">{visibleChannels.length}</GlassBadge>
        </div>

        <div className="space-y-1.5 overflow-y-auto flex-1">
          {visibleChannels.map((ch) => {
            const selected = ch.id === activeChannel.id;
            const lastMsg = ch.messages[ch.messages.length - 1];
            const display = getChannelDisplay(ch);
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setSearchParams({ channel: ch.id });
                  setMobileShowChat(true);
                }}
                className={`w-full text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                  selected
                    ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00]'
                    : 'glass-pill hover:border-[#CCFF00]'
                }`}
              >
                <div className="flex items-center gap-2">
                  {ch.type === 'group' ? (
                    <Hash className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <UserIcon className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="text-xs font-bold truncate">{display.title}</span>
                </div>
                <p
                  className={`text-[11px] truncate mt-1 ${
                    selected ? 'text-[#0A0A0A]/80' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {lastMsg ? `${lastMsg.senderName}: ${lastMsg.text}` : display.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </GlassCard>

      {/* Active Chat Panel */}
      <GlassCard
        className={`lg:col-span-8 flex flex-col p-0 overflow-hidden min-h-[62vh] max-h-[74vh] ${
          mobileShowChat ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {/* Chat Header */}
        <div className="px-4 py-3.5 border-b border-[var(--border-glass)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileShowChat(false)}
              className="lg:hidden p-1.5 rounded-xl glass-pill cursor-pointer"
              aria-label="Kanallara Dön"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h3 className="text-sm font-bold truncate">
                {getChannelDisplay(activeChannel).title}
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                {getChannelDisplay(activeChannel).subtitle}
              </p>
            </div>
          </div>
          <GlassBadge variant="outline">
            {activeChannel.type === 'group' ? 'Resmi Kanal' : '1-1 Mesaj'}
          </GlassBadge>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {activeChannel.messages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
              Henüz mesaj yok. İlk resmi mesajı gönderebilirsiniz.
            </div>
          ) : (
            activeChannel.messages.map((msg) => {
              const mine = msg.senderId === currentUser.id;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm ${
                      mine
                        ? 'bg-[#CCFF00] text-[#0A0A0A] font-medium rounded-br-sm'
                        : 'glass-pill text-[var(--text-primary)] rounded-bl-sm'
                    }`}
                  >
                    {!mine && (
                      <p className="text-[11px] font-bold mb-1 text-[var(--text-primary)]">
                        {msg.senderName}{' '}
                        <span className="font-normal text-[var(--text-secondary)]">
                          • {msg.senderTitle}
                        </span>
                      </p>
                    )}
                    <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                    <p
                      className={`text-[10px] mt-1 text-right ${
                        mine ? 'text-[#0A0A0A]/70' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {formatTimeClock(msg.timestamp)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="p-3 border-t border-[var(--border-glass)] flex items-center gap-2"
        >
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Resmi mesajınızı yazın..."
            className={inputClass}
          />
          <GlassButton type="submit" variant="primary" disabled={!text.trim()}>
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Gönder</span>
          </GlassButton>
        </form>
      </GlassCard>
    </div>
  );
};
