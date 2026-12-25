import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Lock,
  Mail,
  Moon,
  Shield,
  Smartphone,
  Sun,
  UserCheck,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { GlassBadge, GlassButton, inputClass, labelClass } from '@/components/ui/GlassUI';
import { useApp } from '@/context/AppContext';

const DEMO_ACCOUNTS = [
  { id: 'u-principal', label: 'Okul Müdürü', name: 'Ahmet Kaya', tag: 'Tam Yetki' },
  { id: 'u-admin-1', label: 'Müdür Yardımcısı', name: 'Selma Demir', tag: 'İdare' },
  { id: 'u-teacher-1', label: 'Öğretmen', name: 'Elif Şahin', tag: 'Türkçe' },
  { id: 'u-staff-memur-1', label: 'Memur', name: 'İsmail Polat', tag: 'İdari İşler' },
  { id: 'u-staff-hizmetli-1', label: 'Hizmetli', name: 'Ramazan Tekin', tag: 'Bakım/Destek' },
  { id: 'u-staff-guvenlik-1', label: 'Güvenlik', name: 'Mustafa Yalçın', tag: 'Ana Kapı' },
];

export const LoginScreen: React.FC = () => {
  const { loginWithCredentials, loginAsUser, resolvedTheme, cycleTheme, setPwaModalOpen } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password.trim()) {
      setError('Lütfen e-posta ve şifre alanlarını doldurun.');
      return;
    }
    const status = loginWithCredentials(email, password);
    if (status === 'invalid_password') {
      setError('Şifre hatalı. Lütfen tekrar deneyin.');
    } else if (status === 'not_found') {
      setError('Bu e-posta ile kayıtlı aktif bir hesap bulunamadı. Hızlı Demo Girişi kullanabilirsiniz.');
    }
  };

  return (
    <div className="min-h-screen app-canvas flex flex-col justify-between safe-top safe-bottom px-4 py-6 sm:py-10">
      {/* Top minimal controls */}
      <div className="w-full max-w-5xl mx-auto flex items-center justify-between">
        <GlassBadge variant="outline">
          <span className="w-1.5 h-1.5 rounded-full bg-[#CCFF00]" />
          İç Yönetim Ekosistemi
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

      {/* Main Centered Login + Demo Switcher */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-4xl mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
      >
        {/* Left: Brand + Login Form */}
        <div className="lg:col-span-6 glass-panel rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex justify-center mb-6">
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

              <GlassButton type="submit" variant="primary" size="lg" className="w-full">
                Sisteme Giriş Yap
                <ArrowRight className="w-4 h-4" />
              </GlassButton>
            </form>
          </div>

          <div className="mt-6 pt-4 border-t border-[var(--border-glass)] flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              KVKK Uyumlu Kurum İçi Sistem
            </span>
            <span>Faz 1 • Personel</span>
          </div>
        </div>

        {/* Right: Quick Demo Login Cards */}
        <div className="lg:col-span-6 glass-panel rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[var(--accent-ink)]" />
                Hızlı Demo Girişi
              </h2>
              <GlassBadge variant="lime">6 Rol</GlassBadge>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mb-5 leading-relaxed">
              Her rolün kendi kokpitini, yetkilerini ve iş akışlarını tek dokunuşla deneyimleyin.
              Oturum içinde dilediğiniz zaman rol değiştirebilirsiniz.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => loginAsUser(acc.id)}
                  className="group text-left p-3.5 rounded-2xl glass-pill hover:border-[#CCFF00] transition-all cursor-pointer flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--text-primary)] group-hover:text-[var(--text-primary)]">
                      {acc.label}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full border border-[var(--border-glass)] text-[var(--text-secondary)] group-hover:border-[#CCFF00] group-hover:bg-[#CCFF00] group-hover:text-[#0A0A0A] transition-colors font-medium">
                      {acc.tag}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--text-secondary)]">{acc.name}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[#CCFF00] group-hover:translate-x-0.5 transition-all" />
                  </div>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-5 text-[11px] text-[var(--text-muted)] leading-relaxed">
            Not: Tüm veriler tarayıcınızda yerel olarak saklanır; yaptığınız duyuru, iş emri, izin
            ve ikame değişiklikleri sayfa yenilense de korunur.
          </p>
        </div>
      </motion.div>

      <div className="text-center text-[11px] text-[var(--text-muted)]">
        Turgut Özal Ortaokulu • Pursaklar, Ankara
      </div>
    </div>
  );
};
