import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Building2,
  ClipboardCheck,
  Megaphone,
  Search,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { hasPermission } from '@/utils/rbac';

export const QuickSearchModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { state, currentUser } = useApp();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, onClose]);

  const canStaffManage = currentUser
    ? hasPermission(currentUser, 'staff_manage', state.rolePermissions)
    : false;

  const pages = useMemo(
    () => [
      { to: '/', label: 'Genel Bakış (Ana Sayfa)' },
      { to: '/exams', label: 'Sınav Panosu & Sınav Görevlerim' },
      { to: '/schedule', label: 'Ders Programı, Nöbet & DYK' },
      { to: '/announcements', label: 'Duyurular & Okundu Takibi' },
      { to: '/tasks', label: 'Arıza & Bakım İş Emirleri' },
      { to: '/requests', label: 'Talep ve Evrak Akışı' },
      { to: '/meetings', label: 'Zümre & Kurul Toplantıları' },
      { to: '/safety', label: 'Acil Güvenlik & Ziyaretçi Kaydı' },
      { to: '/directory', label: 'Okul İçi Rehber' },
      { to: '/messages', label: 'Resmi Mesajlaşma' },
      ...(canStaffManage ? [{ to: '/admin', label: 'Personel, Rol & Zil Saatleri' }] : []),
      { to: '/settings', label: 'Ayarlar, Şifre & PWA Kurulumu' },
    ],
    [canStaffManage]
  );

  const q = query.trim().toLocaleLowerCase('tr-TR');

  const matchedPages = useMemo(
    () => (q ? pages.filter((p) => p.label.toLocaleLowerCase('tr-TR').includes(q)) : pages),
    [pages, q]
  );

  const matchedRecords = useMemo(() => {
    if (!q) return [];
    const out: {
      key: string;
      title: string;
      subtitle: string;
      to: string;
      kind: 'user' | 'exam' | 'room' | 'announcement' | 'task';
    }[] = [];

    state.users
      .filter((u) => u.active && u.role !== 'parent')
      .forEach((u) => {
        if (
          u.name.toLocaleLowerCase('tr-TR').includes(q) ||
          u.title.toLocaleLowerCase('tr-TR').includes(q) ||
          (u.branch && u.branch.toLocaleLowerCase('tr-TR').includes(q))
        ) {
          out.push({
            key: `u-${u.id}`,
            title: u.name,
            subtitle: `${u.title}${u.branch ? ` • ${u.branch}` : ''}`,
            to: '/directory',
            kind: 'user',
          });
        }
      });

    state.examPanel.courses.forEach((c) => {
      if (
        c.name.toLocaleLowerCase('tr-TR').includes(q) ||
        (c.code && c.code.toLocaleLowerCase('tr-TR').includes(q)) ||
        (c.grade && c.grade.toLocaleLowerCase('tr-TR').includes(q))
      ) {
        out.push({
          key: `ec-${c.id}`,
          title: `${c.code ? `${c.code} — ` : ''}${c.name}`,
          subtitle: `${c.grade || 'Sınav Dersi'} • ${c.studentCount} öğrenci`,
          to: '/exams',
          kind: 'exam',
        });
      }
    });

    state.examPanel.rooms.forEach((r) => {
      if (r.name.toLocaleLowerCase('tr-TR').includes(q)) {
        out.push({
          key: `er-${r.id}`,
          title: r.name,
          subtitle: `${r.floor} • Sınav Kapasitesi: ${r.examCapacity}`,
          to: '/exams',
          kind: 'room',
        });
      }
    });

    state.announcements.slice(0, 20).forEach((a) => {
      if (a.title.toLocaleLowerCase('tr-TR').includes(q)) {
        out.push({
          key: `ann-${a.id}`,
          title: a.title,
          subtitle: `Duyuru • ${a.authorName}`,
          to: '/announcements',
          kind: 'announcement',
        });
      }
    });

    state.workOrders.slice(0, 20).forEach((w) => {
      if (
        w.title.toLocaleLowerCase('tr-TR').includes(q) ||
        w.location.toLocaleLowerCase('tr-TR').includes(q)
      ) {
        out.push({
          key: `wo-${w.id}`,
          title: w.title,
          subtitle: `İş Emri (${w.status}) • ${w.location}`,
          to: '/tasks',
          kind: 'task',
        });
      }
    });

    return out.slice(0, 12);
  }, [q, state]);

  const iconFor = (kind: string) => {
    if (kind === 'user') return Users;
    if (kind === 'exam') return BookOpen;
    if (kind === 'room') return Building2;
    if (kind === 'announcement') return Megaphone;
    if (kind === 'task') return Wrench;
    return ClipboardCheck;
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-20 px-3 sm:px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 w-full max-w-xl glass-panel-strong rounded-3xl overflow-hidden"
          >
            <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-[var(--border-glass)]">
              <Search className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    onClose();
                  } else if (e.key === 'Enter') {
                    const firstTarget = matchedRecords[0]?.to || matchedPages[0]?.to;
                    if (firstTarget) {
                      e.preventDefault();
                      onClose();
                      navigate(firstTarget);
                    }
                  }
                }}
                placeholder="Öğretmen, sınav dersi, salon, duyuru veya sayfa ara..."
                className="w-full bg-transparent text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Aramayı Kapat"
                className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[65dvh] overflow-y-auto p-2.5 space-y-3">
              {q && (
                <div>
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Kayıtlar ({matchedRecords.length})
                  </div>
                  {matchedRecords.length === 0 ? (
                    <p className="px-3 py-2 text-xs text-[var(--text-secondary)]">
                      Eşleşen kayıt bulunamadı.
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {matchedRecords.map((item) => {
                        const Icon = iconFor(item.kind);
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => {
                              onClose();
                              navigate(item.to);
                            }}
                            className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-left hover:bg-[var(--surface-hover)] cursor-pointer transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Icon className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                              <div className="min-w-0">
                                <p className="text-xs font-bold truncate">{item.title}</p>
                                <p className="text-[11px] text-[var(--text-secondary)] truncate">
                                  {item.subtitle}
                                </p>
                              </div>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {matchedPages.length > 0 && (
                <div>
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Hızlı Sayfa Geçişi
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {matchedPages.map((p) => (
                      <button
                        key={p.to}
                        type="button"
                        onClick={() => {
                          onClose();
                          navigate(p.to);
                        }}
                        className="flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium text-left hover:bg-[var(--surface-hover)] cursor-pointer transition-colors"
                      >
                        <span className="truncate">{p.label}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
