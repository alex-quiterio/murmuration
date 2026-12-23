// What being in tune looks like: every bird that flies your way draws a fine line of light along the path it has flown.
// Alone they point everywhere. Together they run parallel, and that is the whole idea of a flock.
import * as T from '../vendor/three.module.js';
import { mat } from './world.js';
const { min, max, hypot, ceil } = Math, cl = (x, a, b) => min(b, max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const W = 1024, S = 56; // birds in a row of the memory, and how many moments it holds (30 a second)
export class Trails {
  constructor(world, flock, { low = false } = {}) {
    this.f = flock; this.R = low ? 30 : 34; this.cap = low ? 280 : 460; const M = this.M = ceil(flock.n / 2), rows = this.rows = ceil(M / W); this.head = 0; this.kept = 0; this.odd = 0;
    this.mem = new Float32Array(W * rows * S * 4); const t = this.tex = new T.DataTexture(this.mem, W, rows * S, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; this.all = true; t.onUpdate = () => { this.all = false; };
    const g = this.g = new T.InstancedBufferGeometry(), k = low ? 26 : S - 2, step = (S - 3) / (k - 1), P = [], X = []; for (let i = 0; i < k; i++) P.push(i * step, -1, 0, i * step, 1, 0); for (let i = 0; i < k - 1; i++) X.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setIndex(X);
    this.d = new Float32Array(this.cap * 8); this.b = new T.InstancedInterleavedBuffer(this.d, 8); this.b.setUsage(T.DynamicDrawUsage); g.setAttribute('aA', new T.InterleavedBufferAttribute(this.b, 4, 0)); g.setAttribute('aB', new T.InterleavedBufferAttribute(this.b, 4, 4)); g.instanceCount = 0;
    this.m = mat({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uMem: { value: t }, uHead: { value: 0 }, uPart: { value: 0 }, uKept: { value: 0 }, uGain: { value: 1 } },
      vertexShader: `in vec4 aA,aB;uniform highp sampler2D uMem;uniform float uHead,uPart,uKept,uGain,uFocal;out float vY;out vec4 vC;
vec3 was(float k){int i=int(aA.w+.5);float a=max(k,1.);int s=(int(uHead+.5)-int(a)+${S * 4})%${S},r=(int(uHead+.5)-int(a)-1+${S * 4})%${S};vec3 p=texelFetch(uMem,ivec2(i%${W},s*${rows}+i/${W}),0).xyz,q=texelFetch(uMem,ivec2(i%${W},r*${rows}+i/${W}),0).xyz;p=mix(p,q,fract(a));return k<1.?mix(aA.xyz,p,k):p;}
void main(){float k=min(position.x,max(uKept-2.,0.)),age=k<1.?k*uPart:k-1.+uPart,t=sat(age/${S - 4}.);vec3 p=was(k),q=was(k+1.),o=was(max(k-1.,0.));
 vec4 c=viewMatrix*vec4(p,1.);vec3 d=(viewMatrix*vec4(o-q,0.)).xyz;d/=max(length(d),1e-4);vec3 s=cross(d,normalize(c.xyz));s/=max(length(s),1e-3);float z=max(-c.z,.02),px=z/uFocal,w=.0115*(1.-.6*t),wd=max(w,1.05*px);c.xyz+=s*position.y*wd;vY=position.y;
 float a=aB.x*smoothstep(0.,.05,t)*pow(1.-t,1.7)*min(1.,w/wd*1.3+.22)*smoothstep(.8,3.2,z);vec3 hue=mix(vec3(1.,.74,.34),vec3(1.,.42,.20),smoothstep(.05,.7,t));hue=mix(hue,vec3(1.,.90,.70),aB.y*aB.y*.5);
 vC=vec4(hue*uGain*a,a*.42);gl_Position=projectionMatrix*c;}`,
      fragmentShader: `in float vY;in vec4 vC;void main(){float y=vY*vY,e=exp(-y*3.2)*(1.-y);O=vC*e;}` });
    this.o = new T.Mesh(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 5; this.o.visible = false; world.scene.add(this.o);
  }
  clear() { this.kept = 0; }
  // remember where half of them are, thirty times a second
  keep() {
    if ((this.odd ^= 1)) return; const { f, mem, rows, M, tex } = this, h = this.head = (this.head + 1) % S, p = f.p, o = h * rows * W * 4; for (let j = 0, k = o; j < M; j++, k += 4) { const I = j * 6; mem[k] = p[I]; mem[k + 1] = p[I + 1]; mem[k + 2] = p[I + 2]; }
    this.kept = min(S, this.kept + 1); if (this.all || tex.updateRanges.length > rows * 8) { this.all = true; tex.clearUpdateRanges(); } else for (let r = 0; r < rows; r++) tex.addUpdateRange(o + r * W * 4, W * 4); tex.needsUpdate = true; // too far behind: send it whole, once
  }
  // the newest moment may lie ahead of the bird as it is drawn, so each line starts one moment back.
  // light the lines of those the wave has reached. dist: how far each bird is from the eye
  draw(dist, lead, k, wave, gain) {
    this.o.visible = this.kept > 0; this.g.instanceCount = 0; if (k < .01 || this.kept < 4) return; const { f, d, R, cap, M } = this, P = f.pilot, p = f.p, v = f.v, I0 = P.i * 3, x0 = p[I0], y0 = p[I0 + 1], z0 = p[I0 + 2], vx = v[I0], vy = v[I0 + 1], vz = v[I0 + 2], l0 = hypot(vx, vy, vz) + 1e-4; let near = 0; for (let j = 0; j < M; j++) if (dist[j * 2] < R) near++; const share = min(.40, cap / max(near, 1)); let n = 0;
    for (let j = 0; j < M && n < cap; j++) {
      const i = j * 2, D = dist[i]; if (D > R || i === P.i || f.dead[i]) continue; const h = (j * .6180339887) % 1, keep = ss(share, share * .8, h); if (keep <= 0) continue; const I = i * 3, r = hypot(p[I] - x0, p[I + 1] - y0, p[I + 2] - z0), on = ss(wave, wave * .7 - 2, r); if (on <= 0) continue;
      const al = (v[I] * vx + v[I + 1] * vy + v[I + 2] * vz) / (l0 * (hypot(v[I], v[I + 1], v[I + 2]) + 1e-4)), a = k * keep * on * ss(.72, .94, al) * ss(R, R * .55, D); if (a < .004) continue; const o = n++ * 8; d[o] = p[I] + v[I] * lead; d[o + 1] = p[I + 1] + v[I + 1] * lead; d[o + 2] = p[I + 2] + v[I + 2] * lead; d[o + 3] = j; d[o + 4] = a; d[o + 5] = (j * .7548776662) % 1;
    }
    this.n = n; if (!n) return; const u = this.m.uniforms; u.uHead.value = this.head; u.uKept.value = this.kept; u.uPart.value = 1 + cl(this.odd + lead * 60, -1, 1) / 2; u.uGain.value = gain; this.g.instanceCount = n; this.b.clearUpdateRanges(); this.b.addUpdateRange(0, n * 8); this.b.needsUpdate = true;
  }
}
