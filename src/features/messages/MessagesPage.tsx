import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowLeft,
  Check,
  CheckCheck,
  Clock,
  Copy,
  CornerUpLeft,
  Edit3,
  Hash,
  Lock,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassModal,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { ChatMessage, ChatMessageReply, MessageChannel, UserRole } from '@/types';
import { formatMessageDayLabel, formatTimeClock, getDayKeyFromIso } from '@/utils/format';
import { hapticTap } from '@/utils/haptics';
import { getRoleLabel } from '@/utils/rbac';

const ROLE_OPTIONS: { role: UserRole; label: string }[] = [
  { role: 'admin', label: 'Müdür Yardımcısı' },
  { role: 'teacher', label: 'Öğretmenler' },
  { role: 'staff', label: 'Destek Personeli' },
];

const QUICK_REPLIES = ['Tamam 👍', 'Anlaşıldı', 'İlgileniyorum', 'Teşekkürler', 'Müsaitim'];
const EDIT_WINDOW_SEC = 30;

export const MessagesPage: React.FC = () => {
  const {
    state,
    currentUser,
    sseConnected,
    typingUsersByChannel,
    createChannel,
    updateChannel,
    deleteChannel,
    markChannelRead,
    sendTyping,
    sendMessage,
    editMessage,
    deleteMessage,
    openDirectChannel,
    confirmAction,
    notify,
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();
  const [text, setText] = useState('');
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessageReply | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [contextMsg, setContextMsg] = useState<ChatMessage | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [channelQuery, setChannelQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState<'all' | 'group' | 'direct'>('all');
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  // New Direct Chat picker modal
  const [directModalOpen, setDirectModalOpen] = useState(false);
  const [directSearch, setDirectSearch] = useState('');

  // Principal Channel Create/Edit modal
  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState<MessageChannel | null>(null);
  const [chName, setChName] = useState('');
  const [chDesc, setChDesc] = useState('');
  const [chReadRoles, setChReadRoles] = useState<UserRole[]>(['principal', 'admin', 'teacher', 'staff']);
  const [chWriteRoles, setChWriteRoles] = useState<UserRole[]>(['principal', 'admin', 'teacher', 'staff']);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const lastTypingSentRef = useRef<number>(0);
  const typingStopTimerRef = useRef<number | null>(null);
  const activeTypingChannelRef = useRef<string | null>(null);

  const stopTypingNow = useCallback(
    (chId?: string | null) => {
      if (typingStopTimerRef.current) {
        window.clearTimeout(typingStopTimerRef.current);
        typingStopTimerRef.current = null;
      }
      const targetId = chId || activeTypingChannelRef.current;
      if (targetId && activeTypingChannelRef.current === targetId) {
        activeTypingChannelRef.current = null;
        lastTypingSentRef.current = 0;
        void sendTyping(targetId, false);
      }
    },
    [sendTyping]
  );

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      stopTypingNow();
    };
  }, [stopTypingNow]);

  const isPrincipal = Boolean(
    currentUser &&
      (currentUser.role === 'principal' ||
        (currentUser.isSuperAdmin && !currentUser.inPerspectivePreview))
  );

  const canWriteToChannel = useCallback(
    (ch?: MessageChannel): boolean => {
      if (!ch || !currentUser) return false;
      if (ch.type === 'direct') return ch.participantIds.includes(currentUser.id);
      if (isPrincipal) return true;
      const writeRoles =
        ch.writeRoles && ch.writeRoles.length > 0
          ? ch.writeRoles
          : (['principal', 'admin', 'teacher', 'staff'] as UserRole[]);
      return writeRoles.includes(currentUser.role);
    },
    [currentUser, isPrincipal]
  );

  const visibleChannels = useMemo(() => {
    if (!currentUser) return [];
    const allowed = state.channels.filter((c) => {
      if (c.type === 'direct') return c.participantIds.includes(currentUser.id);
      if (isPrincipal) return true;
      const readRoles =
        c.readRoles && c.readRoles.length > 0
          ? c.readRoles
          : (['principal', 'admin', 'teacher', 'staff'] as UserRole[]);
      return readRoles.includes(currentUser.role);
    });
    // Sort most recently active conversations to top (Telegram/WhatsApp order)
    return [...allowed].sort((a, b) => {
      const aLast = a.messages[a.messages.length - 1]?.timestamp;
      const bLast = b.messages[b.messages.length - 1]?.timestamp;
      if (aLast && bLast) return bLast.localeCompare(aLast);
      if (aLast) return -1;
      if (bLast) return 1;
      return a.name.localeCompare(b.name, 'tr-TR');
    });
  }, [state.channels, currentUser, isPrincipal]);

  const activeId = searchParams.get('channel') || visibleChannels[0]?.id || '';
  const activeChannel = visibleChannels.find((c) => c.id === activeId) || visibleChannels[0];

  useEffect(() => {
    if (searchParams.get('channel')) {
      setMobileShowChat(true);
    }
  }, [searchParams]);

  // Live 500ms ticker ONLY while context menu or inline edit is open (for 30-second edit countdown!)
  useEffect(() => {
    if (!contextMsg && !editingMsg) return;
    setNowTick(Date.now());
    const t = window.setInterval(() => setNowTick(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [contextMsg, editingMsg]);

  // Mark active channel read when opened or new message arrives
  useEffect(() => {
    if (!activeChannel || !currentUser) return;
    const lastMsg = activeChannel.messages[activeChannel.messages.length - 1];
    if (!lastMsg) return;
    const lastRead = activeChannel.lastReadBy?.[currentUser.id];
    if (!lastRead || new Date(lastMsg.timestamp).getTime() > new Date(lastRead).getTime()) {
      void markChannelRead(activeChannel.id);
    }
  }, [activeChannel?.id, activeChannel?.messages.length, currentUser?.id, markChannelRead]);

  const messagesListRef = useRef<HTMLDivElement>(null);
  const activeTyping = activeChannel ? typingUsersByChannel[activeChannel.id] || [] : [];

  const scrollChatToBottom = useCallback((instant = false) => {
    const el = messagesListRef.current;
    if (el) {
      if (instant) {
        el.scrollTop = el.scrollHeight;
      } else {
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      }
    } else {
      bottomRef.current?.scrollIntoView({ behavior: instant ? 'auto' : 'smooth' });
    }
    setShowScrollBottom(false);
  }, []);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => scrollChatToBottom(true));
    const timer = window.setTimeout(() => scrollChatToBottom(false), 75);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [activeChannel?.id, activeChannel?.messages.length, activeTyping.length, mobileShowChat, scrollChatToBottom]);

  // Reset reply/edit/typing when switching channels & publish active channel for smart toast suppression
  useEffect(() => {
    stopTypingNow();
    setReplyTo(null);
    setEditingMsg(null);
    setContextMsg(null);
    setShowQuickReplies(false);
    try {
      if (activeChannel?.id) {
        sessionStorage.setItem('too_active_chat_channel', activeChannel.id);
      } else {
        sessionStorage.removeItem('too_active_chat_channel');
      }
    } catch {
      // ignore storage errors
    }
    return () => {
      try {
        sessionStorage.removeItem('too_active_chat_channel');
      } catch {
        // ignore
      }
    };
  }, [activeChannel?.id, stopTypingNow]);

  if (!currentUser) return null;

  const getChannelDisplay = (ch: MessageChannel) => {
    if (ch.type !== 'direct') {
      return {
        title: ch.name,
        subtitle: ch.description,
        initials: '#',
      };
    }
    const otherId = ch.participantIds.find((id) => id !== currentUser.id);
    const otherUser = state.users.find((u) => u.id === otherId);
    if (otherUser) {
      return {
        title: otherUser.name,
        subtitle: otherUser.title,
        initials: otherUser.avatarInitials,
      };
    }
    return { title: ch.name, subtitle: ch.description, initials: 'K' };
  };

  const filteredChannels = visibleChannels.filter((ch) => {
    if (channelFilter !== 'all' && ch.type !== channelFilter) return false;
    const q = channelQuery.trim().toLocaleLowerCase('tr-TR');
    if (!q) return true;
    const disp = getChannelDisplay(ch);
    return (
      disp.title.toLocaleLowerCase('tr-TR').includes(q) ||
      disp.subtitle.toLocaleLowerCase('tr-TR').includes(q)
    );
  });

  const getUnreadCount = (ch: MessageChannel): number => {
    if (ch.messages.length === 0) return 0;
    const lastRead = ch.lastReadBy?.[currentUser.id];
    const lastReadTs = lastRead ? new Date(lastRead).getTime() : 0;
    let count = 0;
    for (const m of ch.messages) {
      if (m.senderId !== currentUser.id && new Date(m.timestamp).getTime() > lastReadTs) {
        count++;
      }
    }
    return count;
  };

  const isReadOnlyChannel = (ch: MessageChannel): boolean => {
    if (ch.type === 'direct') return false;
    const rr =
      ch.readRoles && ch.readRoles.length > 0
        ? ch.readRoles
        : (['principal', 'admin', 'teacher', 'staff'] as UserRole[]);
    const wr =
      ch.writeRoles && ch.writeRoles.length > 0
        ? ch.writeRoles
        : (['principal', 'admin', 'teacher', 'staff'] as UserRole[]);
    return !canWriteToChannel(ch) || rr.some((r) => !wr.includes(r));
  };

  const handleInputChange = (val: string) => {
    setText(val);
    if (!activeChannel || editingMsg) return;
    if (!val.trim()) {
      stopTypingNow(activeChannel.id);
      return;
    }
    const now = Date.now();
    activeTypingChannelRef.current = activeChannel.id;
    if (now - lastTypingSentRef.current > 1400) {
      lastTypingSentRef.current = now;
      void sendTyping(activeChannel.id, true);
    }
    if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current);
    typingStopTimerRef.current = window.setTimeout(() => {
      stopTypingNow(activeChannel.id);
    }, 2800);
  };

  const handleSendOrEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChannel || !text.trim()) return;

    if (editingMsg) {
      const remaining =
        EDIT_WINDOW_SEC - Math.floor((Date.now() - new Date(editingMsg.timestamp).getTime()) / 1000);
      if (remaining <= 0) {
        notify('Süre doldu', '30 saniyelik mesaj düzeltme süresi sona erdi.', 'normal', 'warning');
        setEditingMsg(null);
        setText('');
        return;
      }
      const nextText = text.trim();
      try {
        await editMessage(activeChannel.id, editingMsg.id, nextText);
        setEditingMsg(null);
        setText('');
        notify('Mesaj düzeltildi', undefined, 'normal', 'success');
      } catch {
        // preserve draft text on error
      }
      return;
    }

    const payloadText = text.trim();
    const payloadReply = replyTo || undefined;
    stopTypingNow(activeChannel.id);
    // 0ms instant composer reset (optimistic bubble appears immediately!)
    setText('');
    setReplyTo(null);
    setShowQuickReplies(false);
    hapticTap('light');
    try {
      await sendMessage(activeChannel.id, payloadText, payloadReply);
    } catch {
      // Restore draft if offline/failed so user never loses typed text
      setText(payloadText);
      if (payloadReply) setReplyTo(payloadReply);
    }
  };

  const handleQuickReplySend = async (phrase: string) => {
    if (!activeChannel || !canWriteToChannel(activeChannel)) return;
    setShowQuickReplies(false);
    hapticTap('light');
    try {
      await sendMessage(activeChannel.id, phrase, replyTo || undefined);
      setReplyTo(null);
    } catch {
      // handled by context
    }
  };

  // Long-press touch/mouse handlers with scroll-movement cancel threshold (>8px)
  const startLongPress = (msg: ChatMessage, e: React.PointerEvent) => {
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    longPressOriginRef.current = { x: e.clientX, y: e.clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      longPressOriginRef.current = null;
      setNowTick(Date.now());
      setContextMsg(msg);
      if (navigator.vibrate) {
        try {
          navigator.vibrate(18);
        } catch {
          // ignore
        }
      }
    }, 420);
  };

  const moveLongPress = (e: React.PointerEvent) => {
    const origin = longPressOriginRef.current;
    if (!origin) return;
    if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 8) {
      cancelLongPress();
    }
  };

  const cancelLongPress = () => {
    longPressOriginRef.current = null;
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const openCreateChannelModal = () => {
    setEditingChannel(null);
    setChName('');
    setChDesc('');
    setChReadRoles(['principal', 'admin', 'teacher', 'staff']);
    setChWriteRoles(['principal', 'admin', 'teacher', 'staff']);
    setChannelModalOpen(true);
  };

  const openEditChannelModal = (ch: MessageChannel) => {
    setEditingChannel(ch);
    setChName(ch.name);
    setChDesc(ch.description);
    setChReadRoles(
      ch.readRoles && ch.readRoles.length > 0
        ? ch.readRoles
        : ['principal', 'admin', 'teacher', 'staff']
    );
    setChWriteRoles(
      ch.writeRoles && ch.writeRoles.length > 0
        ? ch.writeRoles
        : ['principal', 'admin', 'teacher', 'staff']
    );
    setChannelModalOpen(true);
  };

  const toggleRoleInList = (
    role: UserRole,
    list: UserRole[],
    setter: React.Dispatch<React.SetStateAction<UserRole[]>>
  ) => {
    if (role === 'principal') return;
    setter(list.includes(role) ? list.filter((r) => r !== role) : [...list, role]);
  };

  const handleSaveChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chName.trim()) return;
    const ensuredRead = Array.from(new Set<UserRole>(['principal', ...chReadRoles]));
    // Only roles that can read can write
    const ensuredWrite = Array.from(
      new Set<UserRole>(['principal', ...chWriteRoles.filter((r) => ensuredRead.includes(r))])
    );

    if (editingChannel) {
      await updateChannel(editingChannel.id, {
        name: chName.trim(),
        description: chDesc.trim(),
        readRoles: ensuredRead,
        writeRoles: ensuredWrite,
      });
      notify('Kanal yetkileri güncellendi', `#${chName.trim()}`, 'normal', 'success');
    } else {
      const created = await createChannel({
        name: chName.trim(),
        description: chDesc.trim() || 'Okul içi iletişim kanalı',
        readRoles: ensuredRead,
        writeRoles: ensuredWrite,
      });
      setSearchParams({ channel: created.id });
      setMobileShowChat(true);
      notify('Yeni kanal açıldı', `#${created.name}`, 'normal', 'success');
    }
    setChannelModalOpen(false);
  };

  const handleDeleteActiveChannel = async () => {
    if (!editingChannel || editingChannel.id === 'ch-school-general') return;
    const ok = await confirmAction({
      title: 'Kanalı Sil',
      message: `#${editingChannel.name} kanalı ve içindeki tüm yazışmalar kalıcı olarak silinecek. Onaylıyor musunuz?`,
      confirmLabel: 'Kanalı Sil',
      danger: true,
    });
    if (!ok) return;
    await deleteChannel(editingChannel.id);
    setChannelModalOpen(false);
    setMobileShowChat(false);
    setSearchParams({}, { replace: true });
  };

  const writable = canWriteToChannel(activeChannel);

  const contextRemainingSec = contextMsg
    ? Math.max(
        0,
        EDIT_WINDOW_SEC -
          Math.floor((nowTick - new Date(contextMsg.timestamp).getTime()) / 1000)
      )
    : 0;
  const contextIsMine = contextMsg?.senderId === currentUser.id;
  const contextCanDelete = Boolean(contextMsg && (contextIsMine || isPrincipal));

  const colleagues = useMemo(() => {
    const q = directSearch.trim().toLocaleLowerCase('tr-TR');
    return state.users
      .filter((u) => u.active && u.role !== 'parent' && u.id !== currentUser.id)
      .filter(
        (u) =>
          !q ||
          u.name.toLocaleLowerCase('tr-TR').includes(q) ||
          u.title.toLocaleLowerCase('tr-TR').includes(q)
      );
  }, [state.users, currentUser.id, directSearch]);

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start lg:items-stretch">
        {/* TELEGRAM-GRADE COMPACT CHANNEL LIST WITH INSTANT SEARCH & FILTER */}
        <GlassCard
          className={`lg:col-span-4 flex flex-col p-3 sm:p-4 lg:h-[calc(100dvh-9.5rem)] overflow-hidden ${
            mobileShowChat ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[var(--border-glass)] shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-extrabold whitespace-nowrap">Sohbetler</h3>
                <span
                  title={sseConnected ? 'Anlık mesajlaşma aktif' : 'Yeniden bağlanıyor...'}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                    sseConnected
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : 'bg-amber-500/15 text-amber-500'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      sseConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                    }`}
                  />
                  {sseConnected ? 'Canlı' : 'Bağlanıyor'}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
                {visibleChannels.length} aktif sohbet
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <GlassButton
                size="sm"
                variant="secondary"
                className="!px-2.5"
                onClick={() => setDirectModalOpen(true)}
                title="Kişiye Özel Mesaj Başlat"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Kişi</span>
              </GlassButton>
              {isPrincipal && (
                <GlassButton
                  size="sm"
                  variant="primary"
                  className="!px-2.5"
                  onClick={openCreateChannelModal}
                  title="Yeni Grup veya Duyuru Kanalı Aç"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Kanal</span>
                </GlassButton>
              )}
            </div>
          </div>

          {/* Search + Type Filter Pills */}
          <div className="space-y-2 pb-2.5 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={channelQuery}
                onChange={(e) => setChannelQuery(e.target.value)}
                placeholder="Kanal veya kişi ara..."
                className="w-full min-h-[38px] pl-9 pr-8 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)] text-base sm:text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-color)]"
              />
              {channelQuery && (
                <button
                  type="button"
                  onClick={() => setChannelQuery('')}
                  aria-label="Temizle"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)]">
              {(
                [
                  ['all', 'Tümü'],
                  ['group', 'Kanallar'],
                  ['direct', 'Kişiler'],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    hapticTap('light');
                    setChannelFilter(id);
                  }}
                  className={`min-h-[30px] rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    channelFilter === id
                      ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {filteredChannels.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <MessageSquare className="w-8 h-8 mx-auto text-[var(--text-muted)]" />
              <p className="text-xs text-[var(--text-secondary)]">
                {channelQuery ? 'Aramanızla eşleşen sohbet bulunamadı.' : 'Henüz açık bir mesaj kanalınız bulunmuyor.'}
              </p>
              {!channelQuery && (
                <GlassButton size="sm" variant="primary" onClick={() => setDirectModalOpen(true)}>
                  <UserPlus className="w-3.5 h-3.5" />
                  Yeni Mesaj Başlat
                </GlassButton>
              )}
            </div>
          ) : (
            <div className="space-y-1.5 overflow-y-auto lg:flex-1 pr-0.5">
              {filteredChannels.map((ch) => {
                const selected = activeChannel?.id === ch.id;
                const lastMsg = ch.messages[ch.messages.length - 1];
                const display = getChannelDisplay(ch);
                const unread = getUnreadCount(ch);
                const readOnly = isReadOnlyChannel(ch);
                const chTyping = typingUsersByChannel[ch.id] || [];

                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      hapticTap('light');
                      setSearchParams({ channel: ch.id });
                      setMobileShowChat(true);
                    }}
                    className={`w-full text-left p-2.5 sm:p-3 rounded-2xl border transition-all active:scale-[0.985] cursor-pointer flex items-center gap-3 ${
                      selected
                        ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/20 dark:border-white/25 shadow-[0_6px_20px_-6px_var(--accent-glow)]'
                        : 'bg-[var(--surface-subtle)] border-[var(--border-glass)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {/* Circular # or Avatar Icon */}
                    <div
                      className={`w-11 h-11 rounded-full flex items-center justify-center font-extrabold text-xs shrink-0 border ${
                        selected
                          ? 'bg-[var(--accent-contrast-muted)] text-[var(--accent-contrast)] border-black/15'
                          : ch.type === 'group'
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] border-[var(--accent-border)]'
                          : 'bg-[var(--surface-hover)] text-[var(--text-primary)] border-[var(--border-strong)]'
                      }`}
                    >
                      {ch.type === 'group' ? <Hash className="w-4 h-4" /> : display.initials}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs sm:text-[13px] font-bold truncate">
                            {display.title}
                          </span>
                          {readOnly && (
                            <Lock
                              className="w-3 h-3 shrink-0 opacity-75"
                              aria-label="Salt-okunur kanal"
                            />
                          )}
                        </div>
                        {lastMsg && (
                          <span
                            className={`text-[10px] tabular-nums shrink-0 ${
                              selected ? 'opacity-80' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {formatTimeClock(lastMsg.timestamp)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        {chTyping.length > 0 ? (
                          <span
                            className={`text-[11px] font-bold truncate inline-flex items-center gap-1 ${
                              selected ? 'opacity-95' : 'text-[var(--accent-ink)]'
                            }`}
                          >
                            <span>{chTyping[0].userName.split(' ')[0]} yazıyor</span>
                            <span className="inline-flex items-center gap-0.5">
                              <span className="typing-dot" />
                              <span className="typing-dot" />
                              <span className="typing-dot" />
                            </span>
                          </span>
                        ) : (
                          <p
                            className={`text-[11px] truncate ${
                              selected ? 'opacity-85' : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            {lastMsg
                              ? `${
                                  lastMsg.senderId === currentUser.id
                                    ? 'Siz'
                                    : lastMsg.senderName.split(' ')[0]
                                }: ${lastMsg.text}`
                              : display.subtitle}
                          </p>
                        )}

                        {unread > 0 && (
                          <span
                            className={`min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-extrabold tabular-nums flex items-center justify-center shrink-0 ${
                              selected
                                ? 'bg-[var(--accent-contrast)] text-[var(--accent-color)]'
                                : 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                            }`}
                          >
                            {unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </GlassCard>

        {/* ACTIVE CHAT CONVERSATION PANEL */}
        {activeChannel ? (
          <GlassCard
            className={`lg:col-span-8 relative flex flex-col !p-0 overflow-hidden h-[calc(100dvh-12.5rem)] lg:h-[calc(100dvh-9.5rem)] min-h-0 ${
              mobileShowChat ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* Chat Header */}
            <div className="px-3.5 sm:px-4 py-3 border-b border-[var(--border-glass)] flex items-center justify-between gap-2 shrink-0 bg-[var(--surface-card)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    hapticTap('light');
                    setMobileShowChat(false);
                    setSearchParams({}, { replace: true });
                  }}
                  className="lg:hidden w-10 h-10 rounded-2xl glass-pill flex items-center justify-center active:scale-[0.95] cursor-pointer shrink-0"
                  aria-label="Kanallara Dön"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="w-10 h-10 rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)] border border-[var(--accent-border)] flex items-center justify-center font-extrabold text-xs shrink-0">
                  {activeChannel.type === 'group' ? (
                    <Hash className="w-4 h-4" />
                  ) : (
                    getChannelDisplay(activeChannel).initials
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-extrabold truncate">
                      {getChannelDisplay(activeChannel).title}
                    </h3>
                    {isReadOnlyChannel(activeChannel) && (
                      <GlassBadge variant="warning">Duyuru Kanalı</GlassBadge>
                    )}
                  </div>
                  {activeTyping.length > 0 ? (
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--accent-ink)]">
                      <span>
                        {activeTyping.map((t) => t.userName.split(' ')[0]).join(', ')} yazıyor
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        <span className="typing-dot" />
                        <span className="typing-dot" />
                        <span className="typing-dot" />
                      </span>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[var(--text-secondary)] truncate">
                      {getChannelDisplay(activeChannel).subtitle}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isPrincipal && activeChannel.type === 'group' && (
                  <button
                    type="button"
                    onClick={() => openEditChannelModal(activeChannel)}
                    title="Kanal Okuma ve Yazma Yetkilerini Yönet"
                    className="elite-btn min-h-[40px] px-3 rounded-2xl glass-pill hover:bg-[var(--surface-hover)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Settings2 className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                    <span className="hidden sm:inline">Kanal Yetkileri</span>
                  </button>
                )}
              </div>
            </div>

            {/* Messages Stream with Smart Clustering, Date Separators & Live In-Stream Typing Bubble */}
            <div
              ref={messagesListRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
                setShowScrollBottom(distFromBottom > 180);
              }}
              className="flex-1 overflow-y-auto px-3.5 sm:px-4 py-4 space-y-1.5 overscroll-contain relative"
            >
              {activeChannel.messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center gap-2.5 px-4">
                  <div className="w-14 h-14 rounded-3xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent-ink)]">
                    <MessageSquare className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    Bu kanalda henüz mesaj yok
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] max-w-xs leading-relaxed">
                    {writable
                      ? 'İlk mesajı gönderin. Mesajlara basılı tutarak yanıtlayabilir, kopyalayabilir veya 30 sn içinde düzeltebilirsiniz.'
                      : 'Bu kanal salt-okunur duyuru kanalı olarak yapılandırılmıştır.'}
                  </p>
                </div>
              ) : (
                activeChannel.messages.map((msg, idx) => {
                  const mine = msg.senderId === currentUser.id;
                  const isPending = msg.id.startsWith('temp-');
                  const prevMsg = idx > 0 ? activeChannel.messages[idx - 1] : null;
                  const nextMsg =
                    idx < activeChannel.messages.length - 1 ? activeChannel.messages[idx + 1] : null;
                  const showDateSep =
                    !prevMsg ||
                    getDayKeyFromIso(prevMsg.timestamp) !== getDayKeyFromIso(msg.timestamp);
                  const clusteredWithPrev =
                    !showDateSep &&
                    Boolean(prevMsg) &&
                    prevMsg!.senderId === msg.senderId &&
                    Math.abs(
                      new Date(msg.timestamp).getTime() - new Date(prevMsg!.timestamp).getTime()
                    ) < 180000;
                  const clusteredWithNext =
                    Boolean(nextMsg) &&
                    getDayKeyFromIso(nextMsg!.timestamp) === getDayKeyFromIso(msg.timestamp) &&
                    nextMsg!.senderId === msg.senderId &&
                    Math.abs(
                      new Date(nextMsg!.timestamp).getTime() - new Date(msg.timestamp).getTime()
                    ) < 180000;

                  const bubbleRadius = mine
                    ? clusteredWithPrev && clusteredWithNext
                      ? 'rounded-2xl rounded-r-md'
                      : clusteredWithPrev
                      ? 'rounded-2xl rounded-tr-md rounded-br-md'
                      : clusteredWithNext
                      ? 'rounded-2xl rounded-br-md'
                      : 'rounded-2xl rounded-br-sm'
                    : clusteredWithPrev && clusteredWithNext
                    ? 'rounded-2xl rounded-l-md'
                    : clusteredWithPrev
                    ? 'rounded-2xl rounded-tl-md rounded-bl-md'
                    : clusteredWithNext
                    ? 'rounded-2xl rounded-bl-md'
                    : 'rounded-2xl rounded-bl-sm';

                  return (
                    <React.Fragment key={msg.id}>
                      {showDateSep && (
                        <div className="flex items-center justify-center my-3">
                          <span className="px-3 py-1 rounded-full glass-pill text-[11px] font-semibold text-[var(--text-secondary)]">
                            {formatMessageDayLabel(msg.timestamp)}
                          </span>
                        </div>
                      )}
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        className={`group flex flex-col ${mine ? 'items-end' : 'items-start'} ${
                          clusteredWithPrev ? 'mt-0.5' : 'mt-2'
                        }`}
                      >
                        <div className="relative flex items-center gap-1.5 max-w-[88%] sm:max-w-[76%]">
                          {mine && !isPending && (
                            <button
                              type="button"
                              onClick={() => {
                                setNowTick(Date.now());
                                setContextMsg(msg);
                              }}
                              aria-label="Mesaj seçenekleri"
                              className="opacity-0 group-hover:opacity-100 focus:opacity-100 w-7 h-7 rounded-full glass-pill hidden sm:flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-opacity cursor-pointer shrink-0"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <div
                            onPointerDown={(e) => !isPending && startLongPress(msg, e)}
                            onPointerMove={moveLongPress}
                            onPointerUp={cancelLongPress}
                            onPointerLeave={cancelLongPress}
                            onPointerCancel={cancelLongPress}
                            onContextMenu={(e) => {
                              if (isPending) return;
                              e.preventDefault();
                              cancelLongPress();
                              setNowTick(Date.now());
                              setContextMsg(msg);
                            }}
                            className={`${bubbleRadius} px-3.5 py-2 text-xs sm:text-sm select-none transition-transform active:scale-[0.985] cursor-pointer ${
                              mine
                                ? `bg-[var(--accent-color)] text-[var(--accent-contrast)] font-medium shadow-[0_4px_14px_-4px_var(--accent-glow)] ${
                                    isPending ? 'opacity-80' : ''
                                  }`
                                : 'glass-pill text-[var(--text-primary)]'
                            }`}
                          >
                            {!mine && !clusteredWithPrev && (
                              <p className="text-[11px] font-bold mb-1 text-[var(--text-primary)]">
                                {msg.senderName}{' '}
                                <span className="font-normal text-[var(--text-secondary)]">
                                  • {msg.senderTitle}
                                </span>
                              </p>
                            )}

                            {msg.replyTo && (
                              <div
                                className={`mb-1.5 pl-2.5 pr-2 py-1 rounded-xl border-l-2 text-[11px] ${
                                  mine
                                    ? 'bg-[var(--accent-contrast-muted)] border-current'
                                    : 'bg-[var(--surface-hover)] border-[var(--accent-color)]'
                                }`}
                              >
                                <p className="font-bold truncate">{msg.replyTo.senderName}</p>
                                <p className="truncate opacity-85">{msg.replyTo.text}</p>
                              </div>
                            )}

                            <p className="leading-relaxed whitespace-pre-wrap break-words sm:select-text">
                              {msg.text}
                            </p>

                            <div
                              className={`mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                                mine ? 'opacity-75' : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {msg.editedAt && <span className="italic">düzeltildi</span>}
                              <span>{formatTimeClock(msg.timestamp)}</span>
                              {mine &&
                                (isPending ? (
                                  <Clock className="w-3 h-3 opacity-80" aria-label="Gönderiliyor" />
                                ) : (
                                  <CheckCheck className="w-3.5 h-3.5" aria-label="İletildi" />
                                ))}
                            </div>
                          </div>

                          {!mine && (
                            <button
                              type="button"
                              onClick={() => {
                                setNowTick(Date.now());
                                setContextMsg(msg);
                              }}
                              aria-label="Mesaj seçenekleri"
                              className="opacity-0 group-hover:opacity-100 focus:opacity-100 w-7 h-7 rounded-full glass-pill hidden sm:flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-opacity cursor-pointer shrink-0"
                            >
                              <MoreHorizontal className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </motion.div>
                    </React.Fragment>
                  );
                })
              )}

              {/* Telegram / iMessage Animated In-Stream Typing Bubble */}
              <AnimatePresence>
                {activeTyping.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                    className="flex items-start pt-2"
                  >
                    <div className="glass-pill rounded-2xl rounded-bl-sm px-3.5 py-2.5 inline-flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1">
                        <span className="typing-dot" />
                        <span className="typing-dot" />
                        <span className="typing-dot" />
                      </span>
                      <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">
                          {activeTyping.map((t) => t.userName.split(' ')[0]).join(', ')}
                        </strong>{' '}
                        yazıyor...
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div ref={bottomRef} />
            </div>

            {/* Floating "En Alta İn" Button When Scrolled Up */}
            <AnimatePresence>
              {showScrollBottom && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, y: 10, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.9 }}
                  onClick={() => scrollChatToBottom(false)}
                  aria-label="En son mesaja in"
                  className="elite-btn absolute right-4 bottom-20 z-20 w-10 h-10 rounded-full glass-panel-strong border border-[var(--border-strong)] flex items-center justify-center text-[var(--text-primary)] shadow-lg cursor-pointer"
                >
                  <ArrowDown className="w-4 h-4 text-[var(--accent-ink)]" />
                </motion.button>
              )}
            </AnimatePresence>

            {/* Quick Official Replies Tray */}
            <AnimatePresence>
              {showQuickReplies && writable && !editingMsg && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.16 }}
                  className="overflow-hidden border-t border-[var(--border-glass)] bg-[var(--surface-subtle)]"
                >
                  <div className="px-3 py-2 flex items-center gap-1.5 overflow-x-auto pill-rail">
                    {QUICK_REPLIES.map((phrase) => (
                      <button
                        key={phrase}
                        type="button"
                        onClick={() => handleQuickReplySend(phrase)}
                        className="shrink-0 px-3 py-1.5 rounded-full glass-pill hover:bg-[var(--accent-soft)] hover:border-[var(--accent-border)] text-xs font-semibold text-[var(--text-primary)] active:scale-[0.96] transition-all cursor-pointer"
                      >
                        {phrase}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Active Reply or 30s Edit Preview Bar */}
            <AnimatePresence>
              {(replyTo || editingMsg) && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="px-3.5 py-2 border-t border-[var(--border-glass)] bg-[var(--surface-subtle)] flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {editingMsg ? (
                      <Pencil className="w-4 h-4 text-[var(--accent-ink)] shrink-0" />
                    ) : (
                      <CornerUpLeft className="w-4 h-4 text-[var(--accent-ink)] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-[var(--accent-ink)]">
                        {editingMsg
                          ? `Mesajı Düzelt (${Math.max(
                              0,
                              EDIT_WINDOW_SEC -
                                Math.floor(
                                  (nowTick - new Date(editingMsg.timestamp).getTime()) / 1000
                                )
                            )} sn kaldı)`
                          : `${replyTo?.senderName} mesajına yanıt`}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">
                        {editingMsg ? editingMsg.text : replyTo?.text}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (editingMsg) {
                        setEditingMsg(null);
                        setText('');
                      }
                      setReplyTo(null);
                    }}
                    className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Message Composer or Read-Only Notice */}
            {writable ? (
              <form
                onSubmit={handleSendOrEdit}
                className="p-2.5 sm:p-3 border-t border-[var(--border-glass)] flex items-center gap-2 shrink-0 bg-[var(--surface-card)]"
              >
                {!editingMsg && (
                  <button
                    type="button"
                    onClick={() => {
                      hapticTap('light');
                      setShowQuickReplies((v) => !v);
                    }}
                    aria-label="Hızlı Yanıtlar"
                    title="Hızlı Yanıtlar"
                    className={`elite-btn w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 cursor-pointer ${
                      showQuickReplies
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-ink)]'
                        : 'glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                  </button>
                )}
                <input
                  ref={inputRef}
                  type="text"
                  value={text}
                  onChange={(e) => handleInputChange(e.target.value)}
                  onBlur={() => stopTypingNow(activeChannel.id)}
                  placeholder={editingMsg ? 'Düzeltilmiş mesajı yazın...' : 'Mesajınızı yazın...'}
                  className={inputClass}
                />
                <GlassButton
                  type="submit"
                  variant="primary"
                  disabled={!text.trim()}
                  className="shrink-0"
                >
                  {editingMsg ? <Check className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                  <span className="hidden sm:inline">{editingMsg ? 'Kaydet' : 'Gönder'}</span>
                </GlassButton>
              </form>
            ) : (
              <div className="p-3.5 border-t border-[var(--border-glass)] bg-[var(--surface-subtle)] flex items-center justify-center gap-2 text-xs text-[var(--text-secondary)] shrink-0">
                <Lock className="w-4 h-4 text-[var(--accent-ink)] shrink-0" />
                <span>Bu kanal duyuru amaçlıdır; yalnızca yetkili yöneticiler mesaj gönderebilir.</span>
              </div>
            )}
          </GlassCard>
        ) : null}
      </div>

      {/* TELEGRAM / iOS STYLE FROSTED LONG-PRESS CONTEXT MENU */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {contextMsg && activeChannel && (
              <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setContextMsg(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 8 }}
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              className="relative z-10 w-full max-w-xs space-y-2.5"
            >
              {/* Elevated Highlighted Message Bubble */}
              <div
                className={`rounded-2xl px-4 py-3 text-xs sm:text-sm shadow-2xl ${
                  contextIsMine
                    ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] font-medium ml-auto'
                    : 'glass-panel-strong text-[var(--text-primary)]'
                }`}
              >
                {!contextIsMine && (
                  <p className="text-[11px] font-bold mb-1">{contextMsg.senderName}</p>
                )}
                <p className="leading-relaxed line-clamp-5 break-words">{contextMsg.text}</p>
                <p className="text-[10px] opacity-75 text-right mt-1 tabular-nums">
                  {formatTimeClock(contextMsg.timestamp)}
                </p>
              </div>

              {/* Animated Glass Action Sheet */}
              <div className="glass-panel-strong rounded-3xl p-1.5 divide-y divide-[var(--border-glass)] overflow-hidden">
                {writable && (
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTo({
                        id: contextMsg.id,
                        senderName: contextMsg.senderName,
                        text: contextMsg.text,
                      });
                      setEditingMsg(null);
                      setContextMsg(null);
                      window.setTimeout(() => inputRef.current?.focus(), 60);
                    }}
                    className="w-full min-h-[46px] px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)] rounded-t-2xl cursor-pointer"
                  >
                    <span>Yanıtla</span>
                    <CornerUpLeft className="w-4 h-4 text-[var(--accent-ink)]" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(contextMsg.text);
                      notify('Mesaj kopyalandı', undefined, 'normal', 'success');
                    } catch {
                      notify('Kopyalanamadı', 'Tarayıcı pano izni vermedi.', 'normal', 'warning');
                    }
                    setContextMsg(null);
                  }}
                  className="w-full min-h-[46px] px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  <span>Kopyala</span>
                  <Copy className="w-4 h-4 text-[var(--text-secondary)]" />
                </button>

                {contextIsMine && (
                  <button
                    type="button"
                    disabled={contextRemainingSec <= 0}
                    onClick={() => {
                      if (contextRemainingSec <= 0) return;
                      setEditingMsg(contextMsg);
                      setReplyTo(null);
                      setText(contextMsg.text);
                      setContextMsg(null);
                      window.setTimeout(() => inputRef.current?.focus(), 60);
                    }}
                    className="w-full min-h-[46px] px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <span>Düzelt</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold glass-pill tabular-nums">
                        {contextRemainingSec > 0 ? `${contextRemainingSec} sn` : '30 sn doldu'}
                      </span>
                    </span>
                    <Edit3 className="w-4 h-4 text-[var(--accent-ink)]" />
                  </button>
                )}

                {contextCanDelete && (
                  <button
                    type="button"
                    onClick={async () => {
                      const target = contextMsg;
                      setContextMsg(null);
                      const ok = await confirmAction({
                        title: 'Mesajı Sil',
                        message: 'Bu mesajı kalıcı olarak silmek istediğinize emin misiniz?',
                        confirmLabel: 'Sil',
                        danger: true,
                      });
                      if (!ok) return;
                      await deleteMessage(activeChannel.id, target.id);
                      notify('Mesaj silindi', undefined, 'normal', 'info');
                    }}
                    className="w-full min-h-[46px] px-4 py-2.5 flex items-center justify-between text-xs font-bold text-[var(--semantic-danger)] hover:bg-[var(--semantic-danger-bg)] rounded-b-2xl cursor-pointer"
                  >
                    <span>Sil</span>
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>,
          document.body
        )}

      {/* PRINCIPAL CHANNEL & ROLE PERMISSIONS MODAL */}
      <GlassModal
        open={channelModalOpen}
        onClose={() => setChannelModalOpen(false)}
        title={editingChannel ? 'Kanal ve Rol Yetkilerini Düzenle' : 'Yeni Mesaj Kanalı Oluştur'}
        subtitle="Hangi rollerin kanalı görebileceğini ve mesaj yazabileceğini belirleyin"
      >
        <form onSubmit={handleSaveChannel} className="space-y-4">
          <div>
            <label className={labelClass}>Kanal Adı</label>
            <input
              type="text"
              required
              value={chName}
              onChange={(e) => setChName(e.target.value)}
              placeholder="Örn: Öğretmenler Kurulu Duyuru"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Kısa Açıklama</label>
            <input
              type="text"
              value={chDesc}
              onChange={(e) => setChDesc(e.target.value)}
              placeholder="Örn: İdare tarafından paylaşılan günlük bilgilendirmeler"
              className={inputClass}
            />
          </div>

          {/* Quick Presets */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setChReadRoles(['principal', 'admin', 'teacher', 'staff']);
                setChWriteRoles(['principal', 'admin']);
              }}
              className="px-3 py-1.5 rounded-xl glass-pill text-[11px] font-semibold hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              Sadece İdare Yazabilsin (Duyuru Kanalı)
            </button>
            <button
              type="button"
              onClick={() => {
                setChReadRoles(['principal', 'admin', 'teacher']);
                setChWriteRoles(['principal', 'admin', 'teacher']);
              }}
              className="px-3 py-1.5 rounded-xl glass-pill text-[11px] font-semibold hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              İdare + Öğretmenler Sohbet
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-2xl glass-pill space-y-2">
              <p className="text-xs font-bold">Kanalı Görebilen Roller</p>
              <div className="text-[11px] text-[var(--text-muted)]">Okul Müdürü her zaman dahildir.</div>
              {ROLE_OPTIONS.map((opt) => {
                const checked = chReadRoles.includes(opt.role);
                return (
                  <label
                    key={`r-${opt.role}`}
                    className="flex items-center gap-2.5 text-xs font-medium py-1 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        toggleRoleInList(opt.role, chReadRoles, setChReadRoles);
                        if (checked) {
                          setChWriteRoles((prev) => prev.filter((r) => r !== opt.role));
                        }
                      }}
                      className="w-4 h-4 rounded accent-[var(--accent-color)]"
                    />
                    <span>{opt.label}</span>
                  </label>
                );
              })}
            </div>

            <div className="p-3 rounded-2xl glass-pill space-y-2">
              <p className="text-xs font-bold">Mesaj Yazabilen Roller</p>
              <div className="text-[11px] text-[var(--text-muted)]">
                Seçilmeyen roller sadece okuyabilir.
              </div>
              {ROLE_OPTIONS.map((opt) => {
                const canRead = chReadRoles.includes(opt.role);
                const checked = canRead && chWriteRoles.includes(opt.role);
                return (
                  <label
                    key={`w-${opt.role}`}
                    className={`flex items-center gap-2.5 text-xs font-medium py-1 ${
                      canRead ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={!canRead}
                      checked={checked}
                      onChange={() => toggleRoleInList(opt.role, chWriteRoles, setChWriteRoles)}
                      className="w-4 h-4 rounded accent-[var(--accent-color)]"
                    />
                    <span>{opt.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-2">
            {editingChannel && editingChannel.id !== 'ch-school-general' ? (
              <GlassButton
                type="button"
                size="sm"
                variant="danger"
                onClick={handleDeleteActiveChannel}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Kanalı Sil
              </GlassButton>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <GlassButton type="button" variant="ghost" onClick={() => setChannelModalOpen(false)}>
                Vazgeç
              </GlassButton>
              <GlassButton type="submit" variant="primary">
                {editingChannel ? 'Değişiklikleri Kaydet' : 'Kanalı Oluştur'}
              </GlassButton>
            </div>
          </div>
        </form>
      </GlassModal>

      {/* START 1-1 DIRECT CHAT MODAL */}
      <GlassModal
        open={directModalOpen}
        onClose={() => setDirectModalOpen(false)}
        title="Kişiye Doğrudan Mesaj Başlat"
        subtitle="Okul personel listesinden görüşmek istediğiniz kişiyi seçin"
      >
        <div className="space-y-3">
          <input
            type="text"
            value={directSearch}
            onChange={(e) => setDirectSearch(e.target.value)}
            placeholder="İsim veya görev ara..."
            className={inputClass}
          />
          <div className="max-h-72 overflow-y-auto space-y-1.5">
            {colleagues.map((person) => (
              <button
                key={person.id}
                type="button"
                onClick={async () => {
                  const chId = await openDirectChannel(person);
                  setDirectModalOpen(false);
                  setSearchParams({ channel: chId });
                  setMobileShowChat(true);
                }}
                className="w-full p-2.5 rounded-2xl glass-pill hover:bg-[var(--surface-hover)] flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] font-extrabold text-xs flex items-center justify-center shrink-0">
                    {person.avatarInitials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{person.name}</p>
                    <p className="text-[11px] text-[var(--text-secondary)] truncate">
                      {person.title} • {getRoleLabel(person.role, person.staffType)}
                    </p>
                  </div>
                </div>
                <GlassBadge variant="outline">Mesaj Yaz</GlassBadge>
              </button>
            ))}
          </div>
        </div>
      </GlassModal>
    </>
  );
};
