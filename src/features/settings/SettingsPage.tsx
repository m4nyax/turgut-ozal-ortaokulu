import React, { useState } from 'react';
import {
  BellRing,
  KeyRound,
  Monitor,
  Moon,
  Shield,
  Smartphone,
  Sun,
  Type,
  Volume2,
} from 'lucide-react';
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { LiquidGlassToggle } from '@/components/ui/LiquidGlassToggle';
import { useApp } from '@/context/AppContext';
import { FontScalePreference, ThemePreference } from '@/types';
import { playAppNotificationSound } from '@/utils/sound';

export const SettingsPage: React.FC = () => {
  const {
    currentUser,
    preferences,
    pushSubscribed,
    updatePreferences,
    changePassword,
    enableWebPush,
    sendTestPush,
    setPwaModalOpen,
    notify,
  } = useApp();

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  if (!currentUser) return null;

  const themeOptions: {
    id: ThemePreference;
    label: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'system', label: 'Otomatik', icon: Monitor },
    { id: 'dark', label: 'Koyu', icon: Moon },
    { id: 'light', label: 'Açık', icon: Sun },
  ];

  const fontOptions: { id: FontScalePreference; label: string; desc: string }[] = [
    { id: 'normal', label: 'Normal Yazı', desc: 'Standart yoğunluk' },
    { id: 'large', label: 'Büyük Yazı', desc: 'Yüksek okunabilirlik' },
  ];

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPw || !newPw) return;
    if (newPw !== confirmPw) {
      notify('Şifreler eşleşmiyor', 'Yeni şifre ile tekrarı aynı olmalıdır.', 'normal', 'warning');
      return;
    }
    setPwSaving(true);
    try {
      await changePassword(currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      notify('Şifreniz güncellendi', 'Yeni şifreniz güvenle kaydedildi.', 'normal', 'success');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      {/* Theme Selector */}
      <GlassCard>
        <h3 className="text-sm font-bold mb-1">Görünüm ve Tema</h3>
        <p className="text-xs text-[var(--text-secondary)] mb-4">
          Cihaz temanıza otomatik uyum sağlar veya Koyu / Açık tema arasında anında geçiş yapar.
        </p>

        <div className="grid grid-cols-3 gap-2.5">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const active = preferences.theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updatePreferences({ theme: opt.id })}
                className={`flex flex-col items-center justify-center gap-2 p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#CCFF00] text-[#0A0A0A] border-black/15 font-bold shadow-[0_6px_24px_rgba(204,255,0,0.25)]'
                    : 'glass-pill text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-xs">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </GlassCard>

      {/* Self-Service Password Change */}
      <GlassCard>
        <div className="flex items-center gap-2 mb-1">
          <KeyRound className="w-4 h-4 text-[var(--accent-ink)]" />
          <h3 className="text-sm font-bold">Hesap Şifremi Değiştir</h3>
        </div>
        <p className="text-xs text-[var(--text-secondary)] mb-3.5">
          Kurumsal giriş şifrenizi istediğiniz zaman güvenle güncelleyebilirsiniz ({currentUser.email}).
        </p>
        <form onSubmit={handlePasswordSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className={labelClass}>Mevcut Şifre</label>
            <input
              type="password"
              required
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Yeni Şifre</label>
            <input
              type="password"
              required
              minLength={4}
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="En az 4 karakter"
              autoComplete="new-password"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Yeni Şifre (Tekrar)</label>
            <input
              type="password"
              required
              minLength={4}
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              placeholder="Tekrar girin"
              autoComplete="new-password"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-3 flex justify-end">
            <GlassButton type="submit" size="sm" variant="primary" disabled={pwSaving}>
              {pwSaving ? 'Kaydediliyor...' : 'Şifremi Güncelle'}
            </GlassButton>
          </div>
        </form>
      </GlassCard>

      {/* Accessibility Font Size */}
      <GlassCard>
        <div className="flex items-center gap-2 mb-1">
          <Type className="w-4 h-4 text-[var(--accent-ink)]" />
          <h3 className="text-sm font-bold">Erişilebilirlik — Yazı Boyutu</h3>
        </div>
        <p className="text-xs text-[var(--text-secondary)] mb-3.5">
          Tüm ekranlarda daha rahat okuma için Büyük Yazı modunu etkinleştirebilirsiniz.
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {fontOptions.map((f) => {
            const active = preferences.fontScale === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => updatePreferences({ fontScale: f.id })}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-[#CCFF00] text-[#0A0A0A] border-black/15 font-bold'
                    : 'glass-pill text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                <p className="text-xs font-bold">{f.label}</p>
                <p
                  className={`text-[11px] mt-0.5 ${
                    active ? 'text-[#0A0A0A]/80' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {f.desc}
                </p>
              </button>
            );
          })}
        </div>
      </GlassCard>

      {/* Real Web Push & Signature Notification Sound */}
      <GlassCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <BellRing className="w-4 h-4 text-[var(--accent-ink)]" />
              Gerçek Web Push & Özel Bildirim Sesi
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Telefon kilitliyken bile acil güvenlik, sınav yayını, ikame ve duyuru bildirimlerini alın.
            </p>
          </div>
          <GlassBadge variant={pushSubscribed ? 'success' : 'outline'}>
            {pushSubscribed ? 'Push Aktif' : 'Kapalı'}
          </GlassBadge>
        </div>

        <div className="flex flex-wrap gap-2">
          <GlassButton size="sm" variant="primary" onClick={enableWebPush}>
            <BellRing className="w-3.5 h-3.5" />
            {pushSubscribed ? 'Push Aboneliğini Yenile' : 'Anlık Bildirimleri Aç'}
          </GlassButton>
          {pushSubscribed && (
            <GlassButton size="sm" variant="secondary" onClick={sendTestPush}>
              Test Push Gönder
            </GlassButton>
          )}
          <GlassButton
            size="sm"
            variant="secondary"
            onClick={() => playAppNotificationSound('normal')}
          >
            <Volume2 className="w-3.5 h-3.5" /> Normal Ses Testi
          </GlassButton>
          <GlassButton
            size="sm"
            variant="outline"
            onClick={() => playAppNotificationSound('urgent')}
          >
            <Volume2 className="w-3.5 h-3.5" /> Acil Ses Testi
          </GlassButton>
        </div>
      </GlassCard>

      {/* Liquid Glass Toggle Preferences */}
      <GlassCard className="space-y-4">
        <div>
          <h3 className="text-sm font-bold">Bildirim ve Arayüz Tercihleri</h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Tercihleriniz cihazınızda yerel olarak saklanır.
          </p>
        </div>

        <div className="space-y-4 divide-y divide-[var(--border-glass)]">
          <div className="pt-1">
            <LiquidGlassToggle
              checked={preferences.notificationsEnabled}
              onChange={(v) => updatePreferences({ notificationsEnabled: v })}
              label="Uygulama İçi Bildirimler"
              description="Yeni duyuru, sınav güncellemesi, ikame ve güvenlik çağrılarında anlık uyarı göster"
            />
          </div>
          <div className="pt-4">
            <LiquidGlassToggle
              checked={preferences.notificationSound}
              onChange={(v) => updatePreferences({ notificationSound: v })}
              label="Uygulamaya Özel Bildirim Sesi"
              description="Normal ve acil olaylarda ayırt edici okul bildirim sesi çal"
            />
          </div>
          <div className="pt-4">
            <LiquidGlassToggle
              checked={preferences.compactMode}
              onChange={(v) => updatePreferences({ compactMode: v })}
              label="Kompakt Görünüm"
              description="Kart içi boşlukları daraltarak ekranda daha fazla veri göster"
            />
          </div>
          <div className="pt-4">
            <LiquidGlassToggle
              checked={preferences.reducedMotion}
              onChange={(v) => updatePreferences({ reducedMotion: v })}
              label="Hareketi Azalt"
              description="Geçiş ve yay animasyonlarını en aza indir"
            />
          </div>
          <div className="pt-4">
            <LiquidGlassToggle
              checked={preferences.sidebarDefaultCollapsed}
              onChange={(v) => updatePreferences({ sidebarDefaultCollapsed: v })}
              label="Yan Menüyü Daraltılmış Başlat"
              description="Masaüstünde açılışta sadece ikon görünümünü kullan"
            />
          </div>
        </div>
      </GlassCard>

      {/* PWA Install Center */}
      <GlassCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <img
            src="/icons/icon-192.png"
            alt="Uygulama İkonu"
            className="w-12 h-12 rounded-2xl border border-[var(--border-strong)] shrink-0"
          />
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              PWA Kurulum Merkezi
              <GlassBadge variant="lime">iOS & Android</GlassBadge>
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
              Safari veya Chrome üzerinden “Ana Ekrana Ekle” adımıyla uygulamayı telefonunuza tam
              ekran olarak kurun.
            </p>
          </div>
        </div>
        <GlassButton
          variant="primary"
          onClick={() => setPwaModalOpen(true)}
          className="shrink-0"
        >
          <Smartphone className="w-4 h-4" />
          Kurulum Rehberini Aç
        </GlassButton>
      </GlassCard>

      {/* KVKK & Phase 2 Governance Card */}
      <GlassCard>
        <div className="flex items-center gap-2 mb-1.5">
          <Shield className="w-4 h-4 text-[var(--accent-ink)]" />
          <h3 className="text-sm font-bold">KVKK & Kurumsal Gizlilik Politikası</h3>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          Bu sistemde personel kişisel telefon numaraları görüntülenmez; öğrenci T.C. kimlik
          numarası, sağlık bilgisi veya not verisi sunucuda kesinlikle saklanmaz. Kelebek kapı ve
          yoklama listelerinde kullanılan öğrenci adları yalnızca tarayıcı belleğinde anlık baskı
          için işlenir.
        </p>
      </GlassCard>

      {/* Required Credit */}
      <div className="pt-4 pb-2 text-center">
        <p className="text-[11px] text-[var(--text-muted)] tracking-wide">
          Sayın Studio tarafından yapılmıştır.
        </p>
      </div>
    </div>
  );
};
