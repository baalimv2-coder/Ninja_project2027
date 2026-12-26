const EFFECTS = {
  jump: { frequency: 260, endFrequency: 430, duration: 0.12, type: 'triangle', volume: 0.08 },
  attack: { frequency: 190, endFrequency: 90, duration: 0.09, type: 'sawtooth', volume: 0.06 },
  shuriken: { frequency: 680, endFrequency: 340, duration: 0.1, type: 'triangle', volume: 0.05 },
  'enemy-hit': { frequency: 120, endFrequency: 70, duration: 0.12, type: 'square', volume: 0.07 },
  'player-hit': { frequency: 95, endFrequency: 45, duration: 0.22, type: 'sawtooth', volume: 0.09 },
  'enemy-down': { frequency: 180, endFrequency: 55, duration: 0.25, type: 'triangle', volume: 0.08 },
  'enemy-shot': { frequency: 310, endFrequency: 180, duration: 0.16, type: 'sine', volume: 0.05 },
  victory: { frequency: 440, endFrequency: 880, duration: 0.55, type: 'triangle', volume: 0.09 },
  gameover: { frequency: 220, endFrequency: 70, duration: 0.65, type: 'sawtooth', volume: 0.08 }
};

export class Sound {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  ensure() {
    if (!this.context) {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
    }
    if (this.context.state === 'suspended') {
      this.context.resume().catch(() => {});
    }
  }

  toggle() {
    this.muted = !this.muted;
    return this.muted;
  }

  play(name) {
    const effect = EFFECTS[name];
    if (!effect || this.muted) return;
    this.ensure();
    if (!this.context) return;

    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = effect.type;
    oscillator.frequency.setValueAtTime(effect.frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(effect.endFrequency, now + effect.duration);
    gain.gain.setValueAtTime(effect.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + effect.duration);
    oscillator.connect(gain);
    gain.connect(this.context.destination);
    oscillator.start(now);
    oscillator.stop(now + effect.duration);
  }
}
