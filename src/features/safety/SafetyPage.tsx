import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Bus, CalendarClock, CheckCircle2, DoorOpen, LogOut, MapPin, Plus, QrCode, ShieldAlert } from 'lucide-react';
import { QrActionModal } from '@/components/qr/QrActionModal';
import { GlassBadge, GlassButton, GlassCard, PageHeader, SegmentedRail, inputClass, labelClass } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { apiClient } from '@/services/apiClient';
import { LostAndPhoneTabs } from '@/features/safety/SafetyProTabs';
import { SafetyLocation } from '@/types';
import { formatRelativeTime, formatTimeClock, getTurkeyTodayIso } from '@/utils/format';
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
    runEcosystemAction,
    confirmAction,
  } = useApp();

  const [tab, setTab] = useState<'emergency' | 'visitors' | 'lost_phone'>('emergency');
  const [selectedLocation, setSelectedLocation] = useState<SafetyLocation>('Ana Kapı');
  const [note, setNote] = useState('');
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [sendingSos, setSendingSos] = useState(false);
  const [addingVisitor, setAddingVisitor] = useState(false);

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

  const fireSos = async () => {
    if (sendingSos) return;
    setSendingSos(true);
    try {
      await triggerSafetyAlert(selectedLocation, note);
      setNote('');
    } catch {
      // keep note so user can retry if offline/failed
    } finally {
      setSendingSos(false);
    }
  };

  const startHold = () => {
    if (holding || sendingSos) return;
    setHolding(true);
    triggeredRef.current = false;
    startRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      setProgress(pct);
      if (pct >= 100 && !triggeredRef.current) {
        triggeredRef.current = true;
        cancelHold();
        void fireSos();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const handleAddVisitor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vName.trim() || !vTarget.trim() || addingVisitor) return;
    setAddingVisitor(true);
    try {
      await createVisitor({ fullName: vName, visitingPerson: vTarget, reason: vReason });
      setVName('');
      setVTarget('');
    } catch {
      // toast handled by AppContext
    } finally {
      setAddingVisitor(false);
    }
  };

  const waitingLostCount = state.lostItems.filter((x) => x.status === 'Güvenlikte Bekliyor').length;

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<ShieldAlert className="w-5 h-5" />}
        title="Güvenlik, Kapı & Kayıp Eşya"
        subtitle="Acil SOS çağrısı, ana kapı ziyaretçi QR kartları, kayıp eşya vitrini ve telefon emanet kutusu."
        badge={
          activeAlerts.length > 0 ? (
            <GlassBadge variant="danger">{activeAlerts.length} Aktif SOS</GlassBadge>
          ) : (
            <GlassBadge variant="success">Kampüs Güvenli</GlassBadge>
          )
        }
      />

      <SegmentedRail
        value={tab}
        onChange={setTab}
        items={[
          { id: 'emergency', label: 'Acil Güvenlik Çağrısı', badge: activeAlerts.length || undefined },
          { id: 'visitors', label: 'Ana Kapı Ziyaretçi Kaydı', badge: activeVisitorsCount || undefined },
          { id: 'lost_phone', label: 'Kayıp Eşya & Telefon Emanet', badge: waitingLostCount || undefined },
        ]}
      />

      {tab === 'lost_phone' ? (
        <LostAndPhoneTabs />
      ) : tab === 'emergency' ? (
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
                disabled={sendingSos}
                role="button"
                aria-label={`Acil Güvenlik Çağrısı için 2 saniye basılı tutun: ${selectedLocation}`}
                aria-valuenow={Math.round(progress)}
                aria-valuemin={0}
                aria-valuemax={100}
                onPointerDown={(e) => {
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore synthetic pointer events
                  }
                  startHold();
                }}
                onPointerUp={cancelHold}
                onPointerCancel={cancelHold}
                onLostPointerCapture={cancelHold}
                onKeyDown={(e) => {
                  if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                    e.preventDefault();
                    startHold();
                  }
                }}
                onKeyUp={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    cancelHold();
                  }
                }}
                onBlur={cancelHold}
                onContextMenu={(e) => e.preventDefault()}
                className="relative w-full sm:max-w-md h-16 rounded-2xl overflow-hidden border-2 border-[#B91C1C] bg-[#FF3B30] hover:bg-[#E02E24] text-white font-extrabold text-sm tracking-wide uppercase select-none touch-none cursor-pointer shadow-[0_10px_28px_-6px_rgba(255,59,48,0.55)] active:scale-[0.99] transition-all disabled:opacity-60"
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
                    {sendingSos
                      ? 'Acil Çağrı İletiliyor...'
                      : holding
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
                        <GlassButton
                          size="sm"
                          variant="primary"
                          onClick={async () => {
                            const ok = await confirmAction({
                              title: 'Acil Çağrıyı Kapat',
                              message: `"${alert.location}" konumundaki acil güvenlik çağrısı çözüldü olarak kapatılsın mı?`,
                              confirmLabel: 'Evet, Kapat',
                              danger: true,
                            });
                            if (!ok) return;
                            await updateSafetyAlert(
                              alert.id,
                              'Çözüldü',
                              `${currentUser.name} tarafından kapatıldı.`
                            );
                          }}
                        >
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
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--semantic-success)]" />
                        <span className="text-xs font-bold">{item.location}</span>
                        <GlassBadge variant="success">Çözüldü</GlassBadge>
                        {item.updatedAt && (
                          <span className="text-[10px] text-[var(--text-muted)] tabular-nums">
                            Kapanış: {formatTimeClock(item.updatedAt)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Bildiren: {item.triggeredByName} • Müdahale: {item.responderName || 'İdare'}
                      </p>
                      {item.note && (
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          Olay Notu: {item.note}
                        </p>
                      )}
                      {item.resolutionNote && (
                        <p className="text-[11px] text-[var(--semantic-success)]">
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
        </>
      ) : (
        <div className="space-y-4">
          {canManage ? (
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
                <GlassButton type="submit" variant="primary" disabled={addingVisitor}>
                  <Plus className="w-4 h-4" /> {addingVisitor ? 'Kaydediliyor...' : 'Giriş Kaydet'}
                </GlassButton>
              </form>
            </GlassCard>
          ) : (
            <GlassCard>
              <div className="flex items-center gap-2 mb-1">
                <DoorOpen className="w-4 h-4 text-[var(--accent-ink)]" />
                <h3 className="text-sm font-bold">Ziyaretçi Takibi</h3>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Yeni ziyaretçi giriş/çıkış kaydı yalnızca Güvenlik Görevlisi ve İdare tarafından yapılır.
                Görüşeceğiniz ziyaretçinin QR geçiş kartını aşağıdan okutarak görüşmeyi doğrulayabilirsiniz.
              </p>
            </GlassCard>
          )}

          {/* MODÜL 8 & 13: BUGÜN BEKLENEN RANDEVULU VELİLER & OKUL SERVİSLERİ */}
          {(() => {
            const todayIso = getTurkeyTodayIso();
            const expectedToday = state.parentAppointments.filter(
              (a) => a.date === todayIso && (a.status === 'Onaylandı' || a.status === 'Bekliyor')
            );
            return (
              <>
                {expectedToday.length > 0 && (
                  <GlassCard highlighted className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold flex items-center gap-2">
                        <CalendarClock className="w-4 h-4 text-[var(--accent-ink)]" />
                        Bugün Beklenen Randevulu Veliler ({expectedToday.length})
                      </h3>
                      <GlassBadge variant="lime">Kapı Onayı Hazır</GlassBadge>
                    </div>
                    <div className="space-y-2">
                      {expectedToday.map((apt) => (
                        <div
                          key={apt.id}
                          className="p-2.5 rounded-2xl glass-pill flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <p className="font-bold">
                              {apt.parentName}{' '}
                              <span className="text-[var(--text-secondary)]">
                                ({apt.studentName} {apt.className})
                              </span>
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              Saat {apt.time} • Görüşülecek: <strong>{apt.teacherName}</strong>
                            </p>
                          </div>
                          {canManage && (
                            <GlassButton
                              size="sm"
                              variant="primary"
                              onClick={() =>
                                runEcosystemAction(
                                  () =>
                                    apiClient.updateParentAppointment(apt.id, {
                                      status: 'Kapıda',
                                      createVisitor: true,
                                    }),
                                  {
                                    title: 'Randevulu Veli Girişi Yapıldı',
                                    description: `${apt.parentName} ziyaretçi listesine alındı ve ${apt.teacherName} bilgilendirildi.`,
                                  }
                                )
                              }
                            >
                              <DoorOpen className="w-3.5 h-3.5" />
                              Kapı Girişi Yap
                            </GlassButton>
                          )}
                        </div>
                      ))}
                    </div>
                  </GlassCard>
                )}

                {state.schoolBuses.length > 0 && (
                  <GlassCard className="space-y-2">
                    <h3 className="text-sm font-bold flex items-center gap-2">
                      <Bus className="w-4 h-4 text-[var(--accent-ink)]" />
                      Kayıtlı Okul Servisleri ({state.schoolBuses.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {state.schoolBuses.map((b) => (
                        <div key={b.id} className="p-2.5 rounded-xl glass-pill text-xs">
                          <div className="flex items-center justify-between gap-1">
                            <GlassBadge variant="lime">{b.plate}</GlassBadge>
                            <span className="text-[10px] text-[var(--text-muted)]">
                              {b.studentIds.length} öğrenci
                            </span>
                          </div>
                          <p className="font-semibold mt-1">{b.routeName}</p>
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            {b.driverName} {b.driverPhone ? `• ${b.driverPhone}` : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                  </GlassCard>
                )}
              </>
            );
          })()}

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
                      {!v.checkOutAt && canManage && (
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
                      {!v.checkOutAt && canManage && (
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
