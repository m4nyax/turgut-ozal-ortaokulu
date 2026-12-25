import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  LogOut,
  Moon,
  Shield,
  ShieldCheck,
  Sun,
  Wrench,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { GlassBadge, GlassButton } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';

const ROLE_CARDS = [
  {
    userId: 'u-principal',
    roleTitle: 'Okul Müdürü',
    subtitle: 'Ahmet Kaya • Tam Yönetim Yetkisi',
    description:
      'Tüm modüller, acil duyuru yayınlama, okundu analizi, talep onaylama, ikame atama ve güvenlik denetim kayıtları.',
    badge: 'Tam Yetki',
    icon: ShieldCheck,
  },
  {
    userId: 'u-admin-1',
    roleTitle: 'Müdür Yardımcısı (İdare)',
    subtitle: 'Selma Demir • Eğitim-Öğretim & Operasyon',
    description:
      'Ders programı, nöbet çizelgesi, tek tıkla boş ders ikamesi, iş emri atama ve talep sonuçlandırma.',
    badge: 'İdare',
    icon: Building2,
  },
  {
    userId: 'u-teacher-1',
    roleTitle: 'Öğretmen',
    subtitle: 'Elif Şahin • Türkçe Öğretmeni',
    description:
      'Kişisel ders programı, nöbet yeri, duyuru okundu onayı, arıza bildirimi, izin/fotokopi talebi ve zümre toplantıları.',
    badge: 'Eğitim',
    icon: BookOpen,
  },
  {
    userId: 'u-staff-memur-1',
    roleTitle: 'Memur',
    subtitle: 'İsmail Polat • İdari İşler & Evrak',
    description:
      'Bana atanan görevler, evrak ve fotokopi akışı, duyurular, okul içi rehber ve resmi mesajlaşma.',
    badge: 'Destek',
    icon: Briefcase,
  },
  {
    userId: 'u-staff-hizmetli-1',
    roleTitle: 'Hizmetli / Teknik Destek',
    subtitle: 'Ramazan Tekin • Bakım & Hijyen',
    description:
      'Atanan arıza/temizlik iş emirleri, durum güncelleme (Sürüyor → Çözüldü) ve kapanış notu ekleme.',
    badge: 'Operasyon',
    icon: Wrench,
  },
  {
    userId: 'u-staff-guvenlik-1',
    roleTitle: 'Güvenlik Görevlisi',
    subtitle: 'Mustafa Yalçın • Ana Kapı & Devriye',
    description:
      '2 saniye basılı tutmalı acil güvenlik çağrısı, vardiya bilgisi, aktif uyarı müdahalesi ve duyurular.',
    badge: 'Güvenlik',
    icon: Shield,
  },
];

export const RoleSelectScreen: React.FC = () => {
  const { selectAdminRole, cancelAdminRoleSelect, resolvedTheme, cycleTheme } = useApp();

  return (
    <div className="min-h-screen app-canvas flex flex-col justify-between safe-top safe-bottom px-4 py-6 sm:py-10">
      {/* Top Bar */}
      <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BrandLogo variant="mark" size="sm" />
          <GlassBadge variant="lime">Yönetici Oturumu Doğrulandı</GlassBadge>
        </div>
        <div className="flex items-center gap-2">
          <GlassButton
            size="sm"
            variant="secondary"
            onClick={cycleTheme}
            aria-label="Tema Değiştir"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5" />
            )}
          </GlassButton>
          <GlassButton size="sm" variant="outline" onClick={cancelAdminRoleSelect}>
            <LogOut className="w-3.5 h-3.5" />
            Çıkış
          </GlassButton>
        </div>
      </div>

      {/* Main Content */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-5xl mx-auto my-8 space-y-6"
      >
        <div className="text-center max-w-xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--accent-ink)] mb-2">
            SİSTEM ADMİNİ • ROL SEÇİM EKRANI
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Hangi Rol ile Devam Etmek İstersiniz?
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">
            Giriş yapmak istediğiniz rolü seçin. Oturum içinde üst menüden dilediğiniz zaman farklı
            bir role geçiş yapabilirsiniz.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ROLE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.userId}
                type="button"
                onClick={() => selectAdminRole(card.userId)}
                className="group glass-panel rounded-3xl p-5 text-left hover:border-[#CCFF00] transition-all duration-200 cursor-pointer flex flex-col justify-between gap-4 hover:shadow-[0_0_28px_rgba(204,255,0,0.16)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <div className="w-11 h-11 rounded-2xl glass-pill group-hover:bg-[#CCFF00] group-hover:text-[#0A0A0A] group-hover:border-[#CCFF00] flex items-center justify-center transition-colors">
                      <Icon className="w-5 h-5" />
                    </div>
                    <GlassBadge variant="outline">{card.badge}</GlassBadge>
                  </div>

                  <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                    {card.roleTitle}
                  </h2>
                  <p className="text-xs font-medium text-[var(--text-secondary)] mt-0.5">
                    {card.subtitle}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-2.5 leading-relaxed">
                    {card.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-[var(--border-glass)] flex items-center justify-between text-xs font-bold text-[var(--text-primary)] group-hover:text-[#CCFF00] transition-colors">
                  <span>Bu Rol ile Giriş Yap</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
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
