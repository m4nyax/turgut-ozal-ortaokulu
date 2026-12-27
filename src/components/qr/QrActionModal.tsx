import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Copy,
  Download,
  Maximize2,
  Minimize2,
  Printer,
  QrCode,
  RefreshCw,
  ScanLine,
  Users,
} from 'lucide-react';
import {
  GlassBadge,
  GlassButton,
  GlassModal,
  inputClass,
  labelClass,
} from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { QrToken, QrTokenKind, QrVerifyResponse } from '@/types';
import { formatTimeClock } from '@/utils/format';
import {
  buildQrDeepLink,
  printQrPostersA4,
  QR_KIND_INSTRUCTIONS,
  QR_KIND_LABELS,
} from '@/utils/qrPrint';

interface QrActionModalProps {
  open: boolean;
  onClose: () => void;
  initialMode?: 'generate' | 'verify';
  kind?: QrTokenKind;
  targetId?: string;
  locationName?: string;
  persistent?: boolean;
  autoGenerate?: boolean;
  defaultLabel?: string;
}

export const QrActionModal: React.FC<QrActionModalProps> = ({
  open,
  onClose,
  initialMode = 'generate',
  kind = 'duty_checkin',
  targetId,
  locationName,
  persistent = false,
  autoGenerate = true,
  defaultLabel = 'Nöbet / Onay Noktası',
}) => {
  const { state, createQrToken, verifyQrCode, notify } = useApp();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'generate' | 'verify'>(initialMode);
  const [label, setLabel] = useState(defaultLabel);
  const [tokenId, setTokenId] = useState<string | null>(null);
  const [fallbackToken, setFallbackToken] = useState<QrToken | null>(null);
  const [generating, setGenerating] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [fullscreenBoard, setFullscreenBoard] = useState(false);

  const [codeInput, setCodeInput] = useState('');
  const [verifyResult, setVerifyResult] = useState<QrVerifyResponse | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const verifyingRef = useRef(false);

  // Live SSE-synced token so smartboard/admin sees live attendees/scans in real time!
  const existingMatch = useMemo(() => {
    return state.qrTokens.find((q) => {
      if (tokenId && q.id === tokenId) return true;
      if (q.kind !== kind) return false;
      if (targetId) return q.targetId === targetId;
      if (locationName) {
        return (
          String(q.locationName || '').toLocaleLowerCase('tr-TR') ===
          locationName.toLocaleLowerCase('tr-TR')
        );
      }
      return false;
    });
  }, [state.qrTokens, tokenId, kind, targetId, locationName]);

  const activeToken = existingMatch || fallbackToken;

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setLabel(defaultLabel);
      setVerifyResult(null);
      setCodeInput('');
      setCameraError(null);
      setFullscreenBoard(false);
      setTokenId(null);
      setFallbackToken(null);
    } else {
      stopCamera();
      setFullscreenBoard(false);
    }
    return () => stopCamera();
  }, [open, initialMode, defaultLabel, kind, targetId, locationName]);

  // Automatically create/reuse token when opened in generate mode for a specific target or location
  useEffect(() => {
    if (!open || mode !== 'generate') return;
    if (activeToken || generating) return;
    if (autoGenerate && (targetId || locationName || persistent)) {
      void handleGenerate(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, targetId, locationName, persistent, autoGenerate]);

  useEffect(() => {
    if (!activeToken) {
      setQrDataUrl('');
      return;
    }
    const deepLink = buildQrDeepLink(activeToken.code);
    QRCode.toDataURL(deepLink, {
      width: 360,
      margin: 2,
      color: { dark: '#0A0A0A', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [activeToken?.code]);

  const stopCamera = () => {
    setCameraActive(false);
    verifyingRef.current = false;
    if (scanTimerRef.current) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const handleGenerate = async (reuseExisting = true) => {
    setGenerating(true);
    try {
      const created = await createQrToken({
        kind,
        targetId,
        locationName,
        persistent,
        reuseExisting,
        label: label.trim() || defaultLabel,
      });
      setTokenId(created.id);
      setFallbackToken(created);
    } finally {
      setGenerating(false);
    }
  };

  const handleVerify = async (codeToCheck?: string) => {
    const raw = (codeToCheck ?? codeInput).trim();
    if (!raw || verifyingRef.current) return;
    verifyingRef.current = true;
    try {
      const res = await verifyQrCode(raw);
      setVerifyResult(res);
      setCodeInput('');
      stopCamera();
      notify(res.actionTitle, res.actionDetail, 'normal', 'success');
    } finally {
      verifyingRef.current = false;
    }
  };

  /**
   * Universal iOS Safari/PWA + Android Chrome Camera QR Scanner
   */
  const startCameraScan = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Tarayıcınız kamera erişimini desteklemiyor. 6 haneli kodu aşağıdan elle girebilirsiniz.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      await new Promise((r) => window.setTimeout(r, 50));
      const video = videoRef.current;
      if (!video) return;
      video.setAttribute('playsinline', 'true');
      video.srcObject = stream;
      await video.play();

      const NativeBD = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
          };
        }
      ).BarcodeDetector;

      const detector = NativeBD ? new NativeBD({ formats: ['qr_code'] }) : null;
      const { default: jsQR } = await import('jsqr');

      scanTimerRef.current = window.setInterval(async () => {
        if (!streamRef.current || !videoRef.current || verifyingRef.current) return;
        const vid = videoRef.current;
        if (vid.readyState < 2 || vid.videoWidth === 0) return;

        if (detector) {
          try {
            const codes = await detector.detect(vid);
            if (codes.length > 0 && codes[0].rawValue) {
              await handleVerify(codes[0].rawValue);
              return;
            }
          } catch {
            // fall through to jsQR
          }
        }

        try {
          if (!canvasRef.current) {
            canvasRef.current = document.createElement('canvas');
          }
          const canvas = canvasRef.current;
          const scale = Math.min(1, 480 / Math.max(vid.videoWidth, vid.videoHeight));
          const w = Math.max(1, Math.round(vid.videoWidth * scale));
          const h = Math.max(1, Math.round(vid.videoHeight * scale));
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(vid, 0, 0, w, h);
          const imageData = ctx.getImageData(0, 0, w, h);
          const found = jsQR(imageData.data, w, h, { inversionAttempts: 'dontInvert' });
          if (found && found.data) {
            await handleVerify(found.data);
          }
        } catch {
          // next frame
        }
      }, 140);
    } catch {
      stopCamera();
      setCameraError(
        'Kamera izni verilmedi veya kullanılamıyor. 6 haneli doğrulama kodunu elle girebilirsiniz.'
      );
    }
  };

  const handleDownloadPng = () => {
    if (!qrDataUrl || !activeToken) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `turgut-ozal-qr-${activeToken.code}.png`;
    a.click();
  };

  const handleCopyLink = () => {
    if (!activeToken) return;
    navigator.clipboard.writeText(buildQrDeepLink(activeToken.code));
    notify('QR doğrudan onay bağlantısı kopyalandı', undefined, 'normal', 'success');
  };

  const handlePrintA4 = () => {
    if (!activeToken) return;
    void printQrPostersA4(
      [
        {
          code: activeToken.code,
          url: buildQrDeepLink(activeToken.code),
          badge: QR_KIND_LABELS[activeToken.kind],
          title: activeToken.label,
          subtitle: activeToken.persistent ? 'Sabit Saha / Mekan QR Noktası' : undefined,
          instruction: QR_KIND_INSTRUCTIONS[activeToken.kind],
        },
      ],
      { cardsPerPage: 1 }
    );
  };

  return (
    <>
      <GlassModal
        open={open}
        onClose={() => {
          stopCamera();
          setFullscreenBoard(false);
          onClose();
        }}
        title="Evrensel QR Onay & Saha Doğrulama"
        subtitle="Telefonun normal kamerasıyla veya uygulama içi tarayıcıyla tek saniyede çalışır"
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl glass-pill">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setMode('generate');
              }}
              className={`min-h-[38px] py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                mode === 'generate'
                  ? 'bg-[#CCFF00] text-[#0A0A0A]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              QR Kod Göster / Yazdır
            </button>
            <button
              type="button"
              onClick={() => setMode('verify')}
              className={`min-h-[38px] py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                mode === 'verify'
                  ? 'bg-[#CCFF00] text-[#0A0A0A]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              QR Okut / Kod Gir
            </button>
          </div>

          {mode === 'generate' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[var(--text-secondary)]">QR Kullanım Amacı:</span>
                <div className="flex items-center gap-1.5">
                  {persistent && <GlassBadge variant="lime">Sabit Etiket</GlassBadge>}
                  <GlassBadge variant="info">{QR_KIND_LABELS[kind]}</GlassBadge>
                </div>
              </div>

              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed p-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-glass)]">
                {QR_KIND_INSTRUCTIONS[kind]}
              </p>

              {!activeToken ? (
                <div className="space-y-3">
                  <div>
                    <label className={labelClass}>Onay Noktası / Etiket Başlığı</label>
                    <input
                      type="text"
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <GlassButton
                    variant="primary"
                    className="w-full"
                    disabled={generating}
                    onClick={() => handleGenerate(true)}
                  >
                    <QrCode className="w-4 h-4" />
                    {generating ? 'QR Hazırlanıyor...' : 'Canlı QR Kodu Oluştur'}
                  </GlassButton>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-col items-center gap-3 p-4 rounded-2xl glass-pill">
                    {qrDataUrl && (
                      <img
                        src={qrDataUrl}
                        alt="QR Onay Kodu"
                        className="w-52 h-52 rounded-2xl border-4 border-[#CCFF00] bg-white p-1.5 shadow-md"
                      />
                    )}
                    <div className="text-center">
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        6 Haneli Manuel Doğrulama Kodu
                      </p>
                      <p className="text-2xl font-extrabold tracking-[0.25em] tabular-nums mt-0.5">
                        {activeToken.code}
                      </p>
                      <p className="text-xs font-semibold text-[var(--text-primary)] mt-1">
                        {activeToken.label}
                      </p>
                      <p className="text-[10px] font-mono text-[var(--text-muted)] mt-0.5 break-all">
                        {buildQrDeepLink(activeToken.code)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <GlassButton size="sm" variant="primary" onClick={handlePrintA4}>
                        <Printer className="w-3.5 h-3.5" />
                        A4 Poster Yazdır
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        variant="secondary"
                        onClick={() => setFullscreenBoard(true)}
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        Akıllı Tahta Tam Ekran
                      </GlassButton>
                      <GlassButton size="sm" variant="secondary" onClick={handleDownloadPng}>
                        <Download className="w-3.5 h-3.5" />
                        PNG İndir
                      </GlassButton>
                      <GlassButton size="sm" variant="outline" onClick={handleCopyLink}>
                        <Copy className="w-3.5 h-3.5" />
                        Link
                      </GlassButton>
                      <GlassButton
                        size="sm"
                        variant="ghost"
                        onClick={() => handleGenerate(false)}
                        title="Yeni kod üret"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Yenile
                      </GlassButton>
                    </div>
                  </div>

                  {/* Real-Time Live Verifications Feed */}
                  <div className="p-3 rounded-2xl glass-pill space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[var(--accent-ink)]" />
                        Canlı Okutanlar ({activeToken.verifications.length})
                      </span>
                      <GlassBadge variant="success">Canlı Senkron</GlassBadge>
                    </div>
                    {activeToken.verifications.length === 0 ? (
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        Henüz okutan olmadı. Telefon kamerasıyla okutulduğu an burada canlı görünür.
                      </p>
                    ) : (
                      <div className="max-h-32 overflow-y-auto space-y-1.5">
                        {activeToken.verifications.slice(0, 15).map((v, idx) => (
                          <div
                            key={`${v.userId}-${v.timestamp}-${idx}`}
                            className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-xl bg-[var(--surface-subtle)]"
                          >
                            <div className="min-w-0">
                              <span className="font-bold">{v.userName}</span>
                              {v.actionSummary && (
                                <span className="text-[11px] text-[var(--text-secondary)]">
                                  {' '}
                                  • {v.actionSummary}
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-[var(--text-muted)] tabular-nums shrink-0 ml-2">
                              {formatTimeClock(v.timestamp)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {cameraActive ? (
                <div className="space-y-2">
                  <div className="relative rounded-2xl overflow-hidden border-2 border-[#CCFF00] bg-black">
                    <video
                      ref={videoRef}
                      playsInline
                      autoPlay
                      muted
                      className="w-full h-56 object-cover"
                    />
                    <div className="pointer-events-none absolute inset-6 border-2 border-[#CCFF00]/60 rounded-xl" />
                  </div>
                  <p className="text-[11px] text-center text-[var(--text-secondary)]">
                    QR kodu çerçeve içine hizalayın (iPhone & Android otomatik algılar)
                  </p>
                  <GlassButton size="sm" variant="outline" className="w-full" onClick={stopCamera}>
                    Kamerayı Kapat
                  </GlassButton>
                </div>
              ) : (
                <GlassButton variant="secondary" className="w-full" onClick={startCameraScan}>
                  <Camera className="w-4 h-4" />
                  Kamerayla QR Tara (iOS & Android)
                </GlassButton>
              )}

              {cameraError && (
                <div className="p-3 rounded-xl bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)] border border-[var(--semantic-warning-border)] text-xs">
                  {cameraError}
                </div>
              )}

              <div className="space-y-2">
                <label className={labelClass}>Veya 6 Haneli QR Onay Kodunu Girin</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleVerify();
                      }
                    }}
                    placeholder="Örn: A4F92C"
                    className={`${inputClass} uppercase tracking-widest font-bold tabular-nums`}
                  />
                  <GlassButton variant="primary" onClick={() => handleVerify()}>
                    <ScanLine className="w-4 h-4" />
                    Onayla
                  </GlassButton>
                </div>
              </div>

              {verifyResult && (
                <div className="p-3.5 rounded-2xl border border-[var(--semantic-success-border)] bg-[var(--semantic-success-bg)] space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-[var(--semantic-success)] shrink-0 mt-0.5" />
                    <div className="text-xs min-w-0 flex-1">
                      <p className="font-bold text-[var(--text-primary)]">
                        {verifyResult.actionTitle}
                      </p>
                      <p className="text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                        {verifyResult.actionDetail}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <GlassBadge variant="success">Kod: {verifyResult.qrToken.code}</GlassBadge>
                        <GlassBadge variant="outline">
                          Saat {formatTimeClock(new Date().toISOString())}
                        </GlassBadge>
                      </div>
                    </div>
                  </div>

                  {verifyResult.redirectUrl && (
                    <div className="flex justify-end">
                      <GlassButton
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          onClose();
                          navigate(verifyResult.redirectUrl);
                        }}
                      >
                        İlgili Ekrana Git
                        <ArrowRight className="w-3.5 h-3.5" />
                      </GlassButton>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </GlassModal>

      {/* FULLSCREEN SMARTBOARD / MEETING PROJECTION OVERLAY */}
      {fullscreenBoard && activeToken && (
        <div className="fixed inset-0 z-[80] bg-[#08080A] text-white flex flex-col justify-between p-6 sm:p-10 safe-top safe-bottom">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#CCFF00]">
                TURGUT ÖZAL ORTAOKULU • CANLI QR EKRANI
              </p>
              <h2 className="text-xl sm:text-3xl font-extrabold mt-1">{activeToken.label}</h2>
            </div>
            <GlassButton variant="primary" onClick={() => setFullscreenBoard(false)}>
              <Minimize2 className="w-4 h-4" />
              Tam Ekrandan Çık
            </GlassButton>
          </div>

          <div className="my-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center max-w-6xl mx-auto w-full">
            <div className="lg:col-span-6 flex flex-col items-center text-center">
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="Akıllı Tahta QR"
                  className="w-72 h-72 sm:w-96 sm:h-96 rounded-3xl border-8 border-[#CCFF00] bg-white p-2 shadow-[0_0_60px_rgba(204,255,0,0.25)]"
                />
              )}
              <p className="text-xs uppercase tracking-[0.2em] text-zinc-400 mt-5">
                TELEFON KAMERANIZI TUTUN VEYA KODU GİRİN
              </p>
              <p className="text-4xl sm:text-5xl font-black tracking-[0.28em] text-[#CCFF00] tabular-nums mt-1">
                {activeToken.code}
              </p>
            </div>

            <div className="lg:col-span-6 rounded-3xl border border-white/15 bg-white/5 p-6 max-h-[65dvh] flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <span className="text-base font-extrabold">
                  Canlı Katılan / Okutanlar ({activeToken.verifications.length})
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#CCFF00] text-[#0A0A0A]">
                  Anlık Güncellenir
                </span>
              </div>
              <div className="mt-3 overflow-y-auto space-y-2 flex-1">
                {activeToken.verifications.length === 0 ? (
                  <p className="text-sm text-zinc-400 py-8 text-center">
                    Telefon kamerasıyla QR kod okutulduğu anda isimler burada belirecektir...
                  </p>
                ) : (
                  activeToken.verifications.map((v, i) => (
                    <div
                      key={`${v.userId}-${v.timestamp}-${i}`}
                      className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-white/10"
                    >
                      <div>
                        <p className="text-sm font-bold text-white">{v.userName}</p>
                        <p className="text-xs text-zinc-300">{v.userTitle}</p>
                      </div>
                      <span className="text-xs font-mono text-[#CCFF00]">
                        {formatTimeClock(v.timestamp)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <p className="text-center text-xs text-zinc-400">
            {QR_KIND_INSTRUCTIONS[activeToken.kind]}
          </p>
        </div>
      )}
    </>
  );
};
