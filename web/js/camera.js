// One continuous move from a hand's width behind a bird out to the whole flock over the marsh.
import * as T from '../vendor/three.module.js';
const { min, max, exp, sin, cos, PI, pow } = Math, cl = (x, a, b) => min(b, max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const V = () => new T.Vector3(), Y = new T.Vector3(0, 1, 0);
export class Rig {
  constructor(flock) { this.f = flock; this.z = 1; this.zt = 1; this.yaw = 38; this.sx = 0; this.sy = 0; this.pitch = 0; this.C = V().set(0, 60, 0); this.F = V().set(0, 0, -1); this.U = V().copy(Y); this.off = V(); this.pos = V(); this.fwd = V(); this.up = V(); this.fov = 50; this.near = .86; this.far = 128; this.P = V(); this.eye = 13; this.look = 0; this.pan = 0; this.tilt = 0; this.shake = 0; this.t = 0; this.first = true; this.ease = 0; this.rush = 0; this.gap = V(); }
  jump() { this.first = true; }
  update(dt, i, lead = 0) {
    const jump = this.first, f = this.f, S = f.stats, k = t => this.first ? 1 : 1 - exp(-dt / t), I = i * 3; this.t += dt; this.z += cl((this.zt - this.z) * k(.75), -dt * .34, dt * .34); if (this.first) this.z = this.zt; const z = this.z;
    const C = V().set(S.cx, S.cy, S.cz); this.C.lerp(C, k(1.5)); const P = this.P.set(f.p[I] + f.v[I] * lead, f.p[I + 1] + f.v[I + 1] * lead, f.p[I + 2] + f.v[I + 2] * lead);
    const v = V().set(f.v[I], f.v[I + 1], f.v[I + 2]).normalize(), u = V().set(f.u[I], f.u[I + 1], f.u[I + 2]); this.F.lerp(v, k(.16)).normalize(); this.U.lerp(u.lerp(Y, .38), k(.20)).normalize();
    // the pull itself: the view is tugged toward where the seven want you
    const q = f.pilot.pull, pull = V().set(q[0], q[1], q[2]); pull.addScaledVector(v, -pull.dot(v)).clampLength(0, 26).multiplyScalar(f.pilot.on ? .0052 : .002); this.off.lerp(pull, k(.22)); this.first = false;
    const F = this.F.clone(); F.y *= F.y < 0 ? .52 : .8; F.normalize(); // the horizon stays in sight even in a dive
    const R = V().crossVectors(F, this.U).normalize(); if (this.pan || this.tilt) { F.applyAxisAngle(this.U, -this.pan).applyAxisAngle(R, this.tilt); }
    const chase = V().addScaledVector(F, -1).addScaledVector(this.U, .30), a = this.yaw * PI / 180, orbit = V().set(sin(a), 0, -cos(a)), w = ss(.10, .55, z), near = this.near * Math.pow(f.kind.size, 1.25) * (1 + .42 * this.ease), D = near * pow(this.far / near, z); this.ease += (ss(.55, 1, f.pilot.on ? f.pilot.coh : 0) - this.ease) * (1 - exp(-dt / 1.6));
    const Tt = P.clone().lerp(this.C, ss(.22, .80, z)), dir = chase.lerp(orbit.multiplyScalar(1.05), w).normalize(); this.pos.copy(Tt).addScaledVector(dir, D); const eye = max(this.eye, this.C.y - D * .20) + (this.pitch > 0 ? this.pitch : 0); this.pos.y += (eye - this.pos.y) * ss(.62, 1, z); this.pos.y = max(this.pos.y, 3.4); this.pos.addScaledVector(this.off, -1.2 * (1 - w));
    { const g = this.pos.clone().sub(P); if (dt > 0) { const r = jump ? 0 : g.distanceTo(this.gap) / dt; this.rush += (r - this.rush) * (jump ? 1 : 1 - exp(-dt / .08)); } this.gap.copy(g); } // how fast the camera falls past the birds: at speed, the nearest are left out, or they would flash across the lens
    const to = Tt.clone().sub(this.pos).normalize(); to.y -= .035 * ss(.7, 1, z); this.fwd.copy(F).addScaledVector(this.U, -.125).addScaledVector(this.off, .35).lerp(to, ss(.02, .22, z)).normalize(); this.up.copy(this.U).lerp(Y, ss(.05, .6, z)).normalize(); this.fov = 76 + 5 * this.ease + (50 - 76 - 5 * this.ease) * ss(.05, .9, z);
    if (this.calm) { this.up.lerp(Y, .85).normalize(); this.shake = 0; } // people who ask for less motion get a level horizon
    if (this.shake > 0) { const s = this.shake * (1 - w); this.fwd.x += s * .02 * sin(this.t * 61); this.fwd.y += s * .02 * sin(this.t * 53 + 1); this.fwd.normalize(); this.shake *= exp(-dt * 3); }
  }
}
