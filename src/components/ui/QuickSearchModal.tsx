import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  ExternalLink,
  FileText,
  FolderKanban,
  Globe,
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

interface SearchEntry {
  key: string;
  title: string;
  subtitle?: string;
  to: string;
  external?: boolean;
  icon: React.FC<{ className?: string }>;
  section: 'record' | 'page';
}

export const QuickSearchModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { state, currentUser } = useApp();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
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
      { to: '/', label: 'Genel Bakış', icon: LayoutDashboard, external: false },
      { to: '/announcements', label: 'Duyurular & Anketler', icon: Megaphone, external: false },
      { to: '/messages', label: 'Mesajlar', icon: MessageSquare, external: false },
      { to: '/directory', label: 'Okul İçi Rehber', icon: Users, external: false },
      ...(isAcademic
        ? [
            {
              to: '/exams',
              label: currentUser?.role === 'teacher' ? 'Sınav Görevlerim' : 'Sınav Panosu',
              icon: ClipboardCheck,
              external: false,
            },
          ]
        : []),
      { to: '/schedule', label: 'Ders Programı & Nöbet', icon: CalendarDays, external: false },
      ...(isAcademic
        ? [
            { to: '/students', label: 'Öğrenci, LGS & Servis', icon: GraduationCap, external: false },
            { to: '/classroom-tools', label: 'Ders Araçları & Seçmeli', icon: ClipboardList, external: false },
            { to: '/pdr', label: 'PDR & Rehberlik', icon: Lock, external: false },
            { to: '/ek-ders', label: 'Ek Ders & KBS Puantaj', icon: Calculator, external: false },
          ]
        : []),
      { to: '/campus', label: 'Mekan & Temiz Sınıflar', icon: Building2, external: false },
      { to: '/compliance', label: 'Denetim, İSG & Demirbaş', icon: ShieldCheck, external: false },
      { to: '/library', label: 'Okul Kütüphanesi', icon: BookOpen, external: false },
      { to: '/special-ed', label: 'Anasınıfı & Özel Eğitim', icon: HeartHandshake, external: false },
      { to: '/committees', label: 'Kurul, Kulüp & Projeler', icon: FolderKanban, external: false },
      { to: '/appointments', label: 'Veli Randevu Takvimi', icon: CalendarClock, external: false },
      { to: '/tasks', label: 'Arıza & İş Emirleri', icon: Wrench, external: false },
      { to: '/requests', label: 'Talep, Evrak & Şablon', icon: FileText, external: false },
      { to: '/meetings', label: 'Zümre & Toplantılar', icon: ClipboardList, external: false },
      { to: '/safety', label: 'Güvenlik & Ziyaretçi', icon: ShieldAlert, external: false },
      ...(canStaffManage
        ? [{ to: '/admin', label: 'Yetki, Zil & Denetim', icon: ShieldCheck, external: false }]
        : []),
      { to: '/settings', label: 'Ayarlar', icon: Settings, external: false },
      { to: '/pano', label: 'Canlı Dijital TV Pano', icon: Tv, external: true },
      { to: '/veli', label: 'Veli Bilgilendirme Portalı', icon: Globe, external: true },
    ],
    [canStaffManage, isAcademic, currentUser?.role]
  );

  const q = query.trim().toLocaleLowerCase('tr-TR');

  const matchedPages = useMemo<SearchEntry[]>(
    () =>
      (q ? pages.filter((p) => p.label.toLocaleLowerCase('tr-TR').includes(q)) : pages).map((p) => ({
        key: `page-${p.to}`,
        title: p.label,
        to: p.to,
        external: p.external,
        icon: p.icon,
        section: 'page',
      })),
    [pages, q]
  );

  const matchedRecords = useMemo<SearchEntry[]>(() => {
    if (!q || !currentUser) return [];
    const out: SearchEntry[] = [];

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
            icon: Users,
            section: 'record',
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
            icon: GraduationCap,
            section: 'record',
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
            icon: ClipboardCheck,
            section: 'record',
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
            icon: Building2,
            section: 'record',
          });
        }
      });
    }

    state.libraryBooks.forEach((b) => {
      if (
        b.title.toLocaleLowerCase('tr-TR').includes(q) ||
        b.author.toLocaleLowerCase('tr-TR').includes(q) ||
        b.isbn.toLocaleLowerCase('tr-TR').includes(q)
      ) {
        out.push({
          key: `bk-${b.id}`,
          title: b.title,
          subtitle: `Kütüphane • ${b.author} (Raf ${b.shelf})`,
          to: '/library',
          icon: BookOpen,
          section: 'record',
        });
      }
    });

    state.facilities.forEach((f) => {
      if (f.name.toLocaleLowerCase('tr-TR').includes(q)) {
        out.push({
          key: `fac-${f.id}`,
          title: f.name,
          subtitle: `Ortak Mekan • ${f.floor} (${f.capacity} Kişilik)`,
          to: '/campus',
          icon: Building2,
          section: 'record',
        });
      }
    });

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
          icon: Megaphone,
          section: 'record',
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
          icon: Wrench,
          section: 'record',
        });
      }
    });

    return out.slice(0, 12);
  }, [q, state, isAcademic, currentUser]);

  const flatEntries = useMemo(
    () => [...matchedRecords, ...matchedPages],
    [matchedRecords, matchedPages]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const openEntry = (entry: SearchEntry) => {
    onClose();
    if (entry.external) {
      window.open(entry.to, '_blank', 'noopener,noreferrer');
    } else {
      navigate(entry.to);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[95] flex items-start justify-center pt-12 sm:pt-20 px-3 sm:px-4">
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
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActiveIndex((prev) =>
                      flatEntries.length ? (prev + 1) % flatEntries.length : 0
                    );
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActiveIndex((prev) =>
                      flatEntries.length
                        ? (prev - 1 + flatEntries.length) % flatEntries.length
                        : 0
                    );
                  } else if (e.key === 'Enter') {
                    const target = flatEntries[activeIndex] || flatEntries[0];
                    if (target) {
                      e.preventDefault();
                      openEntry(target);
                    }
                  }
                }}
                placeholder="Öğretmen, öğrenci, kitap, mekan, sınav veya sayfa ara..."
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

            <div className="max-h-[62dvh] overflow-y-auto p-2.5 space-y-3">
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
                      {matchedRecords.map((item, idx) => {
                        const Icon = item.icon;
                        const isSelected = idx === activeIndex;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() => openEntry(item)}
                            className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl text-left active:scale-[0.99] cursor-pointer transition-all ${
                              isSelected
                                ? 'bg-[var(--accent-soft)] border border-[var(--accent-border)]'
                                : 'hover:bg-[var(--surface-hover)] border border-transparent'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-8 h-8 rounded-xl glass-pill flex items-center justify-center shrink-0">
                                <Icon className="w-4 h-4 text-[var(--accent-ink)]" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-bold truncate">{item.title}</p>
                                {item.subtitle && (
                                  <p className="text-[11px] text-[var(--text-secondary)] truncate">
                                    {item.subtitle}
                                  </p>
                                )}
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
                    {matchedPages.map((p, idx) => {
                      const flatIdx = matchedRecords.length + idx;
                      const isSelected = flatIdx === activeIndex;
                      const PageIcon = p.icon;
                      return (
                        <button
                          key={p.key}
                          type="button"
                          onMouseEnter={() => setActiveIndex(flatIdx)}
                          onClick={() => openEntry(p)}
                          className={`min-h-[44px] flex items-center justify-between gap-2.5 px-3 py-2 rounded-2xl text-xs font-medium text-left active:scale-[0.98] cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-[var(--accent-soft)] border border-[var(--accent-border)] font-bold'
                              : 'hover:bg-[var(--surface-hover)] border border-transparent'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span className="w-7 h-7 rounded-xl glass-pill flex items-center justify-center shrink-0">
                              <PageIcon className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                            </span>
                            <span className="truncate">{p.title}</span>
                          </span>
                          {p.external ? (
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                          ) : (
                            <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden sm:flex items-center justify-between gap-3 px-4 py-2.5 border-t border-[var(--border-glass)] bg-[var(--surface-subtle)] text-[10px] text-[var(--text-muted)]">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded bg-[var(--surface-hover)] font-mono text-[9px] text-[var(--text-primary)]">↑↓</kbd>
                  Gezin
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded bg-[var(--surface-hover)] font-mono text-[9px] text-[var(--text-primary)]">↵</kbd>
                  Aç
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded bg-[var(--surface-hover)] font-mono text-[9px] text-[var(--text-primary)]">G</kbd>
                  <kbd className="px-1.5 py-0.5 rounded bg-[var(--surface-hover)] font-mono text-[9px] text-[var(--text-primary)]">D/S/P/M</kbd>
                  Hızlı Geçiş
                </span>
              </div>
              <span className="inline-flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 rounded bg-[var(--surface-hover)] font-mono text-[9px] text-[var(--text-primary)]">Esc</kbd>
                Kapat
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
