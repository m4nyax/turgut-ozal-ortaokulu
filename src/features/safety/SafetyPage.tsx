import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, MapPin, ShieldAlert } from 'lucide-react';
import { GlassBadge, GlassButton, GlassCard, inputClass, labelClass } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { SafetyLocation } from '@/types';
import { formatRelativeTime, formatTimeClock } from '@/utils/format';
import { canManageSafetyAlert } from '@/utils/rbac';

const LOCATIONS: SafetyLocation[] = [
  'Ana Kapı',
  'Arka Bahçe',
  'Zemin Kat Koridor',
  '1. Kat',
  '2. Kat',
  'Kantin / Yemekhane',
];

const HOLD_DURATION_MS = 2000;

export const SafetyPage: React.FC = () => {
  const { state, currentUser, triggerSafetyAlert, updateSafetyAlert } = useApp();
  const [selectedLocation, setSelectedLocation] = useState<SafetyLocation>('Ana Kapı');
  const [note, setNote] = useState('');
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);

  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const triggeredRef = useRef<boolean>(false);

  if (!currentUser) return null;

  const canManage = canManageSafetyAlert(currentUser);
  const activeAlerts = state.safetyAlerts.filter((a) => a.status !== 'Çözüldü');
  const historyAlerts = state.safetyAlerts.filter((a) => a.status === 'Çözüldü');

  const cancelHold = () => {
    setHolding(false);
    setProgress(0);
    triggeredRef.current = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const startHold = () => {
    if (holding) return;
    setHolding(true);
    triggeredRef.current = false;
    startRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      setProgress(pct);
      if (pct >= 100 && !triggeredRef.current) {
        triggeredRef.current = true;
        triggerSafetyAlert(selectedLocation, note);
        setNote('');
        cancelHold();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div className="space-y-5">
      {/* Trigger Panel */}
      <GlassCard highlighted className="border-2 border-[#CCFF00]">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <GlassBadge variant="lime">Yüksek Kontrast • Hızlı Müdahale</GlassBadge>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold">
              Acil Güvenlik ve Destek Çağrısı
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Yanlışlıkla tetiklemeyi önlemek için konumu seçip aşağıdaki butona{' '}
              <strong className="text-[var(--text-primary)]">2 saniye basılı tutun</strong>.
            </p>
          </div>
          <ShieldAlert className="w-7 h-7 text-[#CCFF00] shrink-0" />
        </div>

        {/* Location Grid */}
        <div className="mb-4">
          <p className={labelClass}>Olay / Müdahale Konumu</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {LOCATIONS.map((loc) => {
              const active = selectedLocation === loc;
              return (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setSelectedLocation(loc)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-semibold border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#CCFF00] text-[#0A0A0A] border-[#CCFF00] font-bold'
                      : 'glass-pill text-[var(--text-primary)] hover:border-[#CCFF00]'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{loc}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mb-5">
          <label className={labelClass}>Kısa Açıklama (Opsiyonel)</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Örn: Bahçe kapısında izinsiz giriş / acil sağlık desteği..."
            className={inputClass}
          />
        </div>

        {/* 2-Second Hold-to-Trigger Button */}
        <div className="flex flex-col items-center">
          <button
            type="button"
            onPointerDown={startHold}
            onPointerUp={cancelHold}
            onPointerLeave={cancelHold}
            onPointerCancel={cancelHold}
            onContextMenu={(e) => e.preventDefault()}
            className="relative w-full sm:max-w-md h-16 rounded-2xl overflow-hidden border-2 border-[#CCFF00] bg-[var(--bg-primary)] text-[var(--text-primary)] font-extrabold text-sm tracking-wide uppercase select-none touch-none cursor-pointer active:scale-[0.99] transition-transform"
          >
            {/* Electric Lime Progress Fill */}
            <div
              className="absolute inset-y-0 left-0 bg-[#CCFF00] transition-none"
              style={{ width: `${progress}%` }}
            />
            <span
              className={`relative z-10 flex items-center justify-center gap-2.5 px-4 ${
                progress > 48 ? 'text-[#0A0A0A]' : 'text-[var(--text-primary)]'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
              {holding
                ? `Gönderiliyor... %${Math.round(progress)}`
                : `2 Saniye Basılı Tut • ${selectedLocation}`}
            </span>
          </button>
          <p className="text-[11px] text-[var(--text-muted)] mt-2 text-center">
            Tetiklendiğinde Okul Müdürü, Müdür Yardımcıları ve Güvenlik ekranlarında kalıcı uyarı
            bandı açılır.
          </p>
        </div>
      </GlassCard>

      {/* Active Alerts */}
      {activeAlerts.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider">Aktif Çağrılar</h3>
          {activeAlerts.map((alert) => (
            <GlassCard key={alert.id} highlighted className="border-2 border-[#CCFF00]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <GlassBadge variant="lime">{alert.status}</GlassBadge>
                    <GlassBadge variant="inverted">{alert.location}</GlassBadge>
                    <span className="text-xs text-[var(--text-secondary)]">
                      {formatTimeClock(alert.createdAt)} ({formatRelativeTime(alert.createdAt)})
                    </span>
                  </div>
                  <p className="text-sm font-bold">
                    Bildiren: {alert.triggeredByName} ({alert.triggeredByTitle})
                  </p>
                  {alert.note && (
                    <p className="text-xs text-[var(--text-secondary)] mt-1">{alert.note}</p>
                  )}
                </div>

                {canManage && (
                  <div className="flex flex-wrap gap-2">
                    {alert.status === 'Aktif' && (
                      <GlassButton
                        size="sm"
                        variant="secondary"
                        onClick={() => updateSafetyAlert(alert.id, 'Müdahale Ediliyor')}
                      >
                        Müdahale Ediliyor
                      </GlassButton>
                    )}
                    <GlassButton
                      size="sm"
                      variant="primary"
                      onClick={() =>
                        updateSafetyAlert(
                          alert.id,
                          'Çözüldü',
                          `${currentUser.name} tarafından kontrol altına alındı.`
                        )
                      }
                    >
                      Çözüldü Olarak Kapat
                    </GlassButton>
                  </div>
                )}
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {/* Audit History */}
      <GlassCard>
        <h3 className="text-sm font-bold mb-3">Güvenlik Çağrı Denetim Geçmişi</h3>
        {historyAlerts.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">Kapanmış kayıt bulunmuyor.</p>
        ) : (
          <div className="space-y-2.5">
            {historyAlerts.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl glass-pill flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#CCFF00]" />
                    <span className="text-xs font-bold">{item.location}</span>
                    <GlassBadge variant="default">Çözüldü</GlassBadge>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Bildiren: {item.triggeredByName} • Müdahale: {item.responderName || 'İdare'}
                  </p>
                  {item.resolutionNote && (
                    <p className="text-xs text-[var(--text-primary)] mt-1">
                      Sonuç: {item.resolutionNote}
                    </p>
                  )}
                </div>
                <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                  {formatRelativeTime(item.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
};
