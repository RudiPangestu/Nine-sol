// Audio prosedural (WebAudio) — SFX sintesis + musik pentatonik.
// Diadaptasi dari versi Canvas 2D.
export const AudioSys = {
  ctx: null, master: null, muted: false, nextPluck: 0,

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.45;
      this.master.connect(this.ctx.destination);
      for (const [f, v] of [[55, 0.035], [110.3, 0.018]]) { // drone rendah
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = 'sine'; o.frequency.value = f; g.gain.value = v;
        o.connect(g); g.connect(this.master); o.start();
      }
    } catch (e) { /* audio tidak tersedia */ }
  },

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.45;
  },

  tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(slideTo, 1), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  },

  noise(dur, vol = 0.2, filterFreq = 2000, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0);
  },

  slash()  { this.noise(0.08, 0.14, 4500); this.tone(700, 0.07, 'sawtooth', 0.05, 180); },
  hit()    { this.noise(0.06, 0.2, 1200); this.tone(170, 0.08, 'square', 0.1, 90); },
  parry()  { this.tone(1320, 0.16, 'sine', 0.22); this.tone(1980, 0.12, 'sine', 0.12, null, 0.02); this.noise(0.05, 0.1, 6000); },
  hurt()   { this.tone(140, 0.22, 'sawtooth', 0.2, 60); this.noise(0.12, 0.18, 900); },
  dash()   { this.noise(0.12, 0.1, 2400); },
  jump()   { this.tone(300, 0.09, 'triangle', 0.07, 520); },
  explode(){ this.noise(0.5, 0.42, 500); this.tone(70, 0.4, 'sine', 0.3, 35); },
  seal()   { this.tone(880, 0.18, 'square', 0.09, 440); this.tone(1760, 0.1, 'sine', 0.07); },
  heal()   { this.tone(523, 0.2, 'sine', 0.12); this.tone(659, 0.25, 'sine', 0.12, null, 0.12); },
  qi()     { this.tone(987, 0.12, 'sine', 0.1, 1320); },
  kill()   { this.noise(0.2, 0.22, 800); this.tone(220, 0.2, 'sawtooth', 0.1, 60); },
  roar()   { this.tone(85, 0.7, 'sawtooth', 0.28, 45); this.noise(0.6, 0.25, 350); },
  shoot()  { this.tone(520, 0.1, 'square', 0.08, 220); },

  pluck() {
    const notes = [220, 246.9, 293.7, 329.6, 392, 440, 523.3];
    const f = notes[Math.floor(Math.random() * notes.length)];
    this.tone(f, 1.3, 'triangle', 0.075);
    this.tone(f, 1.0, 'triangle', 0.035, null, 0.22); // gema
  },

  updateMusic(dt, bossActive) {
    if (!this.ctx || this.muted) return;
    this.nextPluck -= dt;
    if (this.nextPluck <= 0) {
      this.pluck();
      this.nextPluck = bossActive ? 0.35 + Math.random() * 0.4 : 0.9 + Math.random() * 1.1;
    }
  },
};
