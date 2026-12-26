import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Camera, CheckCircle2, QrCode, ScanLine } from 'lucide-react';
import { GlassBadge, GlassButton, GlassModal, inputClass, labelClass } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { QrToken, QrTokenKind } from '@/types';
import { formatTimeClock } from '@/utils/format';

interface QrActionModalProps {
  open: boolean;
  onClose: () => void;
  initialMode?: 'generate' | 'verify';
  kind?: QrTokenKind;
  targetId?: string;
  defaultLabel?: string;
}

const QR_KIND_LABELS: Record<QrTokenKind, string> = {
  duty_checkin: 'Nöbet Kontrol Noktası',
  meeting_attendance: 'Toplantı Katılım Yoklaması',
  task_close: 'Saha İş Emri Kapanış Onayı',
  visitor_pass: 'Ziyaretçi Geçiş Onayı',
  exam_envelope: 'Sınav Evrak Zarfı Teslim Onayı',
};

export const QrActionModal: React.FC<QrActionModalProps> = ({
  open,
  onClose,
  initialMode = 'generate',
  kind = 'duty_checkin',
  targetId,
  defaultLabel = 'Nöbet / Onay Noktası',
}) => {
  const { createQrToken, verifyQrCode } = useApp();
  const [mode, setMode] = useState<'generate' | 'verify'>(initialMode);
  const [label, setLabel] = useState(defaultLabel);
  const [token, setToken] = useState<QrToken | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [codeInput, setCodeInput] = useState('');
  const [verifiedToken, setVerifiedToken] = useState<QrToken | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const verifyingRef = useRef(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setLabel(defaultLabel);
      setToken(null);
      setVerifiedToken(null);
      setCodeInput('');
      setCameraError(null);
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [open, initialMode, defaultLabel]);

  useEffect(() => {
    if (!token) return;
    QRCode.toDataURL(`TOO-QR:${token.code}`, {
      width: 240,
      margin: 2,
      color: { dark: '#0A0A0A', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [token]);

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

  const handleGenerate = async () => {
    const created = await createQrToken({ kind, targetId, label });
    setToken(created);
  };

  const handleVerify = async (codeToCheck?: string) => {
    const c = (codeToCheck ?? codeInput).trim();
    if (!c || verifyingRef.current) return;
    verifyingRef.current = true;
    try {
      const res = await verifyQrCode(c);
      setVerifiedToken(res);
      setCodeInput('');
      stopCamera();
    } finally {
      verifyingRef.current = false;
    }
  };

  /**
   * Universal iOS Safari/PWA + Android Chrome Camera QR Scanner:
   * - Uses native BarcodeDetector when available (Android Chrome)
   * - Uses pure-JS Canvas jsQR frame decoding on iPhone / iPad Safari & PWA!
   */
  const startCameraScan = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Tarayıcınız kamera erişimini desteklemiyor. 6 haneli kodu elle girebilirsiniz.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      // Wait a microtask so <video> is mounted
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

        // 1. Fast path: Native BarcodeDetector (Android / Desktop Chrome)
        if (detector) {
          try {
            const codes = await detector.detect(vid);
            if (codes.length > 0 && codes[0].rawValue) {
              await handleVerify(codes[0].rawValue);
              return;
            }
          } catch {
            // fall through to jsQR canvas fallback
          }
        }

        // 2. Universal path: jsQR canvas decoding (100% compatible with iOS Safari & iPhone PWA!)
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
          // continue next frame
        }
      }, 140);
    } catch {
      stopCamera();
      setCameraError('Kamera izni verilmedi veya kamera kullanılamıyor. 6 haneli kodu elle girebilirsiniz.');
    }
  };

  return (
    <GlassModal
      open={open}
      onClose={() => {
        stopCamera();
        onClose();
      }}
      title="QR Kodlu Onay & Doğrulama"
      subtitle="Nöbet, toplantı yoklaması, sınav evrak zarfı, iş emri ve ziyaretçi geçiş onayı"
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
            QR Kod Üret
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
            QR Okut / Onayla
          </button>
        </div>

        {mode === 'generate' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">Onay Türü:</span>
              <GlassBadge variant="info">{QR_KIND_LABELS[kind]}</GlassBadge>
            </div>
            <div>
              <label className={labelClass}>Onay Noktası / Açıklama</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className={inputClass}
              />
            </div>

            {!token ? (
              <GlassButton variant="primary" className="w-full" onClick={handleGenerate}>
                <QrCode className="w-4 h-4" />
                Canlı QR Onay Kodu Oluştur
              </GlassButton>
            ) : (
              <div className="flex flex-col items-center gap-3 p-4 rounded-2xl glass-pill">
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt="QR Onay Kodu"
                    className="w-52 h-52 rounded-2xl border-4 border-[#CCFF00] bg-white p-1"
                  />
                )}
                <div className="text-center">
                  <p className="text-xs text-[var(--text-secondary)]">6 Haneli Manuel Doğrulama Kodu</p>
                  <p className="text-2xl font-extrabold tracking-[0.25em] tabular-nums mt-0.5">{token.code}</p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">{token.label}</p>
                </div>
                <GlassButton size="sm" variant="secondary" onClick={() => setToken(null)}>
                  Yeni QR Oluştur
                </GlassButton>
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
                  placeholder="Örn: A4F92C"
                  className={`${inputClass} uppercase tracking-widest font-bold tabular-nums`}
                />
                <GlassButton variant="primary" onClick={() => handleVerify()}>
                  <ScanLine className="w-4 h-4" />
                  Onayla
                </GlassButton>
              </div>
            </div>

            {verifiedToken && (
              <div className="p-3.5 rounded-2xl border border-[var(--semantic-success-border)] bg-[var(--semantic-success-bg)] flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[var(--semantic-success)] shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold text-[var(--text-primary)]">
                    QR Onayı Başarıyla Kaydedildi!
                  </p>
                  <p className="text-[var(--text-secondary)] mt-0.5">
                    {verifiedToken.label} • Saat {formatTimeClock(new Date().toISOString())}
                  </p>
                  <GlassBadge variant="success" className="mt-1.5">
                    Kod: {verifiedToken.code}
                  </GlassBadge>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </GlassModal>
  );
};
