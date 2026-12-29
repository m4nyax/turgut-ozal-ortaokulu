/**
 * Turgut Özal Ortaokulu — Özel Bildirim Sesi Sentezleyicisi (Web Audio API)
 * Paylaşımlı, ilk kullanıcı etkileşiminde otomatik kilidi açılan AudioContext mimarisi:
 * iOS Safari ve Android Chrome'da arka plandan gelen SSE Acil Güvenlik / Mesaj sesleri güvenilir çalar.
 * 1. 'normal'  — Standart Duyuru / Sınav & Görev: Sıcak kristal 3-notalı armonik çan (F5 -> A5 -> C6)
 * 2. 'message' — Yeni Mesaj: Yumuşak çift damla / marimba dokunuşu (G5 -> D6)
 * 3. 'urgent'  — Acil Güvenlik (SOS): Yüksek öncelikli, net 4-darbeli uyarı akoru
 */
let sharedAudioCtx: AudioContext | null = null;
let unlockListenersAttached = false;

function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

function attachAudioUnlockListeners(): void {
  if (typeof window === 'undefined' || unlockListenersAttached) return;
  unlockListenersAttached = true;

  const unlock = () => {
    try {
      const ctx = getSharedAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      // Silent 1-sample buffer unlocks iOS Safari Web Audio reliably
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore unlock errors
    }
  };

  window.addEventListener('pointerdown', unlock, { passive: true, capture: true });
  window.addEventListener('touchstart', unlock, { passive: true, capture: true });
  window.addEventListener('keydown', unlock, { passive: true, capture: true });
}

if (typeof window !== 'undefined') {
  attachAudioUnlockListeners();
}

export function playAppNotificationSound(
  kind: 'normal' | 'urgent' | 'message' = 'normal'
): void {
  if (typeof window === 'undefined') return;
  attachAudioUnlockListeners();

  const runSynth = (ctx: AudioContext) => {
    const now = ctx.currentTime + 0.01;

    const playHarmonicNote = (
      freq: number,
      startOffset: number,
      duration: number,
      primaryType: OscillatorType = 'sine',
      volume = 0.085,
      overtoneRatio = 2,
      overtoneMix = 0.22
    ) => {
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, now + startOffset);
      masterGain.gain.exponentialRampToValueAtTime(volume, now + startOffset + 0.014);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      masterGain.connect(ctx.destination);

      const osc1 = ctx.createOscillator();
      osc1.type = primaryType;
      osc1.frequency.setValueAtTime(freq, now + startOffset);
      osc1.connect(masterGain);
      osc1.start(now + startOffset);
      osc1.stop(now + startOffset + duration + 0.02);

      if (overtoneMix > 0) {
        const overGain = ctx.createGain();
        overGain.gain.setValueAtTime(overtoneMix, now + startOffset);
        const osc2 = ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * overtoneRatio, now + startOffset);
        osc2.connect(overGain);
        overGain.connect(masterGain);
        osc2.start(now + startOffset);
        osc2.stop(now + startOffset + duration + 0.02);
      }
    };

    if (kind === 'urgent') {
      // High-priority SOS Emergency Alert: unmistakable 4-pulse authoritative pattern
      playHarmonicNote(880, 0.0, 0.15, 'triangle', 0.16, 1.5, 0.3);
      playHarmonicNote(1174.66, 0.16, 0.15, 'triangle', 0.16, 1.5, 0.3);
      playHarmonicNote(880, 0.34, 0.15, 'triangle', 0.16, 1.5, 0.3);
      playHarmonicNote(1396.91, 0.5, 0.28, 'triangle', 0.18, 2, 0.25);
    } else if (kind === 'message') {
      // Pleasant soft double bubble-pluck (G5 -> D6)
      playHarmonicNote(783.99, 0.0, 0.11, 'sine', 0.075, 2, 0.15);
      playHarmonicNote(1174.66, 0.075, 0.18, 'sine', 0.08, 2, 0.12);
    } else {
      // Standard Announcement / Duty Chime: warm iOS-inspired crystal fifth (F5 -> A5 -> C6)
      playHarmonicNote(698.46, 0.0, 0.2, 'sine', 0.08, 2, 0.18);
      playHarmonicNote(880.0, 0.09, 0.22, 'sine', 0.08, 2, 0.16);
      playHarmonicNote(1046.5, 0.18, 0.34, 'sine', 0.085, 2, 0.14);
    }
  };

  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          if (ctx.state === 'running') runSynth(ctx);
        })
        .catch(() => {});
    } else if (ctx.state === 'running') {
      runSynth(ctx);
    }
  } catch {
    // Ignore browser autoplay policy blocks prior to user gesture
  }
}
