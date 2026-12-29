import React, { useState } from 'react';
import {
  BellRing,
  Check,
  KeyRound,
  Monitor,
  Moon,
  Palette,
  Shield,
  Smartphone,
  Sparkles,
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
import { AccentTheme, FontScalePreference, ThemePreference } from '@/types';
import { getRoleLabel, getUserBranches } from '@/utils/rbac';
import { playAppNotificationSound } from '@/utils/sound';

const ACCENT_OPTIONS: {
  id: AccentTheme;
  label: string;
  swatch: string;
  isDefault?: boolean;
}[] = [
  { id: 'lime', label: 'Elektro Limon', swatch: '#CCFF00', isDefault: true },
  { id: 'matte_yellow', label: 'Mat Sarı', swatch: '#EAB308' },
  { id: 'matte_pink', label: 'Mat Pembe', swatch: '#DB7093' },
  { id: 'bright_pink', label: 'Parlak Pembe', swatch: '#FF2D78' },
  { id: 'red', label: 'Kırmızı', swatch: '#EF4444' },
  { id: 'blue', label: 'Mavi', swatch: '#2563EB' },
  { id: 'purple', label: 'Mor', swatch: '#8B5CF6' },
  { id: 'emerald', label: 'Zümrüt / Turkuaz', swatch: '#10B981' },
];

export const SettingsPage: React.FC = () => {
  const {
    currentUser,
    preferences,
    pushSubscribed,
    updatePreferences,
    setThemeWithTransition,
    changePassword,
    enableWebPush,
    sendTestPush,
    setPwaModalOpen,
    setOnboardingOpen,
    notify,
  } = useApp();

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  if (!currentUser) return null;

  const userBranches = getUserBranches(currentUser);

  const themeOptions: {
    id: ThemePreference;
    label: string;
    sublabel: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'system', label: 'Cihaz Ayarı', sublabel: 'Otomatik uyum', icon: Monitor },
    { id: 'dark', label: 'Koyu Mod', sublabel: 'Gerçek OLED Siyah', icon: Moon },
    { id: 'light', label: 'Açık Mod', sublabel: 'Gün ışığı görünüm', icon: Sun },
  ];

  const fontOptions: { id: FontScalePreference; label: string; desc: string }[] = [
    { id: 'normal', label: 'Standart Yazı', desc: 'Dengeli ekran yoğunluğu' },
    { id: 'large', label: 'Büyük Yazı', desc: 'Daha rahat ve iri okuma' },
  ];

  const trimmedNewPw = newPw.trim();
  const pwChecks = {
    len: trimmedNewPw.length >= 8,
    upper: /[A-ZÇĞİÖŞÜ]/.test(trimmedNewPw),
    lower: /[a-zçğıöşü]/.test(trimmedNewPw),
    digit: /\d/.test(trimmedNewPw),
  };
  const isStrongPw = pwChecks.len && pwChecks.upper && pwChecks.lower && pwChecks.digit;
  const notificationSupported = typeof window !== 'undefined' && 'Notification' in window;

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPw || !trimmedNewPw) return;
    if (!isStrongPw) {
      notify(
        'Şifre politikası karşılanmıyor',
        'Yeni şifre en az 8 karakter olmalı; büyük harf, küçük harf ve rakam içermelidir.',
        'normal',
        'warning'
      );
      return;
    }
    if (trimmedNewPw !== confirmPw.trim()) {
      notify('Şifreler eşleşmiyor', 'Yeni şifre ile tekrarı aynı olmalıdır.', 'normal', 'warning');
      return;
    }
    setPwSaving(true);
    try {
      await changePassword(currentPw, trimmedNewPw);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      notify('Şifreniz güncellendi', 'Yeni giriş şifreniz güvenle kaydedildi.', 'normal', 'success');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      {/* User Summary & Multi-Branch Badges */}
      <GlassCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] font-extrabold text-sm flex items-center justify-center shrink-0 shadow-[0_6px_18px_-4px_var(--accent-glow)]">
            {currentUser.avatarInitials}
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] truncate">
              {currentUser.name}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] truncate">
              {currentUser.title} • {getRoleLabel(currentUser.role, currentUser.staffType)}
            </p>
            {userBranches.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {userBranches.map((br) => (
                  <GlassBadge key={br} variant="lime">
                    {br}
                  </GlassBadge>
                ))}
              </div>
            )}
          </div>
        </div>
        <GlassButton
          size="sm"
          variant="secondary"
          onClick={() => setOnboardingOpen(true)}
          className="shrink-0"
        >
          <Sparkles className="w-4 h-4 text-[var(--accent-ink)]" />
          Kullanım Rehberini Aç
        </GlassButton>
      </GlassCard>

      {/* Theme Mode (Telegram Circular View Transition) + 8-Color Accent Engine */}
      <GlassCard className="space-y-5">
        <div>
          <h3 className="text-sm font-bold mb-1">Görünüm ve Tema</h3>
          <p className="text-xs text-[var(--text-secondary)] mb-3.5">
            Dokunduğunuz noktadan tüm ekrana akıcı olarak yayılan tema geçişi. Koyu mod telefon pilini koruyan gerçek OLED siyahtır.
          </p>

          <div className="grid grid-cols-3 gap-2.5">
            {themeOptions.map((opt) => {
              const Icon = opt.icon;
              const active = preferences.theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={(e) =>
                    setThemeWithTransition(opt.id, {
                      clientX: e.clientX,
                      clientY: e.clientY,
                    })
                  }
                  className={`min-h-[76px] flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl border transition-all active:scale-[0.97] cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/15 font-bold shadow-[0_6px_22px_-4px_var(--accent-glow)]'
                      : 'glass-pill text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-xs font-bold">{opt.label}</span>
                  <span
                    className={`text-[10px] ${
                      active ? 'opacity-80' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {opt.sublabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-[var(--border-glass)]">
          <div className="flex items-center justify-between gap-2 mb-1">
            <h4 className="text-sm font-bold flex items-center gap-2">
              <Palette className="w-4 h-4 text-[var(--accent-ink)]" />
              Vurgu Rengi
            </h4>
            <GlassBadge variant="lime">
              {ACCENT_OPTIONS.find((a) => a.id === (preferences.accentTheme || 'lime'))?.label ||
                'Elektro Limon'}
            </GlassBadge>
          </div>
          <p className="text-xs text-[var(--text-secondary)] mb-3.5">
            Seçtiğiniz renk tüm aktif butonlara, rozetlere ve göstergelere otomatik uygulanır.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {ACCENT_OPTIONS.map((item) => {
              const active = (preferences.accentTheme || 'lime') === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => updatePreferences({ accentTheme: item.id })}
                  className={`min-h-[48px] flex items-center gap-2.5 px-3 py-2 rounded-2xl border text-left transition-all active:scale-[0.97] cursor-pointer ${
                    active
                      ? 'border-[var(--accent-color)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent-border)]'
                      : 'glass-pill hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-full shrink-0 border border-black/20 flex items-center justify-center shadow-sm"
                    style={{ backgroundColor: item.swatch }}
                  >
                    {active && (
                      <Check
                        className="w-3.5 h-3.5"
                        style={{
                          color:
                            item.id === 'lime' ||
                            item.id === 'matte_yellow' ||
                            item.id === 'emerald'
                              ? '#0A0A0A'
                              : '#FFFFFF',
                        }}
                      />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                      {item.label}
                    </p>
                    {item.isDefault && (
                      <p className="text-[10px] text-[var(--text-secondary)]">Varsayılan</p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </GlassCard>

      {/* Background Phone Notifications & 3 Custom Sounds (Plain Turkish) */}
      <GlassCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <BellRing className="w-4 h-4 text-[var(--accent-ink)]" />
              Telefon Bildirimleri ve Özel Uyarı Sesleri
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Uygulama kapalı veya ekranınız kilitliyken bile sınav görevi, duyuru, mesaj ve acil güvenlik uyarılarını alın.
            </p>
          </div>
          <GlassBadge variant={pushSubscribed ? 'success' : 'outline'}>
            {pushSubscribed ? 'Bildirimler Açık' : 'İzin Bekleniyor'}
          </GlassBadge>
        </div>

        <div className="flex flex-wrap gap-2">
          <GlassButton size="sm" variant="primary" onClick={enableWebPush}>
            <BellRing className="w-3.5 h-3.5" />
            {pushSubscribed ? 'Bildirim Bağlantısını Yenile' : 'Anlık Bildirimleri Aç'}
          </GlassButton>
          {pushSubscribed && (
            <GlassButton size="sm" variant="secondary" onClick={sendTestPush}>
              Deneme Bildirimi Gönder
            </GlassButton>
          )}
        </div>
        {!notificationSupported && (
          <p className="text-[11px] text-[var(--semantic-warning)] bg-[var(--semantic-warning-bg)] border border-[var(--semantic-warning-border)] rounded-xl px-3 py-2">
            iPhone / iPad Safari kullanıyorsanız bildirim alabilmek için önce paylaş menüsünden
            <strong> “Ana Ekrana Ekle”</strong> yapıp uygulamayı ana ekrandan açmanız gerekir.
          </p>
        )}

        <div className="pt-3 border-t border-[var(--border-glass)]">
          <p className="text-xs font-semibold text-[var(--text-secondary)] mb-2">
            Özel Bildirim Seslerini Dinle:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <GlassButton
              size="sm"
              variant="secondary"
              onClick={() => playAppNotificationSound('normal')}
            >
              <Volume2 className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
              Duyuru & Görev Sesi
            </GlassButton>
            <GlassButton
              size="sm"
              variant="secondary"
              onClick={() => playAppNotificationSound('message')}
            >
              <Volume2 className="w-3.5 h-3.5 text-sky-500" />
              Yeni Mesaj Sesi
            </GlassButton>
            <GlassButton
              size="sm"
              variant="danger"
              onClick={() => playAppNotificationSound('urgent')}
            >
              <Volume2 className="w-3.5 h-3.5" />
              Acil Güvenlik Sesi
            </GlassButton>
          </div>
        </div>
      </GlassCard>

      {/* Self-Service Password Change */}
      <GlassCard>
        <div className="flex items-center gap-2 mb-1">
          <KeyRound className="w-4 h-4 text-[var(--accent-ink)]" />
          <h3 className="text-sm font-bold">Giriş Şifremi Değiştir</h3>
        </div>
        <p className="text-xs text-[var(--text-secondary)] mb-3.5">
          Hesap şifrenizi istediğiniz zaman güvenle güncelleyebilirsiniz ({currentUser.email}).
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
              minLength={8}
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="En az 8 karakter (Büyük/küçük harf, rakam)"
              autoComplete="new-password"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Yeni Şifre (Tekrar)</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              placeholder="Tekrar yazın"
              autoComplete="new-password"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {[
                { ok: pwChecks.len, label: 'En az 8 karakter' },
                { ok: pwChecks.upper, label: 'Büyük harf' },
                { ok: pwChecks.lower, label: 'Küçük harf' },
                { ok: pwChecks.digit, label: 'Rakam' },
              ].map((rule) => (
                <span
                  key={rule.label}
                  className={`px-2 py-0.5 rounded-full border font-semibold transition-colors ${
                    rule.ok
                      ? 'bg-[var(--semantic-success-bg)] text-[var(--semantic-success)] border-[var(--semantic-success-border)]'
                      : 'bg-[var(--surface-subtle)] text-[var(--text-muted)] border-[var(--border-glass)]'
                  }`}
                >
                  {rule.ok ? '✓ ' : '• '}
                  {rule.label}
                </span>
              ))}
            </div>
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
          <h3 className="text-sm font-bold">Yazı Boyutu</h3>
        </div>
        <p className="text-xs text-[var(--text-secondary)] mb-3.5">
          Tüm ekranları daha iri harflerle okumak için Büyük Yazı seçeneğini kullanabilirsiniz.
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {fontOptions.map((f) => {
            const active = preferences.fontScale === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => updatePreferences({ fontScale: f.id })}
                className={`min-h-[60px] p-3.5 rounded-2xl border text-left transition-all active:scale-[0.97] cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] border-black/15 font-bold'
                    : 'glass-pill text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                <p className="text-xs font-bold">{f.label}</p>
                <p
                  className={`text-[11px] mt-0.5 ${
                    active ? 'opacity-80' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {f.desc}
                </p>
              </button>
            );
          })}
        </div>
      </GlassCard>

      {/* Liquid Glass Toggle Preferences */}
      <GlassCard className="space-y-4">
        <div>
          <h3 className="text-sm font-bold">Ekran ve Ses Tercihleri</h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Seçimleriniz kullandığınız bu cihazda otomatik hatırlanır.
          </p>
        </div>

        <div className="space-y-4 divide-y divide-[var(--border-glass)]">
          <div className="pt-1">
            <LiquidGlassToggle
              checked={preferences.notificationsEnabled}
              onChange={(v) => updatePreferences({ notificationsEnabled: v })}
              label="Ekran İçi Uyarı Kartları"
              description="Yeni duyuru, sınav, mesaj ve güvenlik bildirimlerini ekran köşesinde göster"
            />
          </div>
          <div className="pt-4">
            <LiquidGlassToggle
              checked={preferences.notificationSound}
              onChange={(v) => updatePreferences({ notificationSound: v })}
              label="Bildirim Sesleri"
              description="Duyuru, yeni mesaj ve acil güvenlik çağrılarında özel ses çal"
            />
          </div>
          <div className="pt-4">
            <LiquidGlassToggle
              checked={preferences.compactMode}
              onChange={(v) => updatePreferences({ compactMode: v })}
              label="Sıkılaştırılmış Liste Görünümü"
              description="Kart boşluklarını azaltarak ekrana daha fazla satır sığdır"
            />
          </div>
          <div className="pt-4">
            <LiquidGlassToggle
              checked={preferences.reducedMotion}
              onChange={(v) => updatePreferences({ reducedMotion: v })}
              label="Animasyonları Azalt"
              description="Ekran ve tema geçiş animasyonlarını sadeleştir"
            />
          </div>
          <div className="pt-4">
            <LiquidGlassToggle
              checked={preferences.sidebarDefaultCollapsed}
              onChange={(v) => updatePreferences({ sidebarDefaultCollapsed: v })}
              label="Bilgisayarda Yan Menüyü Dar Başlat"
              description="Geniş ekranlarda sol menüyü sadece simge görünümünde aç"
            />
          </div>
        </div>
      </GlassCard>

      {/* Home Screen Install & Interactive Tutorial Cards */}
      <GlassCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <img
            src="/icons/icon-192.png"
            alt="Uygulama Simgesi"
            className="w-12 h-12 aspect-square object-contain rounded-2xl border border-[var(--border-strong)] shrink-0"
          />
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              Ana Ekrana Uygulama Olarak Ekle
              <GlassBadge variant="lime">iPhone & Android</GlassBadge>
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
              Telefonunuzun ana ekranına ekleyerek mağaza indirmesi olmadan tam ekran uygulama gibi kullanın.
            </p>
          </div>
        </div>
        <GlassButton
          variant="primary"
          onClick={() => setPwaModalOpen(true)}
          className="shrink-0"
        >
          <Smartphone className="w-4 h-4" />
          Adımları Göster
        </GlassButton>
      </GlassCard>

      {/* KVKK Governance Card */}
      <GlassCard>
        <div className="flex items-center gap-2 mb-1.5">
          <Shield className="w-4 h-4 text-[var(--accent-ink)]" />
          <h3 className="text-sm font-bold">KVKK ve Kişisel Veri Güvencesi</h3>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          Okul rehberinde kişisel telefon numaraları yer almaz; öğrenci listelerinde T.C. kimlik
          numarası kesinlikle tutulmaz ve öğrenci kayıtları yalnızca idare ile öğretmenlerin
          yetkili ekranlarında görüntülenir.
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
