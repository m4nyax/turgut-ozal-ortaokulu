import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, DoorOpen, LogOut, MapPin, Plus, QrCode, ShieldAlert } from 'lucide-react';
import { QrActionModal } from '@/components/qr/QrActionModal';
import { GlassBadge, GlassButton, GlassCard, SegmentedRail, inputClass, labelClass } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { SafetyLocation } from '@/types';
import { formatRelativeTime, formatTimeClock } from '@/utils/format';
import { hasPermission } from '@/utils/rbac';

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
  const {
    state,
    currentUser,
    triggerSafetyAlert,
    updateSafetyAlert,
    createVisitor,
    checkoutVisitor,
  } = useApp();

  const [tab, setTab] = useState<'emergency' | 'visitors'>('emergency');
  const [selectedLocation, setSelectedLocation] = useState<SafetyLocation>('Ana Kapı');
  const [note, setNote] = useState('');
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);

  // Visitor log form (strictly KVKK compliant: zero T.C. / sensitive student data)
  const [vName, setVName] = useState('');
  const [vTarget, setVTarget] = useState('');
  const [vReason, setVReason] = useState('İdari Görüşme');
  const [qrVisitor, setQrVisitor] = useState<{
    open: boolean;
    id?: string;
    label: string;
    mode?: 'generate' | 'verify';
  }>({
    open: false,
    label: '',
  });

  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const triggeredRef = useRef<boolean>(false);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  if (!currentUser) return null;

  const canManage =
    hasPermission(currentUser, 'safety_manage', state.rolePermissions) ||
    (currentUser.role === 'staff' && currentUser.staffType === 'guvenlik');
  const activeAlerts = state.safetyAlerts.filter((a) => a.status !== 'Çözüldü');
  const historyAlerts = state.safetyAlerts.filter((a) => a.status === 'Çözüldü');
  const activeVisitorsCount = state.visitors.filter((v) => !v.checkOutAt).length;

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

  const handleAddVisitor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vName.trim() || !vTarget.trim()) return;
    await createVisitor({ fullName: vName, visitingPerson: vTarget, reason: vReason });
    setVName('');
    setVTarget('');
  };

  return (
    <div className="space-y-5">
      <SegmentedRail
        value={tab}
        onChange={setTab}
        items={[
          { id: 'emergency', label: 'Acil Güvenlik Çağrısı', badge: activeAlerts.length || undefined },
          { id: 'visitors', label: 'Ana Kapı Ziyaretçi Kaydı', badge: activeVisitorsCount || undefined },
        ]}
      />

      {tab === 'emergency' ? (
        <>
          <GlassCard className="border-2 border-[#FF3B30]/80 shadow-[0_12px_36px_-10px_rgba(255,59,48,0.28)]">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <GlassBadge variant="danger" className="mb-1.5">
                  Acil Sesli Uyarı • Anlık Bildirim
                </GlassBadge>
                <h2 className="text-base sm:text-lg font-extrabold">
                  Acil Güvenlik ve Destek Çağrısı (SOS)
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Bulunduğunuz noktayı seçip kırmızı butona{' '}
                  <strong className="text-[#FF3B30]">2 saniye basılı tutun</strong>.
                </p>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-[#FF3B30]/15 text-[#FF3B30] flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
            </div>

            <div className="mb-4">
              <p className={labelClass}>Olay / Müdahale Konumu</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {LOCATIONS.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setSelectedLocation(loc)}
                    className={`min-h-[44px] flex items-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-semibold border transition-all active:scale-[0.97] cursor-pointer ${
                      selectedLocation === loc
                        ? 'bg-[#FF3B30] text-white border-[#FF3B30] font-bold shadow-[0_4px_16px_rgba(255,59,48,0.35)]'
                        : 'glass-pill text-[var(--text-primary)] hover:border-[#FF3B30]/60'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{loc}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-5">
              <label className={labelClass}>Kısa Açıklama (İsteğe Bağlı)</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Örn: Bahçe kapısında acil müdahale desteği..."
                className={inputClass}
              />
            </div>

            <div className="flex flex-col items-center">
              <button
                type="button"
                onPointerDown={startHold}
                onPointerUp={cancelHold}
                onPointerLeave={cancelHold}
                onPointerCancel={cancelHold}
                onContextMenu={(e) => e.preventDefault()}
                className="relative w-full sm:max-w-md h-16 rounded-2xl overflow-hidden border-2 border-[#B91C1C] bg-[#FF3B30] hover:bg-[#E02E24] text-white font-extrabold text-sm tracking-wide uppercase select-none touch-none cursor-pointer shadow-[0_10px_28px_-6px_rgba(255,59,48,0.55)] active:scale-[0.99] transition-all"
              >
                {/* GPU-accelerated left-to-right crimson progress fill */}
                <div
                  className="absolute inset-0 bg-[#991B1B] origin-left"
                  style={{
                    transform: `scaleX(${progress / 100})`,
                    willChange: 'transform',
                  }}
                />
                <span className="relative z-10 flex items-center justify-center gap-2.5 px-4 text-white drop-shadow-sm">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <span>
                    {holding
                      ? `Acil Çağrı Gönderiliyor... %${Math.round(progress)}`
                      : `2 Saniye Basılı Tut • ${selectedLocation}`}
                  </span>
                </span>
              </button>
            </div>
          </GlassCard>

          {activeAlerts.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--semantic-danger)]">
                Aktif Çağrılar ({activeAlerts.length})
              </h3>
              {activeAlerts.map((alert) => (
                <GlassCard key={alert.id} className="border-2 border-[var(--semantic-danger)]">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <GlassBadge variant={alert.status === 'Aktif' ? 'danger' : 'warning'}>
                          {alert.status}
                        </GlassBadge>
                        <GlassBadge variant="inverted">{alert.location}</GlassBadge>
                        <span className="text-xs text-[var(--text-secondary)]">
                          {formatTimeClock(alert.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm font-bold">Bildiren: {alert.triggeredByName}</p>
                      {alert.note && <p className="text-xs text-[var(--text-secondary)] mt-1">{alert.note}</p>}
                    </div>
                    {canManage && (
                      <div className="flex flex-wrap gap-2">
                        {alert.status === 'Aktif' && (
                          <GlassButton size="sm" variant="secondary" onClick={() => updateSafetyAlert(alert.id, 'Müdahale Ediliyor')}>
                            Müdahale Ediliyor
                          </GlassButton>
                        )}
                        <GlassButton size="sm" variant="primary" onClick={() => updateSafetyAlert(alert.id, 'Çözüldü', `${currentUser.name} tarafından kapatıldı.`)}>
                          Çözüldü Kapat
                        </GlassButton>
                      </div>
                    )}
                  </div>
                </GlassCard>
              ))}
            </div>
          )}

          <GlassCard>
            <h3 className="text-sm font-bold mb-3">Güvenlik Çağrı Denetim Geçmişi</h3>
            {historyAlerts.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">Henüz kapanmış kayıt bulunmuyor.</p>
            ) : (
              <div className="space-y-2.5">
                {historyAlerts.map((item) => (
                  <div key={item.id} className="p-3.5 rounded-2xl glass-pill flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--semantic-success)]" />
                        <span className="text-xs font-bold">{item.location}</span>
                        <GlassBadge variant="success">Çözüldü</GlassBadge>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Bildiren: {item.triggeredByName} • Müdahale: {item.responderName || 'İdare'}
                      </p>
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)]">{formatRelativeTime(item.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </>
      ) : (
        <div className="space-y-4">
          <GlassCard>
            <div className="flex items-center gap-2 mb-1">
              <DoorOpen className="w-4 h-4 text-[var(--accent-ink)]" />
              <h3 className="text-sm font-bold">Ana Kapı Ziyaretçi Giriş-Çıkış Kaydı</h3>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mb-4">
              KVKK gereği T.C. kimlik numarası veya hassas öğrenci verisi alınmaz; yalnızca ziyaretçi
              adı, görüşeceği kişi ve saat kaydedilir.
            </p>
            <form onSubmit={handleAddVisitor} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                required
                value={vName}
                onChange={(e) => setVName(e.target.value)}
                placeholder="Ziyaretçi Ad Soyad"
                className={inputClass}
              />
              <input
                type="text"
                required
                value={vTarget}
                onChange={(e) => setVTarget(e.target.value)}
                placeholder="Kime Geldi? (Örn: Müdür Yrd.)"
                className={inputClass}
              />
              <select
                value={vReason}
                onChange={(e) => setVReason(e.target.value)}
                aria-label="Geliş Nedeni"
                className={inputClass}
              >
                <option value="İdari Görüşme">İdari Görüşme</option>
                <option value="Veli Görüşmesi">Veli Görüşmesi</option>
                <option value="Rehberlik Görüşmesi">Rehberlik Görüşmesi</option>
                <option value="Evrak / Dilekçe Teslimi">Evrak / Dilekçe Teslimi</option>
                <option value="Teknik Bakım / Kargo">Teknik Bakım / Kargo</option>
                <option value="Diğer Ziyaret">Diğer Ziyaret</option>
              </select>
              <GlassButton type="submit" variant="primary">
                <Plus className="w-4 h-4" /> Giriş Kaydet
              </GlassButton>
            </form>
          </GlassCard>

          <GlassCard>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-bold">Ziyaretçi Listesi</h3>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Ziyaretçi QR kartı görüşmede doğrulanır; çıkışta kapıda okutulduğunda çıkış saati otomatik işlenir.
                </p>
              </div>
              <GlassButton
                size="sm"
                variant="secondary"
                onClick={() =>
                  setQrVisitor({
                    open: true,
                    mode: 'verify',
                    label: 'Ziyaretçi Görüşme / Kapı Çıkış QR Okut',
                  })
                }
              >
                <QrCode className="w-3.5 h-3.5" /> Ziyaretçi QR Okut
              </GlassButton>
            </div>
            {state.visitors.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">Henüz ziyaretçi kaydı bulunmuyor.</p>
            ) : (
              <div className="space-y-2.5">
                {state.visitors.map((v) => (
                  <div key={v.id} className="p-3.5 rounded-2xl glass-pill flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <span className="text-xs font-bold">{v.fullName}</span>
                        <GlassBadge variant={v.checkOutAt ? 'default' : 'lime'}>
                          {v.checkOutAt ? 'Çıkış Yaptı' : 'Okulda'}
                        </GlassBadge>
                        {v.qrVerified && (
                          <GlassBadge variant="success">
                            QR Doğrulandı{v.verifiedByName ? ` (${v.verifiedByName})` : ''}
                          </GlassBadge>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Görüşülen: {v.visitingPerson} • {v.reason} • Giriş: {formatTimeClock(v.checkInAt)}
                        {v.checkOutAt ? ` • Çıkış: ${formatTimeClock(v.checkOutAt)}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!v.checkOutAt && (
                        <GlassButton
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            setQrVisitor({
                              open: true,
                              mode: 'generate',
                              id: v.id,
                              label: `Ziyaretçi Geçiş Kartı: ${v.fullName} → ${v.visitingPerson}`,
                            })
                          }
                        >
                          <QrCode className="w-3.5 h-3.5" /> Ziyaretçi QR Kartı
                        </GlassButton>
                      )}
                      {!v.checkOutAt && (
                        <GlassButton size="sm" variant="outline" onClick={() => checkoutVisitor(v.id)}>
                          <LogOut className="w-3.5 h-3.5" /> Çıkış İşaretle
                        </GlassButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      )}

      <QrActionModal
        open={qrVisitor.open}
        onClose={() => setQrVisitor({ open: false, label: '' })}
        initialMode={qrVisitor.mode || 'generate'}
        kind="visitor_pass"
        targetId={qrVisitor.id}
        defaultLabel={qrVisitor.label}
      />
    </div>
  );
};
