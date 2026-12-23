// The flock, seen from JavaScript. The heavy arithmetic is in core/flock.c (compiled to flock.wasm.js);
// this file holds the parts with intentions: the flock's own restlessness, the falcon, and you.
import wasm64 from './flock.wasm.js';
import { BIRDS, PLACES, HUNTERS } from './kinds.js';
const { sin, cos, min, max, sqrt, exp, PI, floor, hypot } = Math;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const G = 9.81, K = 7, N = 10000, DT = 1 / 60;
const bytes = Uint8Array.from(atob(wasm64), c => c.charCodeAt(0));
const mod = new WebAssembly.Module(bytes);
const SET = ['t', 'spacing', 'V0', 'hx', 'hy', 'hz', 'range', 'floor', 'ceil', 'gx', 'gy', 'gz', 'gk', 'roost', 'fon', 'fx', 'fy', 'fz', 'fvx', 'fvy', 'fvz', 'pi', 'pon', 'px', 'py', 'pwill', 'air', 'coh', 'edgec', 'ali', 'copy', 'mass', 'sep', 'wake', 'sunx', 'suny', 'sunz', 'tick', 'sync',
  'beat', 'glide', 'lag', 'lim', 'rollr', 'vlo', 'vhi', 'veer', 'jink', 'wheel', 'landy', 'windx', 'windz', 'gust', 'fon2', 'fx2', 'fy2', 'fz2', 'fvx2', 'fvy2', 'fvz2', 'th0'];
const ST = ['cx', 'cy', 'cz', 'vx', 'vy', 'vz', 'polar', 'nnd', 'alarm', 'turn', 'live', 'pairs', 'plx', 'ply', 'plz', 'ox', 'oy', 'oz', 'speed', 'land', 'rise', 'kick'];

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

const LEASH = globalThis.LEASH_K ?? [1.5, 2.6, .6, .15, .45]; // the gap to the nearest bird where you start to bank back and where it is all you do (metres), how firmly, and the angle from the others' heading where your pull starts to fade and is gone (radians)
const G_ = globalThis.GAME_K ?? {}; // the game of staying in tune, all in one place
const GAME = { fill: .13, base: .048, free: 1.7, grip: .55, gap: 5.5, gapMin: 2.6, turn: .35, turnMax: .8, tight: .28, over: 24, drain: .42, lead: 14, refill: 8, bank: .3, ...G_ };
const HELP = .8; // how firm the steadying hand is, 0 to 1
export class Flock {
  constructor(seed = 7, bird = 'starling', place) {
    const X = this.x = new WebAssembly.Instance(mod, {}).exports, B = X.memory.buffer, F = (n, k) => new Float32Array(B, X['ptr_' + n](), k), n = this.n = N;
    for (const k of ['p', 'v', 'u', 'soc', 'steer', 'idea']) this[k] = F(k, n * 3);
    for (const k of ['ic', 'it', 'ia', 'al', 'zig', 'rest', 'edge', 'd1', 'phase', 'flap', 'fold', 'gl', 'quirk', 'depth']) this[k] = F(k, n);
    this.den = F('den', 48 * 20 * 48); this.lastT = F('lastT', 64); this.set = F('set', 96); this.st = F('st', 32);
    this.nb = new Int32Array(B, X.ptr_nb(), n * K); this.id = new Int32Array(B, X.ptr_id(), n); this.nn = new Int32Array(B, X.ptr_nn(), n); this.reached = new Int32Array(B, X.ptr_reached(), 64);
    this.dead = new Uint8Array(B, X.ptr_dead(), n); this.zs = new Uint8Array(B, X.ptr_zs(), n);
    // named views onto the shared settings and statistics
    this.o = {}; SET.forEach((k, i) => Object.defineProperty(this.o, k, { get: () => this.set[i], set: v => { this.set[i] = v; } }));
    this.stats = {}; ST.forEach((k, i) => Object.defineProperty(this.stats, k, { get: () => this.st[i], set: v => { this.st[i] = v; } }));
    this.become(bird, place, seed);
  }
  // choose who flies and where
  become(bird, place = BIRDS[bird].home, seed = 7) { this.bird = bird; this.kind = BIRDS[bird]; this.placeKey = place; this.place = PLACES[place]; this.hunter = HUNTERS[this.place.hunter]; this.reset(seed); }
  reset(seed = 7) {
    const { n, p, v, u, o } = this, r = this.rand = rng(seed * 7919 + 13); this.x.reseed(seed);
    const Kd = this.kind, hy = Kd.hy, V = Kd.set.V0 / 12; this.set.fill(0); this.dread = 0; this.calmed = true;
    Object.assign(o, { spacing: Kd.spacing, hy, pi: -1, sunx: -.7, suny: .1, sunz: .7, ...Kd.set, ...this.place.set }); this.warm = (this.place.warm || []).map(([x, z, r, w], k) => ({ x, z, r, w, x0: x, z0: z, k })); this.air(0);
    for (const a of [this.soc, this.steer, this.idea, this.ic, this.ia, this.al, this.zig, this.rest, this.edge, this.fold, this.depth]) a.fill(0); this.it.fill(-99); this.id.fill(0); this.dead.fill(0); this.flap.fill(.6); this.reached.fill(0);
    for (let i = 0; i < n; i++) {
      const R = Math.cbrt(r()), th = r() * 2 * PI, z = r() * 2 - 1, q = sqrt(1 - z * z), I = i * 3;
      p[I] = R * q * cos(th) * 46; p[I + 1] = hy + R * z * 9; p[I + 2] = R * q * sin(th) * 22; v[I] = (3 + r()) * V; v[I + 1] = r() - .5; v[I + 2] = (-11 + r()) * V; u[I] = 0; u[I + 1] = 1; u[I + 2] = 0;
      this.phase[i] = r() * 2 * PI; this.quirk[i] = r(); this.gl[i] = r() * 2; this.d1[i] = 1; this.zs[i] = i & 1;
    }
    Object.assign(this.stats, { cx: 0, cy: hy, cz: 0, vx: 0, vy: 0, vz: -12 * V, nnd: 1.1, live: n, polar: 1 });
    this.t = 0; this.tick = 0; this.auto = 1; this.nextIdea = 2; this.ideaId = 0; this.ideas = new Map(); this.last = null;
    this.pilot = { i: -1, on: false, x: 0, y: 0, will: 0, conv: 0, steady: 0, alone: 0, pull: [0, 0, 0], id: 0, followers: 0, coh: 0, tol: .2, in: false, was: false, held: [0, 0], al: 0, aim: 0, hand: 0, tune: new Float32Array(7), solo: 0, still: 0, press: false, fresh: true, lead: false, wind: 1, mine: 0, cue: 0, cueT: -9, last: 0, hold: 0, best: 0, next: 4, led: 0, lost: 0, go: [0, 0, -1], off: 0, step: 0 };
    this.hunters = [0, 1].map(k => ({ on: 0, p: [150, 130, -120], v: [0, 0, 20], u: [0, 1, 0], mode: 'wait', t: 0, wait: 5, target: -1, phase: k, flap: .4, fold: 0, bouts: 0, maxBouts: 3, tries: 0, k })); this.falcon = this.hunters[0]; this.falcon.caught = -1;
  }
  // columns of warm air wander slowly and breathe, a few minutes to a life
  air(dt) { const s = this.set, b = SET.indexOf('th0'), day = min(1, max(0, (this.o.suny + .055) / .06)); this.warm.forEach((h, k) => { const t = this.t || 0, a = t * .021 + k * 2.1; h.x = h.x0 + 34 * sin(a); h.z = h.z0 + 34 * cos(a * .8 + 1); h.now = h.w * day * (.72 + .28 * sin(t * .05 + k * 2.4)); s[b + k * 4] = h.x; s[b + k * 4 + 1] = h.z; s[b + k * 4 + 2] = h.r; s[b + k * 4 + 3] = h.now; }); }
  // A few birds change their mind. Everyone else only ever copies.
  suggest(list, dx, dy, dz, sure = 1, kind = 'self', id = 0) {
    if (!id) { id = ++this.ideaId; this.reached[id & 63] = 0; this.lastT[id & 63] = this.t; this.ideas.set(id, { id, kind, t: this.t, told: list.length }); if (this.ideas.size > 16) this.ideas.delete(this.ideas.keys().next().value); }
    const l = hypot(dx, dy, dz) || 1;
    for (const i of list) { const I = i * 3; this.idea[I] = dx / l; this.idea[I + 1] = dy / l; this.idea[I + 2] = dz / l; this.ic[i] = sure; this.it[i] = this.t; if (this.id[i] !== id) { this.id[i] = id; this.ia[i] = this.t; this.reached[id & 63]++; } }
    return id;
  }
  follow(id) { const o = this.ideas.get(id); return o ? { ...o, reached: this.reached[id & 63], took: this.lastT[id & 63] - o.t } : null; }
  startle(list, s = 1) { for (const i of list) if (this.rest[i] <= 0) { this.al[i] = max(this.al[i], s); this.zig[i] = 1; this.zs[i] = this.rand() < .5; this.rest[i] = 1.6; } }
  near(x, y, z, count, r = 1e9) { const a = [], r2 = r * r; for (let i = 0; i < this.n; i++) { const I = i * 3, X = this.p[I] - x, Y = this.p[I + 1] - y, Z = this.p[I + 2] - z, d = X * X + Y * Y + Z * Z; if (d < r2 && !this.dead[i]) a.push([d, i]); } a.sort((m, k) => m[0] - k[0]); return a.slice(0, count).map(e => e[1]); }

  mind(dt) {                                              // the flock's own restlessness
    const S = this.stats, o = this.o; this.nextIdea -= dt; const cx = S.cx, cz = S.cz, vx = S.vx, vz = S.vz;
    const hx = o.hx - cx, hz = o.hz - cz, hd = hypot(hx, hz) + 1e-3, vl = hypot(vx, vz) + 1e-3, out = hd > o.range && (vx * hx + vz * hz) < .35 * hd * vl;
    if (!((this.nextIdea < 0 && this.auto > 0) || (out && this.nextIdea < 3.2))) return;
    // turns begin with a few birds out on a tip (Attanasi et al. 2015)
    let best = 0, bs = -1e9; const nx = -vz / vl, nz = vx / vl; let side = this.rand() < .5 ? 1 : -1; if (out) side = (nx * hx + nz * hz) > 0 ? 1 : -1;
    for (let k = 0; k < 500; k++) { const i = floor(this.rand() * this.n), I = i * 3, s = side * ((this.p[I] - cx) * nx + (this.p[I + 2] - cz) * nz) + 14 * this.edge[i]; if (s > bs && !this.dead[i]) { bs = s; best = i; } }
    let up = null; if (!out && this.warm.length && this.rand() < .42) { up = this.warm[floor(this.rand() * this.warm.length)]; const X = up.x - cx, Z = up.z - cz, d = hypot(X, Z) + 1; if (d > 12) { this.suggest(this.near(this.p[best * 3], this.p[best * 3 + 1], this.p[best * 3 + 2], 24), X / d, .22, Z / d); this.nextIdea = 3.4 + 4 * this.rand(); return; } } // someone has felt a lift
    const h0 = Math.atan2(vz, vx), ang = h0 + side * (.7 + 1.7 * this.rand()), dy = (o.hy + 14 * (this.rand() - .5) - S.cy) / 60 + .35 * (this.rand() - .5), I = best * 3;
    this.suggest(this.near(this.p[I], this.p[I + 1], this.p[I + 2], 24), out ? hx / hd : cos(ang), clamp(dy, -.5, .5), out ? hz / hd : sin(ang));
    this.nextIdea = 3.4 + 5.2 * this.rand() ** 1.3;
  }
  pickPrey() { let b = 0, bs = -1e9; const P = this.pilot; for (let k = 0; k < 260; k++) { const i = floor(this.rand() * this.n); if (this.dead[i]) continue; const s = this.edge[i] * 1.5 + min(2, this.d1[i]) * .6 + this.rand(); if (s > bs) { bs = s; b = i; } } if (P.i >= 0 && P.on) { if (this.edge[P.i] > .6 && this.d1[P.i] > 1.5) b = P.i; else { const j = this.nb[P.i * 7 + floor(this.rand() * 7)]; if (j >= 0 && !this.dead[j]) b = j; } } return b; } // when you are flying, it comes for you or for the bird beside you
  callFalcon(wait = 3, bouts = 3) { const S = this.stats, H = this.hunter, a = this.rand() * 6.28; if (this.falcon.on) return; for (let k = 0; k < H.n; k++) { const F = this.hunters[k], b = a + k * PI; Object.assign(F, { on: 1, p: [S.cx + 190 * cos(b), max(8, S.cy + H.H[k] + 15), S.cz + 190 * sin(b)], v: [-15 * cos(b), 0, -15 * sin(b)], mode: 'wait', t: 0, wait: wait + k * H.gap, bouts: 0, maxBouts: bouts, tries: 0 }); } }
  flyFalcon(dt) { const o = this.o, H = this.hunter; this.hunters.forEach((F, k) => { if (k < H.n) this.hunt(F, dt); const s = k ? '2' : ''; o['fon' + s] = F.on; if (F.on) { o['fx' + s] = F.p[0]; o['fy' + s] = F.p[1]; o['fz' + s] = F.p[2]; o['fvx' + s] = F.v[0]; o['fvy' + s] = F.v[1]; o['fvz' + s] = F.v[2]; } }); }
  // A flock knows before you do. As a hunter circles in the birds bunch up, and nervous ripples run in from the side it is on; once it leaves they loosen again.
  brace(dt) {
    const F = this.falcon, k = this.kind.set, left = F.on && F.mode === 'wait' && !F.bouts ? F.wait - F.t : F.on && F.mode !== 'leave' ? 0 : 99, to = sstep(11, 2, left), d = this.dread = (this.dread || 0) + (to - (this.dread || 0)) * min(1, dt * (to > (this.dread || 0) ? 1.6 : .3)); if (d < .002 && this.calmed) return; this.calmed = d < .002;
    this.set[SET.indexOf('spacing')] = this.kind.spacing * (1 - .24 * d); this.set[SET.indexOf('coh')] = k.coh * (1 + 1.1 * d); this.set[SET.indexOf('edgec')] = k.edgec * (1 + .7 * d); this.set[SET.indexOf('mass')] = k.mass * (1 + 2.2 * d);
    if (left < 99 && left > 0) for (const m of [8, 5.5, 3.5, 2, 1]) if (left <= m && left + dt > m) this.startle(this.near(F.p[0], F.p[1], F.p[2], 60), .42 + .05 * (8 - m));
  }
  // Every hunter waits, attacks and climbs away; how high it waits, how it comes in and how long it stays on a bird is its own
  hunt(F, dt) {
    const S = this.stats, H = this.hunter; if (!F.on) return; F.t += dt; const P = F.p, V = F.v, cx = S.cx, cy = S.cy, cz = S.cz, vs = this.kind.set.V0 / 12, up = H.H[F.k]; let tx, ty, tz, sp, k = 2.2;
    if (F.mode === 'wait') { const a = Math.atan2(P[2] - cz, P[0] - cx) + .5; tx = cx + H.R * cos(a); ty = max(5, cy + up); tz = cz + H.R * sin(a); sp = 21 * vs; if (F.t > F.wait) { F.mode = 'stoop'; F.t = 0; F.tries = 0; F.target = this.pickPrey(); } }
    else if (F.mode === 'stoop') {
      const I = F.target * 3, d = hypot(this.p[I] - P[0], this.p[I + 1] - P[1], this.p[I + 2] - P[2]), lead = min(1.2, d / 40); tx = this.p[I] + this.v[I] * lead; ty = this.p[I + 1] + this.v[I + 1] * lead; tz = this.p[I + 2] + this.v[I + 2] * lead; sp = (H.sp + H.dive * sstep(0, 1.8, F.t)) * vs; k = H.k;
      if (d < 1.1) { const lost = this.edge[F.target] > .62 && this.d1[F.target] > 1.6 * this.kind.spacing / .93, tired = H.tries > 1 && F.tries > 1 && this.edge[F.target] > .4 && this.rand() < .35; if (!this.dead[F.target] && (lost || tired)) { this.dead[F.target] = 1; this.falcon.caught = F.target; F.tries = 99; } if (++F.tries >= H.tries) { F.mode = 'climb'; F.t = 0; } else { F.t = .5; F.target = this.pickPrey(); } } if (F.t > 7) { F.mode = 'climb'; F.t = 0; }
    } else if (F.mode === 'climb') { tx = cx + V[0] * 4; ty = max(6, cy + up + 4); tz = cz + V[2] * 4; sp = 23 * vs; if (F.t > 5) { F.mode = 'wait'; F.t = 0; F.wait = 4 + 5 * this.rand() + F.k * H.gap; if (++F.bouts >= F.maxBouts) { F.mode = 'leave'; } } }
    if (F.mode === 'leave' && F.t > 9) { F.on = 0; F.bouts = 0; return; }
    if (F.mode === 'leave') { const a = Math.atan2(P[2] - cz, P[0] - cx); tx = P[0] + 60 * cos(a); ty = max(30, cy + up); tz = P[2] + 60 * sin(a); sp = 22 * vs; }
    const dx = tx - P[0], dy = ty - P[1], dz = tz - P[2], dl = hypot(dx, dy, dz) + 1e-3; let ax = (dx / dl * sp - V[0]) * k, ay = (dy / dl * sp - V[1]) * k, az = (dz / dl * sp - V[2]) * k; const al = hypot(ax, ay, az), m = F.mode === 'stoop' ? H.m : 26; if (al > m) { ax *= m / al; ay *= m / al; az *= m / al; }
    V[0] += ax * dt; V[1] += ay * dt; V[2] += az * dt; P[0] += (V[0] + this.o.windx) * dt; P[1] += V[1] * dt; P[2] += (V[2] + this.o.windz) * dt; const low = min(6, this.kind.set.floor + 4); if (P[1] < low) { P[1] = low; V[1] = max(0, V[1]); }
    const u = F.u, r = min(1, dt * 5); u[0] += (ax * .6 - u[0]) * r; u[1] += (ay * .6 + G - u[1]) * r; u[2] += (az * .6 - u[2]) * r; const beats = H.tries > 1; // a chaser rows, a stooper folds
    F.fold += ((F.mode === 'stoop' ? beats ? .25 : .85 : 0) - F.fold) * min(1, dt * 4); F.flap += ((F.mode === 'climb' || (beats && F.mode === 'stoop') ? 1 : F.mode === 'stoop' ? 0 : .4) - F.flap) * min(1, dt * 3); F.phase += dt * 2 * PI * (H.size < 2 ? 7.5 : 4.6);
  }
  step(stride = 3) {
    const o = this.o, P = this.pilot; this.t += DT; o.t = this.t; o.tick = this.tick;
    if (!o.roost) this.mind(DT); this.flyFalcon(DT); this.brace(DT); if (this.warm.length) this.air(DT);
    o.pi = P.i; o.pon = P.on && P.i >= 0 ? 1 : 0; o.px = P.x; o.py = P.y; o.pwill = P.will; if (o.pon && !this.dead[P.i]) { this.swerve(DT); this.loosen(o); } if (o.pon && P.hand > 0 && !P.lead && P.solo <= 0) this.help(o); if (o.pon && !this.dead[P.i]) this.leash(o);
    this.x.step(this.tick % stride, stride, DT); this.tick++; if (this.tick % stride === 0) this.checks = this.stats.pairs * 60 / stride; // distances worked out per second, over a full pass
    P.pull[0] = this.stats.plx; P.pull[1] = this.stats.ply; P.pull[2] = this.stats.plz;
    if (P.i >= 0 && !this.dead[P.i]) this.listen(DT); if (o.pon && !this.dead[P.i]) this.flyPilot(DT); else P.coh *= .97; o.sync = o.pon ? sstep(.45, 1, P.coh) : 0;
  }
  // How well you fly with your seven: each one's heading against yours, and whether you are close enough to feel them.
  // The ring on the screen is this same rule: your bird is inside it when your heading is within RING of theirs.
  // While you lead, the ring is yours and stays with you.
  listen(dt) {
    const P = this.pilot, i = P.i, I = i * 3, v = this.v, s = hypot(v[I], v[I + 1], v[I + 2]) + 1e-5, fx = v[I] / s, fy = v[I + 1] / s, fz = v[I + 2] / s, T = P.tune; let x = 0, y = 0, z = 0, n = 0, m = 0;
    for (let q = 0; q < 7; q++) { const j = this.nb[i * K + q]; let a = 0; if (j >= 0 && !this.dead[j]) { const J = j * 3, w = hypot(v[J], v[J + 1], v[J + 2]) + 1e-5, X = v[J] / w, Y = v[J + 1] / w, Z = v[J + 2] / w; x += X; y += Y; z += Z; n++; const c = Math.acos(clamp(fx * X + fy * Y + fz * Z, -1, 1)); a = exp(-((c / .30) ** 2)); } T[q] += (a - T[q]) * min(1, dt * 5); m += a / 7; }
    if (n) { const l = hypot(x, y, z) + 1e-5, u = P.pull, g = P.go, k = min(1, dt * 7), d = u[0] * fx + u[1] * fy + u[2] * fz, e = .05; let X = x / l + (u[0] - fx * d) * e, Y = y / l + (u[1] - fy * d) * e * .6, Z = z / l + (u[2] - fz * d) * e; g[0] += (X - g[0]) * k; g[1] += (Y - g[1]) * k; g[2] += (Z - g[2]) * k; }
    const g = P.go, gl = hypot(g[0], g[1], g[2]) + 1e-5; P.off = Math.acos(clamp((g[0] * fx + g[1] * fy + g[2] * fz) / gl, -1, 1)); const near = P.lead ? 1 : sstep(3.6, 1.8, this.d1[i]) * sstep(3, 6, n), tol = P.tol = this.kind.ring * max(1 - GAME.tight * sstep(5, GAME.over, P.hold), 1 + .5 * P.mine); P.hand = P.want > .05 ? 1 : max(0, (P.hand || 0) - dt / 7);
    P.in = P.off * (1 - P.mine) < tol * (P.in ? 1.12 : 1) && near > .3; if (P.solo > 0) P.solo -= dt; const want = P.in && P.solo <= 0 ? near * (.88 + .12 * m) * (1 - .5 * (P.lead ? 0 : sstep(3, 6, P.still))) : 0; P.aim = want; P.coh = clamp(P.coh + (want > P.coh ? GAME.fill * (want - P.coh) + GAME.base : GAME.drain * (want - P.coh)) * dt, 0, 1); // inside the ring it builds, about seven seconds to full coherence; outside it drains, and with nobody steering it never fills
  }
  // how much of the flock is flying the way you are
  inStep() { const P = this.pilot, I = P.i * 3, v = this.v, s = hypot(v[I], v[I + 1], v[I + 2]) + 1e-5, fx = v[I] / s, fy = v[I + 1] / s, fz = v[I + 2] / s; let c = 0; for (let i = 0; i < this.n; i++) { if (this.dead[i]) continue; const J = i * 3, X = v[J], Y = v[J + 1], Z = v[J + 2], d = X * fx + Y * fy + Z * fz; if (d > 0 && d * d > .90 * (X * X + Y * Y + Z * Z)) c++; } return c - 1; }
  // Staying in tune is yours to do. The seven beside you break left or right, a little sooner and a little harder the longer you have stayed with them,
  // and the ring tightens. Fly it well and you stay; look away and they turn without you.
  swerve(dt) {
    const P = this.pilot, I = P.i * 3; P.still += dt; this.take(dt);
    if (P.coh > .8) P.on2 = true; else if (P.coh < .5) { if (P.on2) { P.lost++; P.last = P.hold; P.best = max(P.best, P.hold); P.next = GAME.gap * .7; P.lead = false; if (P.id) { P.id = 0; P.conv = 0; P.followers = 0; } } P.on2 = false; P.hold = 0; } if (P.on2) P.hold += dt;
    if (!P.on2 || P.lead || P.conv > .1) return; P.next -= dt; if (P.next > 0) return;
    const h = min(1, P.hold / GAME.over), g = P.go, a = Math.atan2(g[2], g[0]), S = this.stats, o = this.o, X = o.hx - this.p[I], Z = o.hz - this.p[I + 2], far = hypot(X, Z) > o.range * .8, side = far ? (Math.cos(a) * Z - Math.sin(a) * X > 0 ? 1 : -1) : this.rand() < .5 ? 1 : -1, w = a + side * (GAME.turn + (GAME.turnMax - GAME.turn) * h) * (.8 + .4 * this.rand());
    this.suggest(this.near(this.p[I], this.p[I + 1], this.p[I + 2], 24).filter(i => i !== P.i), Math.cos(w), clamp((o.hy - S.cy) / 60 + .4 * (this.rand() - .5), -.3, .3), Math.sin(w), .9, 'swerve'); P.cue = side; P.cueT = this.t;
    P.next = (GAME.gap + (GAME.gapMin - GAME.gap) * h) * (.75 + .5 * this.rand()); this.nextIdea = max(this.nextIdea, P.next + 1);
  }
  // Press and hold at full coherence and you lead: the ring is yours, and the seven go where you go. Let go and it is theirs again, and you follow.
  // Leading spends the gold in the ring. Staying inside while you follow fills it again.
  take(dt) {
    const P = this.pilot; if (!P.press) P.fresh = true;
    if (!P.lead && P.press && P.fresh && P.on2 && P.in && P.wind > .28) { P.lead = true; P.fresh = false; P.led++; P.conv = max(P.conv, .4); }
    else if (P.lead && (!P.press || P.wind <= 0)) { P.lead = false; P.next = 1.6; }
    P.wind = clamp(P.wind + (P.lead ? -dt / GAME.lead : !P.on2 ? dt : P.in ? dt / GAME.refill : 0), 0, 1); P.mine = clamp(P.mine + (P.lead ? dt * 5 : -dt / .9), 0, 1);
  }
  // The more in tune you are, the less the crowd flies your bird for you.
  loosen(o) { const P = this.pilot; if (P.lead) return; const w = GAME.free * sstep(.55, .85, P.coh); if (w > o.pwill) { const k = o.pwill / w; o.px *= k; o.py *= k; o.pwill = w; } }
  // A steady hand on the shoulder. Until you are in tune, steering anywhere near the ring's way carries you in, so a late hand does not swing past it.
  // At full coherence it holds you there through small slips, and lets go when you pull and keep pulling.
  help(o) {
    const P = this.pilot, I = P.i * 3, v = this.v, s = hypot(v[I], v[I + 1], v[I + 2]) + 1e-5, x = v[I] / s, y = v[I + 1] / s, z = v[I + 2] / s, h = hypot(x, z) + 1e-5, g = P.go, l = hypot(g[0], g[1], g[2]) + 1e-5; let ex = (g[2] * x - g[0] * z) / h / l, ey = (g[1] * h - (g[0] * x + g[2] * z) * y / h) / l; if (g[0] * x + g[1] * y + g[2] * z < 0) ex = ex < 0 ? -1 : 1;
    const e = hypot(ex, ey) + 1e-5, m = hypot(P.x, P.y), H = P.held, a = DT / .6; if (P.in && !P.was) H[0] = H[1] = 0; P.was = P.in; H[0] += (P.x - H[0]) * a; H[1] += (P.y - H[1]) * a;
    const al = P.al = m > .02 ? max(0, (P.x * ex + P.y * ey) / (m * e)) : 0, tuned = sstep(.5, .8, P.coh), k = HELP * min(1, P.hand * 2) * ((1 - tuned) * max(al * sstep(.02, .2, m), 1 - sstep(1.5, 3.5, e / P.tol)) + tuned * GAME.grip * (1 - sstep(.22, .42, hypot(H[0], H[1])))), G = min(2.6, 1 / e);
    o.px += (ex * G - o.px) * k; o.py += (ey * G - o.py) * k; o.pwill += (max(P.will, .85 * (1 - .5 * P.alone)) - P.will) * k;
  }
  // You can pull as hard as you like, and the others get time to come with you. The further your heading swings from theirs, the less more pull adds,
  // and if a gap opens to the nearest bird you bank back toward your seven.
  // Leading, you bank wide, so ten thousand birds can make the same turn.
  leash(o) {
    const P = this.pilot; if (P.lead) { o.px *= GAME.bank; o.py *= GAME.bank; } const i = P.i, I = i * 3, v = this.v, p = this.p, h = hypot(v[I], v[I + 2]) + 1e-5, s = hypot(h, v[I + 1]) + 1e-5; let r = sstep(LEASH[0], LEASH[1], this.d1[i]);
    const bank = (x, y, z) => { const l = hypot(x, y, z) + 1e-5, f = (x * v[I] + z * v[I + 2]) / h / l, e = (z * v[I] - x * v[I + 2]) / h / l; return [f < 0 ? e < 0 ? -1 : 1 : clamp(e * 2, -1, 1), clamp((y / l - v[I + 1] / s) * 2, -1, 1)]; };
    const g = bank(...P.go), away = -(o.px * g[0] + o.py * g[1]), a = away > 0 ? sstep(LEASH[3], LEASH[4], P.off) : 0; o.px += (g[0] - o.px) * a; o.py += (g[1] - o.py) * a;
    if (r <= 0) return; let x = 0, y = 0, z = 0, n = 0;
    for (let q = 0; q < 7; q++) { const j = this.nb[i * K + q]; if (j >= 0 && !this.dead[j]) { const J = j * 3; x += p[J] + v[J] * .8 - p[I]; y += p[J + 1] + v[J + 1] * .8 - p[I + 1]; z += p[J + 2] + v[J + 2] * .8 - p[I + 2]; n++; } }
    if (!n) { const S = this.stats; x = S.cx - p[I]; y = S.cy - p[I + 1]; z = S.cz - p[I + 2]; }
    const b = bank(x, y, z); o.px += (b[0] - o.px) * r; o.py += (b[1] - o.py) * r; o.pwill += (LEASH[2] - o.pwill) * r;
  }
  // Leaning gently and steadily is convincing. Jerking about is not.
  flyPilot(dt) {
    const P = this.pilot, i = P.i, I = i * 3, v = this.v, vl = hypot(v[I], v[I + 1], v[I + 2]) + 1e-5, w = P.want * min(1, hypot(P.x, P.y));
    const rx = -v[I + 2] / vl, rz = v[I] / vl; let dx = v[I] / vl + rx * P.x * 1.1, dy = v[I + 1] / vl + P.y * .7, dz = v[I + 2] / vl + rz * P.x * 1.1;
    const jerk = hypot(P.x - (P.lx || 0), P.y - (P.ly || 0)) / dt; P.lx = P.x; P.ly = P.y; P.steady += (exp(-jerk * .25) - P.steady) * min(1, dt * 2.5);
    P.conv = clamp(P.conv + (P.lead ? .52 * Math.sqrt(max(w, .3)) * P.steady * (.55 + .85 * P.coh) : -1.1) * dt, 0, 1); P.alone += ((this.nn[i] < 5 || this.d1[i] > 3.2 ? 1 : 0) - P.alone) * min(1, dt * 1.5);
    if (P.conv > .32) { P.id = this.suggest(P.lead ? [i, ...this.nb.subarray(i * K, i * K + K)].filter(j => j >= 0 && !this.dead[j]) : [i], dx, clamp(dy, -.6, .6), dz, min(1, .25 + P.conv), 'you', P.id); P.followers = this.reached[P.id & 63]; }
    else if (P.conv <= .02 && P.id) { this.last = this.follow(P.id); P.id = 0; P.followers = 0; }
  }
}
