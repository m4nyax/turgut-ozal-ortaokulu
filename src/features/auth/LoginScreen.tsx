import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Eye, EyeOff, Lock, Mail, Shield, Smartphone } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { GlassBadge, GlassButton, inputClass, labelClass } from '@/components/ui/GlassUI';
import { SolarEclipseToggle } from '@/components/ui/SolarEclipseToggle';
import { useApp } from '@/context/AppContext';

export const LoginScreen: React.FC = () => {
  const { loginWithCredentials, setPwaModalOpen } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password.trim()) {
      setError('Lütfen kurumsal e-posta ve şifrenizi girin.');
      return;
    }
    setSubmitting(true);
    const res = await loginWithCredentials(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Giriş yapılamadı.');
    }
  };

  return (
    <div className="min-h-[100dvh] app-canvas flex flex-col justify-between safe-top safe-bottom px-4 py-6 sm:py-10">
      {/* Top bar */}
      <div className="w-full max-w-4xl mx-auto flex items-center justify-between">
        <GlassBadge variant="outline">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-color)] border border-black/15" />
          Kurum İçi Yönetim Sistemi
        </GlassBadge>
        <div className="flex items-center gap-2.5">
          <GlassButton size="sm" variant="secondary" onClick={() => setPwaModalOpen(true)}>
            <Smartphone className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Telefona Ekle</span>
          </GlassButton>
          <SolarEclipseToggle size="sm" />
        </div>
      </div>

      {/* Centered Production Login Card (Zero Demo Mode) */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-md mx-auto my-8"
      >
        <div className="glass-panel rounded-3xl p-6 sm:p-8">
          <div className="flex justify-center mb-7">
            <BrandLogo variant="full" size="lg" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className={labelClass} htmlFor="login-email">
                Kurumsal E-Posta
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ad.soyad@turgutozal.k12.tr"
                  className={`${inputClass} pl-10`}
                  autoComplete="username"
                />
              </div>
            </div>

            <div>
              <label className={labelClass} htmlFor="login-password">
                Şifre
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`${inputClass} pl-10 pr-11`}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Şifreyi Gizle' : 'Şifreyi Göster'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <motion.div
                key={error}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: [0, -5, 5, -3, 3, 0] }}
                transition={{ duration: 0.32 }}
                className="rounded-2xl border border-[var(--semantic-danger-border)] bg-[var(--semantic-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--semantic-danger)] font-semibold"
              >
                {error}
              </motion.div>
            )}

            <GlassButton
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              className="w-full"
            >
              {submitting ? 'Doğrulanıyor...' : 'Sisteme Giriş Yap'}
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </GlassButton>
          </form>

          <div className="mt-5 pt-4 border-t border-[var(--border-glass)] grid grid-cols-2 gap-2 text-xs">
            <a
              href="/veli"
              className="elite-btn min-h-[40px] px-3 py-2 rounded-2xl glass-pill font-semibold text-center flex items-center justify-center hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)]"
            >
              Veli Portalı
            </a>
            <a
              href="/pano"
              className="elite-btn min-h-[40px] px-3 py-2 rounded-2xl glass-pill font-semibold text-center flex items-center justify-center hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)]"
            >
              Canlı TV Pano
            </a>
          </div>

          <div className="mt-4 pt-3 border-t border-[var(--border-glass)] flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              KVKK Uyumlu • Canlı Senkron
            </span>
            <span>Personel Portalı</span>
          </div>
        </div>
      </motion.div>

      <div className="text-center text-[11px] text-[var(--text-muted)]">
        Turgut Özal Ortaokulu • Pursaklar, Ankara (Kurum Kodu: 725531)
      </div>
    </div>
  );
};
