// The music is the coherence. Seven voices, one for each neighbour: a bird that is not flying your way is out of tune with you.
// Fly as one and they slide into the same chord, the chords begin to move, and your own wingbeat starts to play.
const m2f = m => 440 * 2 ** ((m - 69) / 12), { min, max } = Math, cl = (x, a, b) => min(b, max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const SONGS = {
  marsh: { bar: 6.4, chords: [[38, 50, 57, 61, 64, 66, 69], [35, 50, 54, 57, 61, 66, 69], [31, 50, 55, 59, 62, 66, 69], [33, 49, 57, 61, 64, 66, 71]], scale: [62, 64, 66, 69, 71, 73, 74, 76, 78, 81], pluck: [1, .28, .09], wave: 'triangle' },
  flats: { bar: 7.2, chords: [[36, 48, 55, 59, 62, 64, 67], [33, 48, 55, 57, 60, 64, 71], [29, 48, 53, 57, 60, 64, 67], [31, 50, 55, 59, 62, 64, 69]], scale: [60, 62, 64, 67, 69, 71, 72, 74, 76, 79], pluck: [1, .10, .22], wave: 'sine' },
  desert: { bar: 5.6, chords: [[40, 52, 59, 62, 66, 67, 71], [36, 52, 55, 59, 64, 66, 71], [33, 52, 57, 60, 64, 67, 71], [38, 50, 57, 61, 64, 66, 69]], scale: [64, 66, 67, 71, 74, 76, 78, 79, 83, 86], pluck: [1, .42, .20], wave: 'triangle' },
  sea: { bar: 7.6, chords: [[37, 49, 56, 59, 63, 64, 68], [33, 49, 56, 57, 61, 64, 71], [40, 52, 56, 59, 63, 66, 68], [35, 51, 54, 59, 61, 66, 68]], scale: [61, 63, 64, 68, 71, 73, 75, 76, 80, 83], pluck: [1, .20, .14], wave: 'triangle' },
};
export class Music {
  constructor(c, out, hall) {
    this.c = c; this.out = out; this.hall = hall; this.song = SONGS.marsh; this.k = 0; this.bar = 0; this.next = 0; this.beat = 0; this.step = 0; this.was = 0; this.last = 0; this.lv = 0; const G = (v, d) => { const g = c.createGain(); g.gain.value = v; g.connect(d); return g; };
    this.bus = G(0, out); this.bus.connect(hall); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 500; this.lp.Q.value = .4; this.lp.connect(this.bus);
    this.v = this.song.chords[0].map((n, i) => { const pan = c.createStereoPanner(); pan.pan.value = [0, -.5, .5, -.75, .75, -.3, .3][i]; pan.connect(this.lp); const g = G(0, pan), o = ['triangle', 'sawtooth', 'sine'].map((type, k) => { const w = c.createOscillator(); w.type = type; w.frequency.value = m2f(n) * (k === 2 ? 2 : 1); w.detune.value = k === 1 ? 5 : 0; w.connect(G([.55, .13, .16][k], g)); w.start(); return w; }); return { g, o, ph: i * 1.7 }; });
    this.bass = c.createOscillator(); this.bass.type = 'triangle'; this.bass.frequency.value = m2f(this.song.chords[0][0]); this.bg = G(0, out); this.bass.connect(this.bg); this.bass.start();
    this.high = [0, 1].map(k => { const o = c.createOscillator(), g = G(0, hall); o.type = 'sine'; o.frequency.value = m2f(this.song.chords[0][4 + k] + 24); o.connect(g); o.start(); return { o, g }; }); // a glassy octave that only the best flying brings
  }
  set(name) { this.song = SONGS[name] || SONGS.marsh; this.k = 0; this.next = 0; }
  // s: { coh 0..1, tune [7], alarm, lift } and beats: how many times your wings have beaten
  tick(s, beats) {
    const c = this.c, t = c.currentTime, dt = min(.1, max(0, t - this.last)); this.last = t; const set = (p, v, k) => p.setTargetAtTime(v, t, k), h = cl(s.coh, 0, 1), open = ss(.35, .95, h), S = this.song;
    if (t >= this.next && (h > .42 || !this.next)) { if (this.next) this.k = (this.k + 1) % S.chords.length; const ch = S.chords[this.k]; this.v.forEach((v, i) => v.o.forEach((o, k) => set(o.frequency, m2f(ch[i]) * (k === 2 ? 2 : 1), .10 + .05 * i))); set(this.bass.frequency, m2f(ch[0]), .08); this.high.forEach((q, k) => set(q.o.frequency, m2f(ch[4 + k] + 24), .3)); this.next = t + S.bar; }
    this.v.forEach((v, i) => { const a = s.tune[i] ?? h, off = (1 - a) ** 1.3 * 95 + (1 - open) * 16, w = Math.sin(t * (.23 + .06 * i) + v.ph) + .5 * Math.sin(t * .61 + v.ph * 2); v.o.forEach((o, k) => set(o.detune, off * w + (k === 1 ? 5 : 0), .16)); set(v.g.gain, (.30 + .70 * a) * [.9, .8, .75, .65, .6, .55, .5][i] * (i > 3 ? .15 + .85 * ss(.30, .75, h) : 1), .22); });
    const al = cl(s.alarm || 0, 0, 1); set(this.lp.frequency, (320 + 2600 * open ** 1.6) * (1 - .55 * al), .35); set(this.bus.gain, (.060 + .270 * open) * (1 - .25 * al), .5); set(this.bg.gain, .095 * ss(.45, .9, h), .6); this.high.forEach((q, i) => set(q.g.gain, .026 * ss(.80, 1, h) * (1 + .5 * Math.sin(t * (.9 + .3 * i))), .4));
    if (h > .80 && this.was < .80 && t - (this.rang || -9) > 6) { this.rang = t; [0, 2, 4, 6, 8].forEach((k, i) => this.pluck(S.scale[(k + this.k) % S.scale.length], .85 - .1 * i, .09 * i, (i - 2) * .3)); } if (h > .8) this.full = true; else if (h < .5 && this.full) { this.full = false; [6, 4, 2, 0].forEach((k, i) => this.pluck(S.scale[k] - 12, .55 - .08 * i, .13 * i, (1.5 - i) * .3)); } this.was = h;
    if (beats - this.beat >= 4 || beats < this.beat) { this.beat = beats; this.step++; if (h > .62) { const p = this.step % 16, r = S.scale, pat = [0, 3, 5, 7, 4, 6, 3, 8, 1, 4, 6, 9, 5, 7, 4, 2][p]; if (h > .78 || p % 2 === 0) this.pluck(r[(pat + this.k * 2) % r.length] + (p % 8 === 7 && h > .9 ? 12 : 0), (.20 + .45 * ss(.62, 1, h)) * (p % 4 ? .7 : 1), 0, Math.sin(this.step * 1.9) * .6); } }
  }
  pluck(n, vol = 1, after = 0, pan = 0) {
    const c = this.c, t = c.currentTime + .015 + after, f = m2f(n), P = c.createStereoPanner(); P.pan.value = cl(pan, -1, 1); P.connect(this.hall); const dry = c.createGain(); dry.gain.value = .5; P.connect(dry); dry.connect(this.out);
    [1, 2.002, 3.01].forEach((m, k) => { const o = c.createOscillator(), g = c.createGain(); o.type = k ? 'sine' : this.song.wave; o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.15 * vol * this.song.pluck[k], t + .006); g.gain.exponentialRampToValueAtTime(1e-4, t + [1.9, 1.1, .5][k]); o.connect(g); g.connect(P); o.start(t); o.stop(t + 2); });
  }
}
