import React, { useState } from 'react';
import { MoreVertical, PlusSquare, Share, Smartphone } from 'lucide-react';
import { GlassButton, GlassModal } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';

export const PwaInstallModal: React.FC = () => {
  const { pwaModalOpen, setPwaModalOpen, updatePreferences } = useApp();
  const [platform, setPlatform] = useState<'ios' | 'android'>('ios');

  const handleDismiss = () => {
    updatePreferences({ pwaGuideDismissed: true });
    setPwaModalOpen(false);
  };

  return (
    <GlassModal
      open={pwaModalOpen}
      onClose={handleDismiss}
      title="Telefona Uygulama Olarak Ekle"
      subtitle="App Store veya Play Store gerekmeden tam ekran kurulum"
    >
      <div className="space-y-4">
        {/* App Icon Preview */}
        <div className="flex items-center gap-3.5 p-3.5 rounded-2xl glass-pill">
          <img
            src="/icons/icon-192.png"
            alt="Turgut Özal Uygulama İkonu"
            className="w-14 h-14 rounded-2xl border border-[var(--border-strong)] shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-[var(--text-primary)]">
              Turgut Özal Ortaokulu
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Çevrimdışı kabuk desteği • Tam ekran deneyim • Anlık erişim
            </p>
          </div>
        </div>

        {/* Platform Tabs */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl glass-pill">
          <button
            type="button"
            onClick={() => setPlatform('ios')}
            className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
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
            className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              platform === 'android'
                ? 'bg-[#CCFF00] text-[#0A0A0A]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Android (Chrome)
          </button>
        </div>

        {platform === 'ios' ? (
          <ol className="space-y-3 text-sm">
            <li className="flex items-start gap-3 p-3 rounded-xl glass-pill">
              <span className="w-6 h-6 rounded-full bg-[#CCFF00] text-[#0A0A0A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  Safari alt çubuğunda Paylaş simgesine dokunun <Share className="w-3.5 h-3.5" />
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Uygulamayı Safari tarayıcısı üzerinden açtığınızdan emin olun.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-xl glass-pill">
              <span className="w-6 h-6 rounded-full bg-[#CCFF00] text-[#0A0A0A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  “Ana Ekrana Ekle” seçeneğini seçin <PlusSquare className="w-3.5 h-3.5" />
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Açılan menüyü hafifçe yukarı kaydırarak seçeneği görebilirsiniz.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-xl glass-pill">
              <span className="w-6 h-6 rounded-full bg-[#CCFF00] text-[#0A0A0A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-[var(--text-primary)]">
                  Sağ üstten “Ekle” butonuna dokunun
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Turgut Özal uygulaması doğrudan ana ekranınıza yerleşecektir.
                </p>
              </div>
            </li>
          </ol>
        ) : (
          <ol className="space-y-3 text-sm">
            <li className="flex items-start gap-3 p-3 rounded-xl glass-pill">
              <span className="w-6 h-6 rounded-full bg-[#CCFF00] text-[#0A0A0A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  Chrome sağ üst menüsüne dokunun <MoreVertical className="w-3.5 h-3.5" />
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Adres çubuğunun yanındaki üç nokta simgesini açın.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-xl glass-pill">
              <span className="w-6 h-6 rounded-full bg-[#CCFF00] text-[#0A0A0A] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  “Uygulamayı yükle” veya “Ana ekrana ekle”ye dokunun <Smartphone className="w-3.5 h-3.5" />
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Onay penceresinde “Yükle” dediğinizde uygulama kısayolu oluşur.
                </p>
              </div>
            </li>
          </ol>
        )}

        <div className="flex justify-end pt-1">
          <GlassButton variant="primary" onClick={handleDismiss}>
            Anladım
          </GlassButton>
        </div>
      </div>
    </GlassModal>
  );
};
