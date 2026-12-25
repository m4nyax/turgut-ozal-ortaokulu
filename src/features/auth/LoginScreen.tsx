import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Lock, Mail, Moon, Shield, Smartphone, Sun } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { GlassBadge, GlassButton, inputClass, labelClass } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';

export const LoginScreen: React.FC = () => {
  const { loginWithCredentials, resolvedTheme, cycleTheme, setPwaModalOpen } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    <div className="min-h-screen app-canvas flex flex-col justify-between safe-top safe-bottom px-4 py-6 sm:py-10">
      {/* Top bar */}
      <div className="w-full max-w-4xl mx-auto flex items-center justify-between">
        <GlassBadge variant="outline">
          <span className="w-1.5 h-1.5 rounded-full bg-[#CCFF00]" />
          Kurum İçi Yönetim Sistemi
        </GlassBadge>
        <div className="flex items-center gap-2">
          <GlassButton size="sm" variant="secondary" onClick={() => setPwaModalOpen(true)}>
            <Smartphone className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Telefona Ekle</span>
          </GlassButton>
          <GlassButton
            size="sm"
            variant="secondary"
            onClick={cycleTheme}
            aria-label="Tema Değiştir"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5" />
            )}
          </GlassButton>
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
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`${inputClass} pl-10`}
                  autoComplete="current-password"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-[var(--text-primary)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-primary)] font-medium">
                {error}
              </div>
            )}

            <GlassButton
              type="submit"
              variant="primary"
              size="lg"
              disabled={submitting}
              className="w-full"
            >
              {submitting ? 'Doğrulanıyor...' : 'Sisteme Giriş Yap'}
              <ArrowRight className="w-4 h-4" />
            </GlassButton>
          </form>

          <div className="mt-6 pt-4 border-t border-[var(--border-glass)] flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              KVKK Uyumlu • Canlı Senkron
            </span>
            <span>Personel Portalı</span>
          </div>
        </div>
      </motion.div>

      <div className="text-center text-[11px] text-[var(--text-muted)]">
        Turgut Özal Ortaokulu • Pursaklar, Ankara
      </div>
    </div>
  );
};
