import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, QrCode } from 'lucide-react';
import { GlassBadge, GlassButton, GlassCard } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';
import { QrVerifyResponse } from '@/types';
import { QR_KIND_LABELS } from '@/utils/qrPrint';
import { formatTimeClock } from '@/utils/format';

/**
 * Native Phone Camera Deep-Link Handler (/qr/:code)
 * When any staff member points their iPhone Camera or Android Camera at a wall/envelope/smartboard QR,
 * the OS opens https://.../qr/:code -> auto-executes the verification and shows instant confirmation!
 */
export const QrDeepLinkPage: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { verifyQrCode } = useApp();

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<QrVerifyResponse | null>(null);
  const [verifiedAt, setVerifiedAt] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const executedCodeRef = useRef<string | null>(null);

  useEffect(() => {
    if (!code || executedCodeRef.current === code) return;
    executedCodeRef.current = code;
    setLoading(true);
    setError(null);
    let cancelled = false;
    let redirectTimer: number | null = null;

    verifyQrCode(code)
      .then((res) => {
        if (cancelled) return;
        setResult(res);
        setVerifiedAt(new Date().toISOString());
        // For classroom fault report labels, jump right to pre-filled form after brief confirmation
        if (res.qrToken.kind === 'task_report_location' && res.redirectUrl.includes('reportLocation=')) {
          redirectTimer = window.setTimeout(() => {
            if (!cancelled) navigate(res.redirectUrl, { replace: true });
          }, 900);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'QR kod doğrulanamadı.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (redirectTimer) window.clearTimeout(redirectTimer);
    };
  }, [code, verifyQrCode, navigate]);

  return (
    <div className="max-w-lg mx-auto py-8 px-2">
      <GlassCard highlighted className="space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-[var(--accent-color)] text-[var(--accent-contrast)] flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Kamera QR Doğrulama • Kod: {code?.toLocaleUpperCase('tr-TR')}
            </p>
            <h2 className="text-base sm:text-lg font-extrabold">
              {loading
                ? 'QR İşlemi Doğrulanıyor...'
                : result
                ? result.actionTitle
                : 'QR Doğrulama Hatası'}
            </h2>
          </div>
        </div>

        {loading && (
          <p className="text-xs text-[var(--text-secondary)]">
            Lütfen bekleyin, kaydınız canlı okul veritabanına işleniyor...
          </p>
        )}

        {error && (
          <div className="p-3.5 rounded-2xl border border-[var(--semantic-danger-border)] bg-[var(--semantic-danger-bg)] flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[var(--semantic-danger)] shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-[var(--semantic-danger)]">{error}</p>
              <p className="text-[var(--text-secondary)] mt-1">
                QR kod silinmiş veya süresi dolmuş olabilir.
              </p>
            </div>
          </div>
        )}

        {result && (
          <div className="p-4 rounded-2xl border border-[var(--semantic-success-border)] bg-[var(--semantic-success-bg)] space-y-2.5">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[var(--semantic-success)] shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-bold text-[var(--text-primary)]">{result.actionDetail}</p>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <GlassBadge variant="info">{QR_KIND_LABELS[result.qrToken.kind]}</GlassBadge>
                  <GlassBadge variant="success">
                    Saat {formatTimeClock(verifiedAt || new Date().toISOString())}
                  </GlassBadge>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <GlassButton variant="secondary" size="sm" onClick={() => navigate('/', { replace: true })}>
            Ana Sayfaya Dön
          </GlassButton>
          {result?.redirectUrl && (
            <GlassButton
              variant="primary"
              size="sm"
              onClick={() => navigate(result.redirectUrl, { replace: true })}
            >
              İlgili Modülü Aç
              <ArrowRight className="w-3.5 h-3.5" />
            </GlassButton>
          )}
        </div>
      </GlassCard>
    </div>
  );
};
