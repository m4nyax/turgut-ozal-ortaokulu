import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  Crown,
  LogOut,
  Shield,
  Wrench,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { GlassBadge, GlassButton } from '@/components/ui/GlassUI';
import { SolarEclipseToggle } from '@/components/ui/SolarEclipseToggle';
import { useApp } from '@/context/AppContext';
import { StaffType, UserRole } from '@/types';

const ROLE_CARDS: {
  role: UserRole;
  staffType?: StaffType;
  roleTitle: string;
  subtitle: string;
  description: string;
  badge: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    role: 'principal',
    roleTitle: 'Okul Müdürü',
    subtitle: 'Tam Yönetim & Yetki Merkezi',
    description:
      'Sınav Panosu & Kelebek Sistemi, personel & yetki yönetimi, duyurular, ders/nöbet programı, talepler, toplantılar ve güvenlik denetimi.',
    badge: 'Tam Yetki',
    icon: Crown,
  },
  {
    role: 'admin',
    roleTitle: 'Müdür Yardımcısı (İdare)',
    subtitle: 'Eğitim-Öğretim & Operasyon',
    description:
      'Sınav Panosu (tam senkron & A4 baskı), ders & nöbet programı, Bilsa içe aktarma, ikame atama, iş emri ve talep yönetimi.',
    badge: 'İdare',
    icon: Building2,
  },
  {
    role: 'teacher',
    roleTitle: 'Öğretmen',
    subtitle: 'Sınav, Ders, Nöbet & Zümre Görünümü',
    description:
      'Sınav gözetmenlik takvimi & müsaitlik bildirimi, ders programı, nöbet defteri onayı, QR yoklama, duyuru onayı ve talepler.',
    badge: 'Eğitim',
    icon: BookOpen,
  },
  {
    role: 'staff',
    staffType: 'memur',
    roleTitle: 'Memur',
    subtitle: 'İdari İşler & Evrak',
    description:
      'Görevler, evrak ve fotokopi akışı, okul içi rehber, duyurular ve resmi mesajlaşma kanalı.',
    badge: 'Destek',
    icon: Briefcase,
  },
  {
    role: 'staff',
    staffType: 'hizmetli',
    roleTitle: 'Hizmetli / Teknik Destek',
    subtitle: 'Bakım & Hijyen Operasyonu',
    description:
      'Atanan arıza/bakım iş emirleri, QR saha kapanış onayı, vardiya ve hızlı durum güncelleme.',
    badge: 'Operasyon',
    icon: Wrench,
  },
  {
    role: 'staff',
    staffType: 'guvenlik',
    roleTitle: 'Güvenlik Görevlisi',
    subtitle: 'Ana Kapı & Ziyaretçi Kontrolü',
    description:
      '2 saniye basılı tutmalı acil çağrı, ana kapı ziyaretçi giriş-çıkış kaydı ve QR geçiş doğrulama.',
    badge: 'Güvenlik',
    icon: Shield,
  },
];

export const RoleSelectScreen: React.FC = () => {
  const { selectAdminRole, cancelAdminRoleSelect } = useApp();
  const [selectingKey, setSelectingKey] = React.useState<string | null>(null);

  const handleSelect = React.useCallback(
    async (role: UserRole, staffType?: StaffType) => {
      if (selectingKey) return;
      const key = `${role}-${staffType || 'base'}`;
      setSelectingKey(key);
      try {
        await selectAdminRole(role, staffType);
      } finally {
        setSelectingKey(null);
      }
    },
    [selectingKey, selectAdminRole]
  );

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || selectingKey) return;
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < ROLE_CARDS.length) {
        const card = ROLE_CARDS[idx];
        void handleSelect(card.role, card.staffType);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelect, selectingKey]);

  return (
    <div className="min-h-[100dvh] app-canvas flex flex-col justify-between safe-top safe-bottom px-4 py-6 sm:py-10">
      <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BrandLogo variant="tile" size="sm" />
          <GlassBadge variant="lime">Yönetici Oturumu</GlassBadge>
        </div>
        <div className="flex items-center gap-2.5">
          <SolarEclipseToggle size="sm" />
          <GlassButton size="sm" variant="outline" onClick={cancelAdminRoleSelect}>
            <LogOut className="w-3.5 h-3.5" />
            Çıkış
          </GlassButton>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-5xl mx-auto my-8 space-y-6"
      >
        <div className="text-center max-w-xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--accent-ink)] mb-2">
            SİSTEM YÖNETİCİSİ • GÖREV GÖRÜNÜMÜ SEÇİMİ
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.025em] text-[var(--text-primary)]">
            Hangi Rol ile Giriş Yapmak İstersiniz?
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">
            Canlı okul sistemine bağlı olarak seçtiğiniz görev görünümüyle devam edin.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ROLE_CARDS.map((card, index) => {
            const Icon = card.icon;
            const key = `${card.role}-${card.staffType || 'base'}`;
            const isBusy = selectingKey === key;
            return (
              <motion.button
                key={key}
                type="button"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: index * 0.04,
                  duration: 0.26,
                  ease: [0.22, 1, 0.36, 1],
                }}
                disabled={Boolean(selectingKey)}
                onClick={() => handleSelect(card.role, card.staffType)}
                className="group glass-panel interactive-surface elite-focus rounded-3xl p-5 text-left hover:border-[var(--accent-color)] cursor-pointer flex flex-col justify-between gap-4 disabled:opacity-60 disabled:cursor-wait"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <div className="w-11 h-11 rounded-2xl glass-pill group-hover:bg-[var(--accent-color)] group-hover:text-[var(--accent-contrast)] group-hover:border-[var(--accent-color)] flex items-center justify-center transition-colors duration-200">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <GlassBadge variant="outline">{card.badge}</GlassBadge>
                      <kbd className="hidden lg:inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-glass)] font-mono text-[10px] font-bold text-[var(--text-muted)]">
                        {index + 1}
                      </kbd>
                    </div>
                  </div>

                  <h2 className="text-base font-extrabold tracking-tight text-[var(--text-primary)]">
                    {card.roleTitle}
                  </h2>
                  <p className="text-xs font-medium text-[var(--text-secondary)] mt-0.5">
                    {card.subtitle}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-2.5 leading-relaxed">
                    {card.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-[var(--border-glass)] flex items-center justify-between text-xs font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-ink)] transition-colors">
                  <span>{isBusy ? 'Yükleniyor...' : 'Bu Rol ile Gir'}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </motion.button>
            );
          })}
        </div>
      </motion.div>

      <div className="text-center text-[11px] text-[var(--text-muted)]">
        Turgut Özal Ortaokulu • Pursaklar, Ankara
      </div>
    </div>
  );
};
