class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private musicEnabled = false;
  private hapticsEnabled = true;
  private isBossTempo = false;
  private ambientTimeout: number | null = null;
  private noteIndex = 0;

  private ensureCtx(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public configure(sound: boolean, music: boolean, haptics: boolean) {
    this.enabled = sound;
    this.hapticsEnabled = haptics;
    if (this.musicEnabled !== music) {
      this.musicEnabled = music;
      if (music && sound) {
        this.startAmbientLoop();
      } else {
        this.stopAmbientLoop();
      }
    } else if (music && sound && this.ambientTimeout === null) {
      this.startAmbientLoop();
    }
    if (!sound) {
      this.stopAmbientLoop();
    }
  }

  public setBossMode(isBoss: boolean) {
    this.isBossTempo = isBoss;
  }

  public vibrate(ms = 18) {
    if (!this.hapticsEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(ms);
      }
    } catch {
      // ignore
    }
  }

  public playTap() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.055);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playDash() {
    const ctx = this.ensureCtx();
    this.vibrate(20);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.14);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playHit(isCrit = false, comboChain = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const semitoneBoost = Math.pow(1.05946, Math.min(12, comboChain));
    osc.type = isCrit ? 'sawtooth' : 'triangle';
    const baseFreq = isCrit ? 340 * semitoneBoost : 210 * semitoneBoost;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + (isCrit ? 0.12 : 0.07));
    gain.gain.setValueAtTime(isCrit ? 0.11 : 0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isCrit ? 0.13 : 0.075));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
    if (isCrit) this.vibrate(22);
  }

  public playMerge(tier: number) {
    const ctx = this.ensureCtx();
    this.vibrate(30);
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = 392 * Math.pow(1.12, Math.min(6, tier));
    [base, base * 1.25, base * 1.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.11, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.19);
    });
  }

  public playUltimate() {
    const ctx = this.ensureCtx();
    this.vibrate(45);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.28);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playCoinCollect() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1174, now + 0.045);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playReactionExplosion() {
    const ctx = this.ensureCtx();
    this.vibrate(28);
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.22);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  private scheduleNextAmbientNote() {
    if (!this.enabled || !this.musicEnabled || typeof window === 'undefined') {
      this.ambientTimeout = null;
      return;
    }
    const calmScale = [220, 261.63, 293.66, 329.63, 392.0, 329.63, 293.66, 246.94];
    const bossScale = [146.83, 174.61, 220, 207.65, 174.61, 261.63, 246.94, 196.0];
    const scale = this.isBossTempo ? bossScale : calmScale;
    const stepMs = this.isBossTempo ? 360 : 620;

    const ctx = this.ensureCtx();
    if (ctx) {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = this.isBossTempo ? 'triangle' : 'sine';
      const freq = scale[this.noteIndex % scale.length];
      this.noteIndex++;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(this.isBossTempo ? 0.03 : 0.022, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + (this.isBossTempo ? 0.34 : 0.55));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + (this.isBossTempo ? 0.36 : 0.58));
    }

    this.ambientTimeout = window.setTimeout(() => this.scheduleNextAmbientNote(), stepMs);
  }

  private startAmbientLoop() {
    if (this.ambientTimeout !== null || typeof window === 'undefined') return;
    this.scheduleNextAmbientNote();
  }

  private stopAmbientLoop() {
    if (this.ambientTimeout !== null) {
      clearTimeout(this.ambientTimeout);
      this.ambientTimeout = null;
    }
  }
}

export const soundEngine = new SoundEngine();
