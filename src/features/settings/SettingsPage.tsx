import React from 'react';
import { Monitor, Moon, RotateCcw, Smartphone, Sun, UsersRound } from 'lucide-react';
import { GlassBadge, GlassButton, GlassCard } from '@/components/ui/GlassUI';
import { LiquidGlassToggle } from '@/components/ui/LiquidGlassToggle';
import { useApp } from '@/context/AppContext';
import { ThemePreference } from '@/types';
import { getRoleLabel } from '@/utils/rbac';

const DEMO_SWITCH_USERS = [
  'u-principal',
  'u-admin-1',
  'u-teacher-1',
  'u-staff-memur-1',
  'u-staff-hizmetli-1',
  'u-staff-guvenlik-1',
];

export const SettingsPage: React.FC = () => {
  const {
    state,
    currentUser,
    preferences,
    updatePreferences,
    loginAsUser,
    resetDemoData,
    setPwaModalOpen,
  } = useApp();

  if (!currentUser) return null;

  const themeOptions: { id: ThemePreference; label: string; icon: React.FC<{ className?: string }> }[] =
    [
      { id: 'system', label: 'Otomatik', icon: Monitor },
      { id: 'dark', label: 'Koyu', icon: Moon },
      { id: 'light', label: 'Açık', icon: Sun },
    ];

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
                    ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00] font-bold shadow-[0_6px_24px_rgba(204,255,0,0.28)]'
                    : 'glass-pill text-[var(--text-primary)] hover:border-[#CCFF00]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-xs">{opt.label}</span>
              </button>
            );
          })}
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
              description="Yeni duyuru, ikame ataması ve güvenlik çağrılarında anlık uyarı göster"
            />
          </div>
          <div className="pt-4">
            <LiquidGlassToggle
              checked={preferences.notificationSound}
              onChange={(v) => updatePreferences({ notificationSound: v })}
              label="Bildirim Sesi"
              description="Acil duyuru ve güvenlik çağrılarında sesli uyarı çal"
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

      {/* Demo & Test Tools */}
      <GlassCard className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2">
              <UsersRound className="w-4 h-4 text-[var(--accent-ink)]" />
              Demo & Rol Test Araçları
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Aktif oturumu kapatmadan farklı rollerin ekranlarına anında geçiş yapın.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {DEMO_SWITCH_USERS.map((uid) => {
            const u = state.users.find((x) => x.id === uid);
            if (!u) return null;
            const active = u.id === currentUser.id;
            return (
              <button
                key={uid}
                type="button"
                onClick={() => loginAsUser(uid)}
                className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00]'
                    : 'glass-pill hover:border-[#CCFF00]'
                }`}
              >
                <p className="text-xs font-bold truncate">
                  {getRoleLabel(u.role, u.staffType)}
                </p>
                <p
                  className={`text-[11px] truncate mt-0.5 ${
                    active ? 'text-[#0A0A0A]/80' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {u.name}
                </p>
              </button>
            );
          })}
        </div>

        <div className="pt-3 border-t border-[var(--border-glass)] flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[var(--text-secondary)]">
            Test sırasında eklenen tüm kayıtları başlangıç verilerine döndürün.
          </p>
          <GlassButton size="sm" variant="outline" onClick={resetDemoData}>
            <RotateCcw className="w-3.5 h-3.5" />
            Mock Verileri Sıfırla
          </GlassButton>
        </div>
      </GlassCard>

      {/* Required Credit: ONLY at the bottom of /settings, small and understated */}
      <div className="pt-4 pb-2 text-center">
        <p className="text-[11px] text-[var(--text-muted)] tracking-wide">
          Sayın Studio tarafından yapılmıştır.
        </p>
      </div>
    </div>
  );
};
