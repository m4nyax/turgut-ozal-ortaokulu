import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Calculator,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FileText,
  FolderKanban,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  Lock,
  Megaphone,
  MessageSquare,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Tv,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { getUserBranches, hasPermission } from '@/utils/rbac';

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
  const isAcademic =
    currentUser?.role === 'principal' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'teacher';

  const pages = useMemo(
    () => [
      { to: '/', label: 'Genel Bakış', icon: LayoutDashboard },
      { to: '/announcements', label: 'Duyurular & Anketler', icon: Megaphone },
      { to: '/pano', label: 'Canlı Dijital TV Pano', icon: Tv },
      ...(isAcademic
        ? [{ to: '/exams', label: currentUser?.role === 'teacher' ? 'Sınav Görevlerim' : 'Sınav Panosu', icon: ClipboardCheck }]
        : []),
      { to: '/schedule', label: 'Ders Programı & Nöbet', icon: CalendarDays },
      ...(isAcademic
        ? [
            { to: '/students', label: 'Öğrenci, LGS & Servis', icon: GraduationCap },
            { to: '/pdr', label: 'PDR & Rehberlik', icon: Lock },
            { to: '/ek-ders', label: 'Ek Ders & KBS Puantaj', icon: Calculator },
          ]
        : []),
      { to: '/campus', label: 'Mekan & Temiz Sınıflar', icon: Building2 },
      { to: '/library', label: 'Okul Kütüphanesi', icon: BookOpen },
      { to: '/special-ed', label: 'Anasınıfı & Özel Eğitim', icon: HeartHandshake },
      { to: '/committees', label: 'Kurul, Kulüp & Projeler', icon: FolderKanban },
      { to: '/appointments', label: 'Veli Randevu Takvimi', icon: CalendarClock },
      { to: '/tasks', label: 'Arıza & İş Emirleri', icon: Wrench },
      { to: '/requests', label: 'Talep, Evrak & Şablon', icon: FileText },
      { to: '/meetings', label: 'Zümre & Toplantılar', icon: ClipboardList },
      { to: '/safety', label: 'Güvenlik & Ziyaretçi', icon: ShieldAlert },
      { to: '/directory', label: 'Okul İçi Rehber', icon: Users },
      { to: '/messages', label: 'Mesajlar', icon: MessageSquare },
      ...(canStaffManage
        ? [{ to: '/admin', label: 'Yetki, Zil & Denetim', icon: ShieldCheck }]
        : []),
      { to: '/settings', label: 'Ayarlar', icon: Settings },
    ],
    [canStaffManage, isAcademic, currentUser?.role]
  );

  const q = query.trim().toLocaleLowerCase('tr-TR');

  const matchedPages = useMemo(
    () => (q ? pages.filter((p) => p.label.toLocaleLowerCase('tr-TR').includes(q)) : pages),
    [pages, q]
  );

  const matchedRecords = useMemo(() => {
    if (!q || !currentUser) return [];
    const out: {
      key: string;
      title: string;
      subtitle: string;
      to: string;
      kind: 'user' | 'exam' | 'room' | 'announcement' | 'task' | 'student';
    }[] = [];

    state.users
      .filter((u) => u.active && u.role !== 'parent')
      .forEach((u) => {
        const branchesText = getUserBranches(u).join(' • ');
        if (
          u.name.toLocaleLowerCase('tr-TR').includes(q) ||
          u.title.toLocaleLowerCase('tr-TR').includes(q) ||
          branchesText.toLocaleLowerCase('tr-TR').includes(q)
        ) {
          out.push({
            key: `u-${u.id}`,
            title: u.name,
            subtitle: `${u.title}${branchesText ? ` • ${branchesText}` : ''}`,
            to: '/directory',
            kind: 'user',
          });
        }
      });

    if (isAcademic) {
      (state.students || []).forEach((s) => {
        if (
          s.fullName.toLocaleLowerCase('tr-TR').includes(q) ||
          s.studentNo.toLocaleLowerCase('tr-TR').includes(q) ||
          s.className.toLocaleLowerCase('tr-TR').includes(q)
        ) {
          out.push({
            key: `stu-${s.id}`,
            title: `${s.fullName} (No: ${s.studentNo})`,
            subtitle: `Öğrenci • ${s.className} Şubesi`,
            to: '/students',
            kind: 'student',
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
          const cap = Math.max(1, (Number(r.rows) || 1) * (Number(r.cols) || 1));
          out.push({
            key: `er-${r.id}`,
            title: r.name,
            subtitle: `${r.floor} • Sınav Kapasitesi: ${cap}`,
            to: '/exams',
            kind: 'room',
          });
        }
      });
    }

    state.announcements.forEach((a) => {
      if (
        a.audience === 'admin' &&
        currentUser.role !== 'principal' &&
        currentUser.role !== 'admin'
      ) {
        return;
      }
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

    state.workOrders.forEach((w) => {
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
  }, [q, state, isAcademic, currentUser]);

  const iconFor = (kind: string) => {
    if (kind === 'user') return Users;
    if (kind === 'student') return GraduationCap;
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
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 w-full max-w-xl glass-panel-strong rounded-3xl overflow-hidden"
          >
            <div className="relative flex items-center gap-2.5 px-4 py-3.5 border-b border-[var(--border-glass)]">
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
                placeholder="Öğretmen, öğrenci, sınav dersi, salon veya sayfa ara..."
                className="w-full pr-11 bg-transparent text-base sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={query ? () => setQuery('') : onClose}
                aria-label={query ? 'Metni Temizle' : 'Aramayı Kapat'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-2xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[65dvh] overflow-y-auto p-2.5 space-y-3">
              {q && (
                <div>
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Bulunan Kayıtlar ({matchedRecords.length})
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
                            className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-left hover:bg-[var(--surface-hover)] active:scale-[0.99] cursor-pointer transition-all"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center shrink-0">
                                <Icon className="w-4 h-4 text-[var(--accent-ink)]" />
                              </span>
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
                    {matchedPages.map((p) => {
                      const PageIcon = p.icon;
                      return (
                        <button
                          key={p.to}
                          type="button"
                          onClick={() => {
                            onClose();
                            navigate(p.to);
                          }}
                          className="min-h-[44px] flex items-center justify-between gap-2.5 px-3 py-2 rounded-2xl text-xs font-medium text-left hover:bg-[var(--surface-hover)] active:scale-[0.98] cursor-pointer transition-all"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span className="w-7 h-7 rounded-xl glass-pill flex items-center justify-center shrink-0">
                              <PageIcon className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                            </span>
                            <span className="truncate">{p.label}</span>
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                        </button>
                      );
                    })}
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
