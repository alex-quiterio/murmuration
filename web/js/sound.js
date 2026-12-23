// Everything you hear is made here: wind, the hush of ten thousand wings, the seven nearest beating around you,
// and music that is only in tune when you are.
import { Music } from './music.js';
export class Sound {
  constructor() { this.on = false; }
  start(ctx = new (window.AudioContext || window.webkitAudioContext)()) {
    if (this.c) { this.c.resume?.(); this.on = true; return; } const c = this.c = ctx, sr = c.sampleRate; this.on = true;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(comp); const cap = c.createDynamicsCompressor(); cap.threshold.value = -5; cap.knee.value = 3; cap.ratio.value = 20; cap.attack.value = .002; cap.release.value = .12; comp.connect(cap); cap.connect(c.destination); this.master.gain.setTargetAtTime(.9, c.currentTime, 1.2);
    let s = 1; const r = () => { s = (s * 16807) % 2147483647; return s / 1073741823.5 - 1; };
    const buf = (sec, fn, ch = 1) => { const b = c.createBuffer(ch, sec * sr, sr); for (let k = 0; k < ch; k++) fn(b.getChannelData(k), k); return b; };
    const white = buf(6, d => { for (let i = 0; i < d.length; i++) d[i] = r(); }, 2), brown = buf(8, d => { let y = 0; for (let i = 0; i < d.length; i++) { y = y * .996 + r() * .07; d[i] = y; } const n = sr >> 1; for (let i = 0; i < n; i++) { const w = i / n; d[i] = d[i] * w + d[d.length - n + i] * (1 - w); } }, 2);
    const loop = (b, dst, rate = 1) => { const n = c.createBufferSource(); n.buffer = b; n.loop = true; n.loopEnd = b.duration - (b === brown ? .5 : 0); n.playbackRate.value = rate; n.connect(dst); n.start(0, 0); return n; }, G = (v, d) => { const g = c.createGain(); g.gain.value = v; g.connect(d); return g; }, Fl = (t, f, q, d) => { const n = c.createBiquadFilter(); n.type = t; n.frequency.value = f; n.Q.value = q; n.connect(d); return n; };
    // a small hall of open air
    const ir = buf(3.2, d => { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = r() * Math.exp(-t * 2.1) * Math.min(1, t * 40) * .5; } }, 2), cv = c.createConvolver(); cv.buffer = ir; const wet = this.wet = G(.55, cv); cv.connect(this.master);
    this.wind = G(0, this.master); this.windF = Fl('lowpass', 500, .4, Fl('highpass', 95, .5, this.wind)); loop(brown, this.windF);
    this.hush = G(0, this.master); this.hushF = Fl('bandpass', 1500, .55, this.hush); loop(white, this.hushF, .8); this.hush.connect(this.wet);
    // one wing beat: a soft push of air, then the smaller return stroke
    const beat = buf(.8, d => { let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, p = (t * 10) % 1, e = Math.exp(-((p - .22) ** 2) / .008) + .35 * Math.exp(-((p - .70) ** 2) / .006); lp += (r() - lp) * .34; d[i] = lp * e; } });
    this.wings = []; for (let i = 0; i < 8; i++) { const p = c.createStereoPanner(); p.connect(this.master); const g = G(0, p), f = Fl('bandpass', 700 + 70 * i, .7, g), n = loop(beat, f, .92 + .03 * i); this.wings.push({ p, g, n }); }
    this.music = new Music(c, this.master, this.wet); if (this.song) this.music.set(this.song);
  }
  note(k, vol = 1) { if (!this.on || !this.c) return; const c = this.c, t = c.currentTime, f = [440, 554.37, 659.25, 739.99, 880, 1108.73, 1318.5, 1479.98][k % 8]; for (const [m, a, d] of [[1, .10, 2.8], [2.01, .035, 1.6], [3.98, .012, .7]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * vol, t + .012); g.gain.exponentialRampToValueAtTime(1e-4, t + d); o.connect(g); g.connect(this.wet); g.connect(this.master); o.start(t); o.stop(t + d); } }
  // s: { z zoom, speed, turn, alarm, wings:[{pan,near}], follow 0..1, near distance to flock, down }
  tick(s) {
    if (!this.on || !this.c) return; const t = this.c.currentTime, set = (p, v, k = .12) => { if (v === v) p.setTargetAtTime(v, t, k); }, close = 1 - Math.min(1, s.z * 1.8), calm = 1 - .5 * Math.min(1, Math.max(0, (s.coh - .5) / .45)); // the air falls quiet around a flock that flies as one
    set(this.wind.gain, (.10 + .22 * close * Math.min(1.6, s.speed / 13) + .06 * s.z) * calm, .4); set(this.windF.frequency, 260 + 620 * close * s.speed / 12 + 200 * s.lean);
    set(this.hush.gain, (.014 + .085 * Math.min(1.5, s.turn / 9) + .11 * s.alarm) * s.loud * (1 + .7 * s.z) * calm, .2); set(this.hushF.frequency, 900 + 1500 * Math.min(1, s.turn / 14) + 900 * s.alarm, .25);
    this.wings.forEach((w, i) => { const q = s.wings[i]; set(w.g.gain, q ? .98 * close * q.near * q.amp : 0, .07); if (q) { set(w.p.pan, q.pan, .07); set(w.n.playbackRate, q.rate, .1); } });
    this.music.tick(s, s.beats);
  }
  place(song) { this.song = song; if (this.music) this.music.set(song); }
  dim(on) { if (this.c && this.on) this.master.gain.setTargetAtTime(on ? .12 : .9, this.c.currentTime, on ? .14 : .7); }
  mute() { if (this.c) { this.on = !this.on; this.master.gain.setTargetAtTime(this.on ? .9 : 0, this.c.currentTime, .15); } return this.on; }
}
