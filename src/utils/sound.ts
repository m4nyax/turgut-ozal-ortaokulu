/**
 * Turgut Özal Ortaokulu — Uygulamaya Özel Bildirim Sesi Motoru (Web Audio API)
 * - Normal bildirim: 2 notalı kristal cam çınlaması (A5 → E6)
 * - Acil bildirim (Güvenlik / Acil Duyuru): Yüksek dikkat çekici 3 vuruşlu uyarı tonu
 */
export function playAppNotificationSound(kind: 'normal' | 'urgent' | 'message' = 'normal'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (
      freq: number,
      startOffset: number,
      duration: number,
      type: OscillatorType = 'sine',
      volume = 0.08
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(volume, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (kind === 'urgent') {
      // Distinctive 3-pulse urgent school alert tone
      playTone(880, 0, 0.16, 'triangle', 0.14);
      playTone(1174.66, 0.18, 0.16, 'triangle', 0.14);
      playTone(880, 0.38, 0.24, 'triangle', 0.15);
    } else if (kind === 'message') {
      // Soft single glass drop
      playTone(1046.5, 0, 0.14, 'sine', 0.07);
    } else {
      // Signature Turgut Özal 2-note chime (A5 -> E6)
      playTone(880, 0, 0.16, 'sine', 0.08);
      playTone(1318.5, 0.11, 0.24, 'sine', 0.07);
    }

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore browser autoplay restrictions
  }
}
