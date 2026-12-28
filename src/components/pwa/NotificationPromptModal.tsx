import React, { useEffect, useState } from 'react';
import { BellRing, ClipboardCheck, Megaphone, ShieldAlert } from 'lucide-react';
import { GlassButton, GlassModal } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';

export const NotificationPromptModal: React.FC = () => {
  const {
    currentUser,
    pendingAdminRoleSelect,
    pushSubscribed,
    preferences,
    onboardingOpen,
    pwaModalOpen,
    enableWebPush,
    updatePreferences,
  } = useApp();
  const [busy, setBusy] = useState(false);
  const [queueReady, setQueueReady] = useState(false);

  const browserPermission =
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'denied';

  const eligible =
    Boolean(currentUser) &&
    !pendingAdminRoleSelect &&
    !onboardingOpen &&
    !pwaModalOpen &&
    preferences.onboardingCompleted &&
    !preferences.notificationPromptDismissed &&
    !pushSubscribed &&
    browserPermission === 'default';

  // Wait until any preceding modal (e.g. OnboardingModal) completely finishes its exit animation
  useEffect(() => {
    if (!eligible) {
      setQueueReady(false);
      return;
    }
    const timer = window.setTimeout(() => setQueueReady(true), 360);
    return () => window.clearTimeout(timer);
  }, [eligible]);

  const shouldShow = eligible && queueReady;

  const handleDismiss = () => {
    updatePreferences({ notificationPromptDismissed: true });
  };

  const handleAllow = async () => {
    setBusy(true);
    try {
      await enableWebPush();
      updatePreferences({ notificationPromptDismissed: true });
    } finally {
      setBusy(false);
    }
  };

  const reasons = [
    {
      icon: ShieldAlert,
      title: 'Acil Güvenlik Çağrıları',
      desc: 'Okul içi acil durum uyarılarından anında haberdar olun.',
      tone: 'text-[#FF3B30] bg-[#FF3B30]/12',
    },
    {
      icon: ClipboardCheck,
      title: 'Sınav ve İkame Görevleri',
      desc: 'Yeni sınav gözetmenliği veya boş ders görevlendirmelerini kaçırmayın.',
      tone: 'text-[var(--accent-ink)] bg-[var(--accent-soft)]',
    },
    {
      icon: Megaphone,
      title: 'İdare Duyuruları & Mesajlar',
      desc: 'Uygulama kapalıyken bile yeni duyuru ve mesajlar telefonunuza gelsin.',
      tone: 'text-sky-500 bg-sky-500/12',
    },
  ];

  return (
    <GlassModal
      open={shouldShow}
      onClose={handleDismiss}
      title="Anlık Okul Bildirimlerini Açın"
      subtitle="Önemli gelişmeleri uygulama kapalıyken bile anında öğrenin"
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <div className="space-y-2.5">
          {reasons.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-start gap-3 p-3 rounded-2xl glass-pill"
              >
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${item.tone}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--text-primary)]">{item.title}</p>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
          <GlassButton variant="ghost" onClick={handleDismiss} disabled={busy}>
            Daha Sonra
          </GlassButton>
          <GlassButton variant="primary" onClick={handleAllow} disabled={busy}>
            <BellRing className="w-4 h-4" />
            {busy ? 'İzin İsteniyor...' : 'Bildirimlere İzin Ver'}
          </GlassButton>
        </div>
      </div>
    </GlassModal>
  );
};
