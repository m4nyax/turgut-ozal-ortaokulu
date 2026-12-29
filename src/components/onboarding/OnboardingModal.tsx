import React, { useEffect, useState } from 'react';
import {
  BellRing,
  Building2,
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  LayoutDashboard,
  Palette,
  QrCode,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { GlassBadge, GlassButton, GlassModal } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';

interface TutorialStep {
  title: string;
  badge: string;
  description: string;
  highlights: string[];
  icon: React.FC<{ className?: string }>;
  accentClass: string;
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    title: 'Genel Bakış & Canlı Çift Devre Takibi',
    badge: 'Ana Ekran',
    description:
      'Sabahçı (07:50–13:30) ve Öğleci (13:40–19:20) devre akışını, günün nöbetlerini, beklenen veli randevularını ve hızlı anketleri tek ekranda görürsünüz.',
    highlights: [
      'Canlı Çift Devre zaman çizelgesinde kaçıncı derste olunduğu anlık ilerler.',
      'Sol menüde en sık kullandığınız ekranları yıldızlayarak “Sık Kullanılanlar”a sabitleyebilirsiniz.',
    ],
    icon: LayoutDashboard,
    accentClass: 'bg-[var(--accent-color)] text-[var(--accent-contrast)]',
  },
  {
    title: 'Sınav Panosu, Kelebek & LGS Analizi',
    badge: 'Akademik & Sınav',
    description:
      'Ortak yazılı gözetmenlik görevlerinizi, A4 Kelebek oturma düzenlerini ve 8. sınıf LGS deneme net grafiklerini tek merkezden yönetin.',
    highlights: [
      '“Takvime Ekle” ile tüm sınav görevlerinizi telefon takviminize 30 dk hatırlatmalı kaydedebilirsiniz.',
      'LGS Deneme sekmesinde 6 dersin şube ortalamaları ve DYK destek önerileri otomatik hesaplanır.',
    ],
    icon: ClipboardCheck,
    accentClass: 'bg-sky-500 text-white',
  },
  {
    title: 'Ders Programı, Nöbet & 10 Saniyede Yoklama',
    badge: 'Ders & Nöbet',
    description:
      'Haftalık ders programınızı, nöbet defterinizi, DYK kurslarınızı ve aylık Ek Ders / KBS puantajınızı anlık takip edin.',
    highlights: [
      'Hızlı Yoklama açıldığında tüm sınıf “Var” gelir; sadece gelmeyen öğrenciye dokunup 10 saniyede kaydedersiniz.',
      'Ek Ders ekranından aylık Gündüz, Nöbet, DYK ve İkame dağılımını grafikle görüp KBS Excel indirebilirsiniz.',
    ],
    icon: CalendarDays,
    accentClass: 'bg-emerald-500 text-white',
  },
  {
    title: 'Mekan, Temiz Sınıflar & Okul Kütüphanesi',
    badge: 'Okul Yaşamı',
    description:
      'Fen Lab, Bilişim Sınıfı ve Çok Amaçlı Salon rezervasyonları; haftalık Temiz Sınıflar podyumu ve QR destekli kütüphane ödünç takibi elinizin altında.',
    highlights: [
      'Sabahçı ve Öğleci devreleri için 10 saniyede yıldız verip haftanın temiz sınıf sertifikasını yazdırabilirsiniz.',
      'Okul Kütüphanesi 14 günlük ödünç süresini ve en çok okuyan sınıfları otomatik izler.',
    ],
    icon: Building2,
    accentClass: 'bg-teal-500 text-white',
  },
  {
    title: 'Veli Randevu, Veli Portalı & Canlı TV Pano',
    badge: 'Harici Ekranlar',
    description:
      'Veli görüşme saatlerinizi paylaşın; onaylanan randevular gününde Ana Kapı Güvenlik ekranında otomatik görünsün.',
    highlights: [
      'Şifresiz Veli Portalı (/veli) ve Koridor Dijital TV Panosu (/pano) menü altından yeni sekmede açılır.',
      'PDR & Rehberlik yönlendirmeleri sunucu düzeyinde yüksek KVKK gizliliği ile korunur.',
    ],
    icon: CalendarClock,
    accentClass: 'bg-indigo-500 text-white',
  },
  {
    title: 'QR Kod Saha Onayı & Yeni Nesil Mesajlaşma',
    badge: 'QR & İletişim',
    description:
      'Üst bardaki QR butonuyla nöbet, toplantı, sınav zarfı ve ziyaretçi işlemlerini saniyede onaylayın; okul kanallarında hızlıca yazışın.',
    highlights: [
      'Mesajlara basılı tutarak Yanıtla, Kopyala veya ilk 30 saniye içinde “Düzelt / Sil” yapabilirsiniz.',
      'Kamera açılamayan durumlarda 6 haneli doğrulama kodunu tek tıkla kopyalayıp elle girebilirsiniz.',
    ],
    icon: QrCode,
    accentClass: 'bg-violet-500 text-white',
  },
  {
    title: 'Acil Güvenlik (SOS) & 8 Renk OLED Tema',
    badge: 'Güvenlik & Tema',
    description:
      'Acil bir durumda Güvenlik ekranındaki kırmızı SOS butonuna 2 saniye basılı tutarak tüm idare ve güvenliğe anlık sesli çağrı gönderin.',
    highlights: [
      'Ayarlar > Görünüm bölümünden gerçek OLED Siyah / Açık temayı ve 8 vurgu renginden dilediğinizi seçebilirsiniz.',
      'Bu rehbere istediğiniz zaman Ayarlar veya mobil Menü çekmecesinden yeniden ulaşabilirsiniz.',
    ],
    icon: ShieldAlert,
    accentClass: 'bg-[#FF3B30] text-white',
  },
];

export const OnboardingModal: React.FC = () => {
  const {
    currentUser,
    pendingAdminRoleSelect,
    preferences,
    onboardingOpen,
    pwaModalOpen,
    setOnboardingOpen,
    updatePreferences,
  } = useApp();

  const [stepIndex, setStepIndex] = useState(-1); // -1 = Welcome prompt ("Tanımak ister misiniz?")

  useEffect(() => {
    if (
      currentUser &&
      !pendingAdminRoleSelect &&
      !preferences.onboardingCompleted &&
      !onboardingOpen &&
      !pwaModalOpen
    ) {
      setStepIndex(-1);
      setOnboardingOpen(true);
    }
  }, [
    currentUser,
    pendingAdminRoleSelect,
    preferences.onboardingCompleted,
    onboardingOpen,
    pwaModalOpen,
    setOnboardingOpen,
  ]);

  const handleCloseOrSkip = () => {
    setOnboardingOpen(false);
    updatePreferences({ onboardingCompleted: true });
    setStepIndex(0);
  };

  const handleOpenFromSettings = stepIndex >= 0;
  const activeStep = stepIndex >= 0 ? TUTORIAL_STEPS[stepIndex] : null;

  return (
    <GlassModal
      open={onboardingOpen && Boolean(currentUser) && !pendingAdminRoleSelect && !pwaModalOpen}
      onClose={handleCloseOrSkip}
      zIndexClass="z-[80]"
      title={stepIndex === -1 ? 'Hoş Geldiniz' : 'Uygulama Kullanım Rehberi'}
      subtitle={
        stepIndex === -1
          ? 'Turgut Özal Ortaokulu Dijital Yönetim ve İletişim Sistemi'
          : `Adım ${stepIndex + 1} / ${TUTORIAL_STEPS.length}`
      }
      maxWidth="max-w-lg"
    >
      {stepIndex === -1 ? (
        <div className="space-y-5 text-center py-2">
          <div className="flex justify-center">
            <BrandLogo variant="tile" size="lg" />
          </div>

          <div className="space-y-1.5">
            <h4 className="text-lg font-extrabold text-[var(--text-primary)]">
              Uygulamayı hızlıca tanımak ister misiniz?
            </h4>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
              Çift devre takibi, sınav görevleri, 10 saniyede yoklama, kütüphane, veli randevusu, QR onay ve acil güvenlik özelliklerini 7 kısa kartla hemen keşfedin.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 text-left">
            {[
              { icon: ClipboardCheck, label: 'Sınav & Takvim' },
              { icon: QrCode, label: 'QR Saha Onayı' },
              { icon: Palette, label: '8 Renk & OLED' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="p-3 rounded-2xl glass-pill flex flex-col items-center text-center gap-1.5"
                >
                  <Icon className="w-4 h-4 text-[var(--accent-ink)]" />
                  <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
            <GlassButton variant="ghost" onClick={handleCloseOrSkip}>
              Şimdilik Atla
            </GlassButton>
            <GlassButton variant="primary" size="lg" onClick={() => setStepIndex(0)}>
              <Sparkles className="w-4 h-4" />
              Evet, Hızlıca Tanıyalım
            </GlassButton>
          </div>
        </div>
      ) : (
        activeStep && (
          <div className="space-y-4">
            {/* Progress pills */}
            <div className="flex items-center gap-1.5">
              {TUTORIAL_STEPS.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Adım ${idx + 1}`}
                  onClick={() => setStepIndex(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === stepIndex
                      ? 'flex-[2] bg-[var(--accent-color)]'
                      : idx < stepIndex
                      ? 'flex-1 bg-[var(--accent-ink)] opacity-55'
                      : 'flex-1 bg-[var(--border-strong)]'
                  }`}
                />
              ))}
            </div>

            <div className="p-4 rounded-2xl glass-pill space-y-3">
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-md ${activeStep.accentClass}`}
                >
                  <activeStep.icon className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <GlassBadge variant="lime">{activeStep.badge}</GlassBadge>
                  <h4 className="text-base font-extrabold text-[var(--text-primary)] mt-1.5">
                    {activeStep.title}
                  </h4>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                {activeStep.description}
              </p>

              <div className="space-y-2 pt-1">
                {activeStep.highlights.map((hl, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)]"
                  >
                    <span className="w-5 h-5 rounded-full bg-[var(--accent-color)] text-[var(--accent-contrast)] text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <p className="text-xs text-[var(--text-primary)] leading-relaxed">{hl}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <GlassButton variant="ghost" size="sm" onClick={handleCloseOrSkip}>
                {handleOpenFromSettings ? 'Kapat' : 'Atla'}
              </GlassButton>

              <div className="flex items-center gap-2">
                {stepIndex > 0 && (
                  <GlassButton
                    variant="secondary"
                    size="sm"
                    onClick={() => setStepIndex((s) => Math.max(0, s - 1))}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Geri
                  </GlassButton>
                )}
                {stepIndex < TUTORIAL_STEPS.length - 1 ? (
                  <GlassButton
                    variant="primary"
                    size="sm"
                    onClick={() => setStepIndex((s) => s + 1)}
                  >
                    İleri
                    <ChevronRight className="w-4 h-4" />
                  </GlassButton>
                ) : (
                  <GlassButton variant="primary" size="sm" onClick={handleCloseOrSkip}>
                    <BellRing className="w-4 h-4" />
                    Tamamla ve Başla
                  </GlassButton>
                )}
              </div>
            </div>
          </div>
        )
      )}
    </GlassModal>
  );
};
