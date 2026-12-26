import React, { useEffect, useState } from 'react';
import { Download, MoreVertical, PlusSquare, Share, Smartphone } from 'lucide-react';
import { GlassBadge, GlassButton, GlassModal } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';

function detectMobileOs(): 'ios' | 'android' {
  if (typeof navigator === 'undefined') return 'ios';
  const ua = navigator.userAgent.toLowerCase();
  if (/android/.test(ua)) return 'android';
  return 'ios';
}

export const PwaInstallModal: React.FC = () => {
  const {
    pwaModalOpen,
    canNativeInstall,
    setPwaModalOpen,
    triggerNativeInstall,
    updatePreferences,
  } = useApp();
  const [platform, setPlatform] = useState<'ios' | 'android'>(() => detectMobileOs());

  useEffect(() => {
    if (pwaModalOpen) {
      setPlatform(canNativeInstall ? 'android' : detectMobileOs());
    }
  }, [pwaModalOpen, canNativeInstall]);

  const handleDismiss = () => {
    updatePreferences({ pwaGuideDismissed: true });
    setPwaModalOpen(false);
  };

  return (
    <GlassModal
      open={pwaModalOpen}
      onClose={handleDismiss}
      title="Telefona Uygulama Olarak Ekle"
      subtitle="App Store veya Play Store gerekmeden tam ekran, akıcı deneyim"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3.5 p-3.5 rounded-2xl glass-pill">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/icons/icon-192.png"
              alt="Turgut Özal Uygulama İkonu"
              className="w-13 h-13 rounded-2xl border border-[var(--border-strong)] shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                  Turgut Özal Ortaokulu
                </p>
                <GlassBadge variant="success">PWA</GlassBadge>
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Tam ekran çalışma • Anlık Push Bildirimi • Sıfır gecikme
              </p>
            </div>
          </div>
        </div>

        {canNativeInstall && (
          <GlassButton
            variant="primary"
            size="lg"
            className="w-full"
            onClick={triggerNativeInstall}
          >
            <Download className="w-4 h-4" />
            Uygulamayı Tek Tıkla Cihaza Yükle
          </GlassButton>
        )}

        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl glass-pill">
          <button
            type="button"
            onClick={() => setPlatform('ios')}
            className={`min-h-[38px] py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              platform === 'ios'
                ? 'bg-[#CCFF00] text-[#0A0A0A]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            iPhone / iPad (Safari)
          </button>
          <button
            type="button"
            onClick={() => setPlatform('android')}
            className={`min-h-[38px] py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              platform === 'android'
                ? 'bg-[#CCFF00] text-[#0A0A0A]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Android (Chrome)
          </button>
        </div>

        {platform === 'ios' ? (
          <ol className="space-y-2.5 text-sm">
            <li className="flex items-start gap-3 p-3 rounded-xl glass-pill">
              <span className="w-6 h-6 rounded-full bg-[#CCFF00] text-[#0A0A0A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  Safari alt çubuğunda Paylaş simgesine dokunun <Share className="w-3.5 h-3.5" />
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  iOS bildirim desteği için bağlantıyı Safari ile açtığınızdan emin olun.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-xl glass-pill">
              <span className="w-6 h-6 rounded-full bg-[#CCFF00] text-[#0A0A0A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  “Ana Ekrana Ekle” seçeneğine dokunun <PlusSquare className="w-3.5 h-3.5" />
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-xl glass-pill">
              <span className="w-6 h-6 rounded-full bg-[#CCFF00] text-[#0A0A0A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                  Sağ üstten “Ekle” butonuna basıp Ana Ekrandan açın
                </p>
              </div>
            </li>
          </ol>
        ) : (
          <ol className="space-y-2.5 text-sm">
            <li className="flex items-start gap-3 p-3 rounded-xl glass-pill">
              <span className="w-6 h-6 rounded-full bg-[#CCFF00] text-[#0A0A0A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  Chrome sağ üst menüsüne dokunun <MoreVertical className="w-3.5 h-3.5" />
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-xl glass-pill">
              <span className="w-6 h-6 rounded-full bg-[#CCFF00] text-[#0A0A0A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  “Uygulamayı yükle” veya “Ana ekrana ekle”ye dokunun <Smartphone className="w-3.5 h-3.5" />
                </p>
              </div>
            </li>
          </ol>
        )}

        <div className="flex justify-end pt-1">
          <GlassButton variant="secondary" onClick={handleDismiss}>
            Kapat
          </GlassButton>
        </div>
      </div>
    </GlassModal>
  );
};
