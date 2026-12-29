// Sunbreak Curling Club — all sound is synthesized with WebAudio, no audio files.
// A low filtered-noise rumble follows the sliding stone, granite clacks mark
// collisions, short noise swishes follow the brooms, and a little marimba-ish
// chime celebrates a scored end. Everything is created lazily on first input
// so browsers never block an AudioContext before a user gesture.

export class ClubAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
    this.rumbleFilter = null;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    // Looping white-noise buffer shared by the rumble and the broom swishes.
    const len = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    let seed = 1234567;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = (seed / 0x40000000) - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    this.rumbleFilter = this.ctx.createBiquadFilter();
    this.rumbleFilter.type = 'lowpass';
    this.rumbleFilter.frequency.value = 320;
    this.rumbleGain = this.ctx.createGain();
    this.rumbleGain.gain.value = 0;
    src.connect(this.rumbleFilter).connect(this.rumbleGain).connect(this.ctx.destination);
    src.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.setRumble(0);
    return this.muted;
  }

  // speed 0..1 of the fastest moving stone; sweeping brightens the hiss.
  setRumble(speed, sweeping = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const level = Math.min(0.22, speed * 0.2 + sweeping * 0.05);
    this.rumbleGain.gain.setTargetAtTime(level, t, 0.08);
    this.rumbleFilter.frequency.setTargetAtTime(240 + speed * 700 + sweeping * 900, t, 0.08);
  }

  clack(strength = 0.5) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1450 + strength * 900, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.07);
    gain.gain.setValueAtTime(Math.min(0.5, 0.12 + strength * 0.45), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  swish() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 1.6;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2600;
    filter.Q.value = 0.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.10, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t, Math.random());
    src.stop(t + 0.25);
  }

  release() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.16);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  chime(win = true) {
    if (!this.ctx || this.muted) return;
    const notes = win ? [523.25, 659.25, 783.99, 1046.5] : [392, 329.63, 261.63];
    notes.forEach((freq, i) => {
      const t = this.ctx.currentTime + i * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }
}
