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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setLabel(defaultLabel);
      setVerifiedToken(null);
      setCodeInput('');
    } else {
      stopCamera();
    }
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
    if (!c) return;
    const res = await verifyQrCode(c);
    setVerifiedToken(res);
    setCodeInput('');
    stopCamera();
  };

  const startCameraScan = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      // Native BarcodeDetector (Chrome/Edge/Android)
      const BD = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
      if (BD && videoRef.current) {
        const detector = new BD({ formats: ['qr_code'] });
        const scanLoop = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              await handleVerify(codes[0].rawValue);
              return;
            }
          } catch {
            // continue scanning
          }
          requestAnimationFrame(scanLoop);
        };
        requestAnimationFrame(scanLoop);
      }
    } catch {
      stopCamera();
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
      subtitle="Nöbet, toplantı yoklaması, saha iş emri ve ziyaretçi geçiş onayı"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl glass-pill">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setMode('generate');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer ${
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
            className={`py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer ${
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
                  <p className="text-2xl font-extrabold tracking-[0.25em] mt-0.5">{token.code}</p>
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
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-56 object-cover rounded-2xl border-2 border-[#CCFF00] bg-black"
                />
                <GlassButton size="sm" variant="outline" className="w-full" onClick={stopCamera}>
                  Kamerayı Kapat
                </GlassButton>
              </div>
            ) : (
              <GlassButton variant="secondary" className="w-full" onClick={startCameraScan}>
                <Camera className="w-4 h-4" />
                Kamerayla QR Tara
              </GlassButton>
            )}

            <div className="space-y-2">
              <label className={labelClass}>Veya 6 Haneli QR Onay Kodunu Girin</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="Örn: A4F92C"
                  className={`${inputClass} uppercase tracking-widest font-bold`}
                />
                <GlassButton variant="primary" onClick={() => handleVerify()}>
                  <ScanLine className="w-4 h-4" />
                  Onayla
                </GlassButton>
              </div>
            </div>

            {verifiedToken && (
              <div className="p-3.5 rounded-2xl border border-[#CCFF00] bg-[#CCFF00]/10 flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-[var(--accent-ink)] shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold text-[var(--text-primary)]">
                    QR Onayı Başarıyla Kaydedildi!
                  </p>
                  <p className="text-[var(--text-secondary)] mt-0.5">
                    {verifiedToken.label} • Saat {formatTimeClock(new Date().toISOString())}
                  </p>
                  <GlassBadge variant="lime" className="mt-1.5">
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
