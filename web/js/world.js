// The place: sky, marsh, water, trees, far hills.
import * as T from '../vendor/three.module.js';
import { COMMON } from './glsl.js';
function noise() {
  const n = 256, d = new Uint8Array(n * n), fr = x => x - Math.floor(x); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = fr(x * .1031), b = fr(y * .1031), c = a; const k = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += k; b += k; c += k; d[y * n + x] = Math.round(fr((a + b) * c) * 255); }
  const t = new T.DataTexture(d, n, n, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
export const U = {
  uNoise: { value: noise() }, uLut: { value: null }, uCA: { value: null }, uC0: { value: null }, uC1: { value: null }, uEl: { value: 0 }, uCmix: { value: 0 }, uCs: { value: new T.Vector2(1, 1) }, uTime: { value: 0 }, uMist: { value: .004 }, uHaze: { value: 1 / 9500 }, uFlat: { value: 0 },
  uSun: { value: new T.Vector3() }, uSunCol: { value: new T.Vector3() }, uAmb: { value: new T.Vector3() }, uCam: { value: new T.Vector3() }, uRefl: { value: null }, uM1: { value: null }, uM2: { value: null }, uFields: { value: null }, uReed: { value: null }, uReedSide: { value: null }, uTuft: { value: null }, uRes: { value: new T.Vector2(1, 1) }, uWind: { value: .5 }, uMirror: { value: 0 }, uTrees: { value: null }, uFocal: { value: 1000 }, uFade: { value: 0 }, uGlow: { value: 0 }, uCool: { value: 0 }, uNear: { value: 0 }, uYou: { value: new T.Vector4(0, 0, 0, 0) }, uWave: { value: new T.Vector2(0, 0) }, uKind: { value: new T.Vector3(1, 0, 0) }, uDust: { value: new T.Vector4(1, 1, 1, 0) }, uBounce: { value: new T.Vector3(.045, .045, .045) }, uGust: { value: new T.Vector4(1, 0, 0, 0) },
};
export const mat = (o) => { const u = { ...U, ...(o.uniforms || {}) }; return new T.ShaderMaterial({ ...o, uniforms: u, glslVersion: T.GLSL3, vertexShader: COMMON + o.vertexShader, fragmentShader: 'layout(location=0) out vec4 O;\n' + COMMON + o.fragmentShader }); };
const tables = {}, packs = { 'tables.js': () => import('../data/tables.js'), 'tables-trees.js': () => import('../data/tables-trees.js'), 'tables-away.js': () => import('../data/tables-away.js') }; export const buf = async (n, from = 'tables.js') => { tables[from] ??= packs[from](); const z = Uint8Array.from(atob((await tables[from]).default[n]), c => c.charCodeAt(0)); return new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); };
// phones get pictures at half the size; __DATA__ is filled in when the page is built as a website
export const small = { on: false }; const DATA = typeof __DATA__ === 'undefined' ? 'data/' : __DATA__, HALF = /^(tree|cloud|reed)/;
export async function tex(n, { mip = true, wrap = T.ClampToEdgeWrapping, max = 8192, aniso = 1, premul = 'none' } = {}) {
  const b = await (await fetch(DATA + (small.on && HALF.test(n) ? 's/' : '') + n)).blob(); let im = await createImageBitmap(b, { premultiplyAlpha: premul, colorSpaceConversion: 'none' });
  if (im.width > max) im = await createImageBitmap(b, { premultiplyAlpha: premul, colorSpaceConversion: 'none', resizeWidth: max, resizeHeight: Math.round(im.height * max / im.width), resizeQuality: 'high' });
  const t = new T.Texture(im); t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = mip; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = wrap; t.anisotropy = aniso; t.colorSpace = T.NoColorSpace; t.needsUpdate = true; return t;
}
// quietly fetch what the other three places need, so that changing bird is quick
export const ahead = async () => { await buf('kili.bin', 'tables-away.js'); for (const i of [6, 8, 9, 7]) await (await fetch(DATA + (small.on ? 's/' : '') + `tree${i}.webp`)).blob(); };
const lerp = (a, b, t) => a + (b - a) * t;
// level ground out to 1.4 km, then real hills to 19.5 km, dropping away with the curve of the Earth
export function landGeo(h16) {
  const AN = 720, RN = 150, R0 = 2048 * .70, half = T.DataUtils.fromHalfFloat, pos = [], idx = [];
  // the levels are flat, so a few big triangles do; slivers would have the card shade the same pixel many times over
  const inner = [[0, 1], [500, 10], [1150, 80]], base = []; for (const [r, n] of inner) { base.push([pos.length / 3, n]); for (let a = 0; a <= n; a++) { const t = a / n * 2 * Math.PI; pos.push(r * Math.sin(t), 0, -r * Math.cos(t)); } }
  const ring0 = pos.length / 3; for (let k = -1; k < RN; k++) { const r = k < 0 ? R0 * .98 : R0 * Math.pow(19500 / R0, k / (RN - 1)); for (let a = 0; a <= AN; a++) { const t = a / AN * 2 * Math.PI; pos.push(r * Math.sin(t), k < 0 ? 0 : half(h16[k * AN + a % AN]) - Math.max(0, r - 3000) ** 2 / 12742000, -r * Math.cos(t)); } }
  base.push([ring0, AN]); for (let q = 0; q < base.length - 1; q++) { const [i0, n] = base[q], [o0, m] = base[q + 1], s = m / n, h = s >> 1; for (let a = 0; a < n; a++) { for (let j = 0; j < s; j++) idx.push(q ? i0 + a + (j >= h ? 1 : 0) : 0, o0 + a * s + j, o0 + a * s + j + 1); if (q) idx.push(i0 + a, o0 + a * s + h, i0 + a + 1); } }
  for (let j = 0; j < RN; j++) for (let a = 0; a < AN; a++) { const p = ring0 + j * (AN + 1) + a; idx.push(p, p + 1, p + AN + 1, p + 1, p + AN + 2, p + AN + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
  return { g, R0, AN, RN, half };
}

export class World {
  constructor(gfx) { this.scene = new T.Scene(); this.skyScene = new T.Scene(); this.gfx = gfx; this.sunAz = 231 * Math.PI / 180; this.sets = {}; this.air = { mist: 1, haze: 1 / 9500, dust: [1, 1, 1, 0], cloud: 1, flip: 0 }; }
  // places load when they are first wanted, and wait their turn in the scene after that
  async ready(p) { if (!this.sets[p]) this.sets[p] = import('./places.js').then(m => m.build(this, p)).then(s => { s.g.visible = false; this.scene.add(s.g); return s; }).catch(e => { delete this.sets[p]; throw e; }); this.done ??= {}; return this.done[p] = await this.sets[p]; }
  show(p) { const s = this.done[p]; for (const k in this.done) this.done[k].g.visible = k === p; this.now = s; this.air = s.air; U.uHaze.value = s.air.haze; U.uDust.value.set(...s.air.dust); U.uBounce.value.set(...(s.air.bounce || [.045, .045, .045])); U.uKind.value.set(s.air.cloud, s.air.flip, s.air.kind || 0); if (this.el != null) this.setSun(this.el); }
  get fine() { return this.now.fine; }
  async load(tick = () => {}) {
    const q = small.on = this.gfx.low, jobs = []; const J = p => { jobs.push(p.then(r => { tick(); return r; })); return jobs[jobs.length - 1]; };
    const big = q ? 3072 : 6144, m = 16, cl = async i => { const t = await tex(`cloud${i}.webp`, { mip: false, max: big }); t.wrapS = T.RepeatWrapping; return t; };
    const [meta, lut, ca, M1, M2, fields, far, top, side, c0, c1] = await Promise.all([J(fetch(DATA + 'sky.json').then(r => r.json())), J(buf('sky-lut.bin')), J(tex('cloudA.webp', { mip: false, max: big })),
      J(tex('mask1.webp', { aniso: 8 })), J(tex('mask2.webp', { aniso: 4 })), J(tex('fields.webp', { aniso: 8 })), J(buf('far.bin')), J(tex('reedtop.webp', { wrap: T.RepeatWrapping, aniso: m })), J(tex('reedside.webp', { wrap: T.RepeatWrapping, aniso: 4 })), J(cl(0)), J(cl(1))]);
    this.meta = meta; this.clouds = [c0, c1];
    const L = new T.Data3DTexture(new Uint16Array(lut), 64, 96, 16); L.format = T.RGBAFormat; L.type = T.HalfFloatType; L.minFilter = L.magFilter = T.LinearFilter; L.wrapS = L.wrapT = L.wrapR = T.ClampToEdgeWrapping; L.needsUpdate = true;
    U.uLut.value = L; U.uCA.value = ca; U.uM1.value = M1; U.uM2.value = M2; U.uFields.value = fields; U.uReed.value = top; U.uReedSide.value = side; U.uTuft.value = side; U.uM1.value.anisotropy = 8;
    ca.wrapS = T.RepeatWrapping; side.wrapT = T.ClampToEdgeWrapping;
    this.makeSky(); const g = this.marsh = new T.Group(); this.scene.add(g); this.makeGround(new Uint16Array(far)); this.makeReeds(); const set = { g, fine: [this.reeds], dry: [], air: this.air, before: c => this.twigs && this.nearTrees(c) }; this.sets.marsh = Promise.resolve(set); this.done = { marsh: set }; this.show('marsh'); this.setSun(3);
    // the title can appear now. Trees, reed heads and the clouds of dusk follow while it is being read
    this.late = (async () => {
      const [c, tuft] = [Promise.all([2, 3, 4].map(cl)), tex('reedtuft.webp', { aniso: 4 })]; this.clouds.push(...await c); this.setSun(this.el); U.uTuft.value = await tuft;
      const A = 'tables-trees.js', [d, maps, twigs] = await Promise.all([buf('trees.bin', A), Promise.all([0, 1, 2, 3, 4, 5].map(i => tex(`tree${i}.webp`, { aniso: 4 }))), Promise.all([0, 1, 2, 3, 4, 5].map(i => buf(`twig${i}.bin`, A)))]);
      this.makeTrees(new Float32Array(d), maps); this.makeTwigs(new Float32Array(d), twigs); set.fine.push(this.twigs); set.dry.push(this.twigs);
    })(); this.late.catch(e => console.error(e));
  }
  // sun height in degrees; everything that glows follows from it
  setSun(el) {
    const M = this.meta, S = M.suns; el = Math.min(S[0].el, Math.max(S[S.length - 1].el, el)); this.el = el;
    let i = 0; while (i < S.length - 2 && S[i + 1].el > el) i++; const f = (S[i].el - el) / (S[i].el - S[i + 1].el); U.uEl.value = i + f;
    const lg = (a, b) => Math.exp(lerp(Math.log(a + 1e-9), Math.log(b + 1e-9), f)), amb = S[i].amb.map((a, k) => lg(a, S[i + 1].amb[k])), sun = S[i].sun.map((a, k) => lg(a, S[i + 1].sun[k]) - 1e-9);
    const e = Math.max(el, -.6) * Math.PI / 180; U.uSun.value.set(Math.cos(e) * Math.sin(this.sunAz), Math.sin(e), -Math.cos(e) * Math.cos(this.sunAz)); U.uAmb.value.set(...amb.map(a => a / Math.PI)); { const [r, g, b] = sun; U.uSunCol.value.set(r, lerp(g, Math.max(g, r * .56), .75), lerp(b, Math.max(b, r * .20), .75)); } U.uSunCol.value.multiplyScalar(el < -.55 ? Math.exp((el + .55) * 3) : 1);
    const C = M.cloudEl; let k = 0; while (k < C.length - 2 && C[k + 1] > el) k++; const g = Math.min(1, Math.max(0, (C[k] - el) / (C[k] - C[k + 1]))); const last = this.clouds.length - 1; U.uC0.value = this.clouds[Math.min(k, last)]; U.uC1.value = this.clouds[Math.min(k + 1, last)]; U.uCmix.value = g; U.uCs.value.set(M.cloudScale[k], M.cloudScale[k + 1]);
    const lum = .2126 * amb[0] + .7152 * amb[1] + .0722 * amb[2]; this.lum = lum; this.exposure = .78 / Math.pow(lum, .92); // the eye adapts, but not all the way
    { let k = Math.min(1, Math.max(0, (1.6 - el) / 5.2)); U.uCool.value = .40 + .50 * k * k * (3 - 2 * k); } // mist takes its light from the whole sky once the sun has gone
    U.uMist.value = (.0016 + .0040 * Math.min(1, Math.max(0, (3 - el) / 6))) * this.air.mist;
  }
  makeSky() {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.inv = { value: new T.Matrix4() };
    const m = mat({ uniforms: { uInv: this.inv }, depthWrite: false, depthTest: false, vertexShader: `uniform mat4 uInv;out vec3 vD;void main(){gl_Position=vec4(position.xy,1.,1.);vec4 a=uInv*vec4(position.xy,-1.,1.),b=uInv*vec4(position.xy,1.,1.);vD=b.xyz/b.w-a.xyz/a.w;}`,
      fragmentShader: `in vec3 vD;uniform float uMirror;
// the heaped clouds are baked soft; seen directly they get their ragged edges and folds back. Thin high cloud is left alone
float puff(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){float n=vn(p);s+=a*(i<2?n:1.-abs(2.*n-1.)*.9);p=mat2(1.75,1.1,-1.1,1.75)*p+5.3;a*=.52;}return s;}
float thick(vec3 d){float e=asin(clamp(d.y,0.,1.));vec2 p=vec2(atan(d.x,-d.z)/(2.*PI)+1.,1.-sqrt(e/(PI*.5)));p.x=fract(mix(p.x,1.28333-p.x,uKind.y));return smoothstep(.40,.80,texture(uCA,p).r);}
vec4 heaped(vec3 d){vec4 k=cloud(d);if(d.y<.02||uMirror>.5)return k;vec3 s=normalize(cross(d,vec3(0,1,0))+1e-5),u=cross(s,d)*(.4+.6*d.y);float wide=thick(d);for(int i=0;i<8;i++){float t=float(i)*PI*.25,o=float(i&1);wide=max(wide,thick(normalize(d+(s*cos(t)+u*sin(t))*mix(.045,.085,o)))*mix(1.,.75,o));}
 float m=smoothstep(.05,.55,wide)*smoothstep(.05,.30,d.y);if(m<.01)return k;vec2 q=d.xz/(d.y+.16)*8.,w=(vec2(fbm(q),fbm(q+31.7))-.47)*.10+(vec2(vn(q*.45+3.),vn(q*.45+17.))-.5)*.09;vec4 c=cloud(normalize(d+vec3(w.x,(w.x-w.y)*.3,w.y)*m));
 float f=puff(q*2.4+9.)-.56,a=sat(c.a+f*4.*c.a*(1.-c.a)*m);a=mix(a,mix(a*.55,1.,smoothstep(.28,.72,a)),m);c.rgb*=a/max(c.a,2e-3)*(1.+f*.36*m);c.a=a;return c;}
void main(){vec3 d=normalize(vD);vec4 k=heaped(d);O=vec4(air(d)*(1.-k.a)+k.rgb+sunDisc(d),1.);}` });
    const q = new T.Mesh(g, m); q.frustumCulled = false; q.renderOrder = -10; this.sky = q; this.scene.add(q);
  }
  makeGround(h16) {
    const { g, R0, AN, RN, half } = landGeo(h16);
    this.groundMat = mat({
      vertexShader: `out vec3 vP;out vec3 vN;flat out vec2 vZ;void main(){vP=position;vN=normal;vZ=vec2(projectionMatrix[2][2],projectionMatrix[3][2]);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: GROUND, side: T.DoubleSide,
    });
    const m = this.ground = new T.Mesh(g, this.groundMat); m.frustumCulled = false; m.renderOrder = -5; this.marsh.add(m);
    // Glastonbury Tor: the lonely tower of St Michael, 5.6 km east
    const b = new T.BufferGeometry(), v = [], n = []; const box = (x0, x1, y0, y1, z0, z1) => { const c = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]; for (const [f, N] of [[[0, 3, 2, 1], [0, 0, -1]], [[4, 5, 6, 7], [0, 0, 1]], [[0, 4, 7, 3], [-1, 0, 0]], [[1, 2, 6, 5], [1, 0, 0]], [[3, 7, 6, 2], [0, 1, 0]]]) for (const k of [0, 1, 2, 0, 2, 3]) { v.push(...c[f[k]]); n.push(...N); } };
    box(-3.7, 3.7, -4, 19.2, -3.7, 3.7); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { box(sx * 3.9 - .7, sx * 3.9 + .7, -4, 15.5, sz * 3.9 - .7, sz * 3.9 + .7); box(sx * 3.2 - .6, sx * 3.2 + .6, 19, 20.6, sz * 3.2 - .6, sz * 3.2 + .6); }
    b.setAttribute('position', new T.BufferAttribute(new Float32Array(v), 3)); b.setAttribute('normal', new T.BufferAttribute(new Float32Array(n), 3));
    const tw = this.tower = new T.Mesh(b, mat({ side: T.DoubleSide, vertexShader: `out vec3 vP;out vec3 vN;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=normal;gl_Position=projectionMatrix*viewMatrix*p;}`, fragmentShader: `in vec3 vP;in vec3 vN;void main(){vec3 c=vec3(.30,.26,.21)*(ambient(vN)+uSunCol*max(dot(vN,uSun),0.))/PI;O=vec4(inAir(c,vP),1.);}` })); tw.frustumCulled = false;
    let best = 0, bx = 0, bz = 0; for (let j = 0; j < RN; j++) for (let a = 0; a < AN; a++) { const r = R0 * Math.pow(19500 / R0, j / (RN - 1)), t = a / AN * 2 * Math.PI, x = r * Math.sin(t), z = -r * Math.cos(t); if (Math.hypot(x - 5586, z - 712) < 420) { const h = half(h16[j * AN + a]); if (h > best) { best = h; bx = x; bz = z; } } }
    tw.position.set(bx, best - 1.5 - Math.max(0, Math.hypot(bx, bz) - 3000) ** 2 / 12742000, bz); this.marsh.add(tw);
  }
  // real standing reeds, a card at a time, wherever a bank or a skyline is near enough to show its edge
  makeReeds() {
    const N = this.gfx.low ? 200 : 320, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N * N;
    const m = mat({ defines: { N, S: '.72' }, alphaToCoverage: true, side: T.DoubleSide, vertexShader: REED_V, fragmentShader: REED_F });
    const o = this.reeds = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 0; this.marsh.add(o);
  }
  makeTrees(d, maps) {
    const n = d.length / 6, by = [[], [], [], [], [], []]; for (let i = 0; i < n; i++) by[d[i * 6 + 4] | 0].push(i); this.trees = [];
    const quad = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), HALF = [.54, .54, .54, .54, .62, .66], TINT = [[.120, .108, .092], [.190, .142, .085], [.105, .092, .080], [.150, .130, .115], [.150, .134, .094], [.110, .102, .084]];
    by.forEach((ix, k) => {
      const a = new Float32Array(ix.length * 4), b = new Float32Array(ix.length); ix.forEach((i, q) => { const r = Math.hypot(d[i * 6], d[i * 6 + 2]); a[q * 4] = d[i * 6]; a[q * 4 + 1] = d[i * 6 + 1] - Math.max(0, r - 3000) ** 2 / 12742000 - .1; a[q * 4 + 2] = d[i * 6 + 2]; a[q * 4 + 3] = d[i * 6 + 3]; b[q] = d[i * 6 + 5]; });
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(quad, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aT', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('aR', new T.InstancedBufferAttribute(b, 1)); g.instanceCount = ix.length;
      const m = mat({ uniforms: { uMap: { value: maps[k] }, uHalf: { value: (this.meta.half || HALF)[k] }, uTint: { value: new T.Vector3(...TINT[k]) } }, alphaToCoverage: true, side: T.DoubleSide, vertexShader: TREE_V, fragmentShader: TREE_F });
      const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; this.marsh.add(o); this.trees.push(o);
    });
    this.tints = TINT;
  }
  // the few trees nearest the camera are drawn as real wood, limb by limb, and hand over to their pictures further off
  makeTwigs(d, bufs) {
    this.td = d; const quad = new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3);
    const geo = bufs.map(b => { const g = new T.InstancedBufferGeometry(), ib = new T.InstancedInterleavedBuffer(new Int16Array(b), 10); g.setAttribute('position', quad); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', new T.InterleavedBufferAttribute(ib, 3, 0, true)); g.setAttribute('iB', new T.InterleavedBufferAttribute(ib, 3, 3, true)); g.setAttribute('iR', new T.InterleavedBufferAttribute(ib, 4, 6, true)); g.instanceCount = ib.count; return g; });
    this.twigGeo = geo; this.twigs = new T.Group(); this.marsh.add(this.twigs); this.slots = [];
    for (let i = 0; i < (this.gfx.low ? 9 : 26); i++) { const u = { uT: { value: new T.Vector4() }, uG: { value: new T.Vector4() }, uTint: { value: new T.Vector3() }, uBirch: { value: 0 } }, o = new T.Mesh(geo[0], mat({ uniforms: u, alphaToCoverage: true, side: T.DoubleSide, vertexShader: TWIG_V, fragmentShader: TWIG_F })); o.frustumCulled = false; o.renderOrder = 1; o.visible = false; this.twigs.add(o); this.slots.push({ o, u }); }
  }
  nearTrees(cam) {
    const d = this.td, n = this.slots.length, max = this.gfx.low ? 34 : 60, c = cam.position, near = []; if (c.y > 90) { U.uNear.value = 0; for (const s of this.slots) s.o.visible = false; return; }
    for (let i = 0; i < d.length; i += 6) { const x = d[i] - c.x; if (x > max || x < -max) continue; const z = d[i + 2] - c.z; if (z > max || z < -max) continue; const y = d[i + 1] - .1 + d[i + 3] * .5 - c.y, q = Math.sqrt(x * x + y * y + z * z); if (q < max) near.push([q, i]); }
    near.sort((a, b) => a[0] - b[0]); const R = U.uNear.value = Math.min(max, near.length > n ? near[n][0] : max), e = cam.matrixWorld.elements;
    this.slots.forEach((s, k) => {
      const t = near[k]; if (!t) { s.o.visible = false; return; } const i = t[1], h = d[i + 3], x = d[i] - c.x, y = d[i + 1] + h * .5 - c.y, z = d[i + 2] - c.z; s.o.visible = -(x * e[8] + y * e[9] + z * e[10]) > -h * .8 && t[0] < R;
      if (!s.o.visible) return; const K = d[i + 4] | 0, a = d[i + 5] * 2 * Math.PI, f = Math.min(1, Math.max(0, (R - t[0]) / (R * .22))); s.o.geometry = this.twigGeo[K]; s.u.uT.value.set(d[i], d[i + 1] - .1, d[i + 2], h); s.u.uG.value.set(Math.cos(a), Math.sin(a), .8 + .4 * ((d[i + 5] * 7.31) % 1), f); s.u.uTint.value.set(...this.tints[K]); s.u.uBirch.value = K === 3 ? 1 : 0;
    });
  }
}

const TWIG_V = /* glsl */`
in vec3 iA,iB;in vec4 iR;uniform vec4 uT,uG;uniform float uFocal;out vec3 vP;out float vX;flat out vec3 vS;flat out vec3 vN;flat out vec4 vK;out float vA;
vec3 put(vec3 q){q*=1.5;return uT.xyz+uT.w*vec3(q.x*uG.x-q.y*uG.y,q.z,-q.x*uG.y-q.y*uG.x);}
void main(){float root=step(iA.z,.004)*step(.004,iR.x)*(1.-position.y);vec3 a=put(iA)-vec3(0,.35*step(iA.z,.004),0),b=put(iB),c=mix(a,b,position.y),d=normalize(b-a+1e-6),t=uCam-c;float D=length(t),r=mix(iR.x,iR.y,position.y)*.08*uT.w*(1.+.20*root),px=D/uFocal,w=max(r,px*.62);
 vec3 s=normalize(cross(d,t));vP=c+s*position.x*w+d*(position.y*2.-1.)*r*.55;vX=position.x;vS=s;vN=normalize(t-d*dot(t,d));vA=pow(min(1.,r/(px*.62)),.62);
 vec3 m=(vP-uT.xyz)/uT.w-vec3(0,.55,0);vK=vec4(iR.z,iR.w,smoothstep(-.30,.34,dot(m,normalize(vec3(uSun.x,uSun.y+.18,uSun.z)))),0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const TWIG_F = /* glsl */`
in vec3 vP;in float vX;flat in vec3 vS;flat in vec3 vN;flat in vec4 vK;in float vA;uniform vec4 uT,uG;uniform vec3 uTint;uniform float uBirch;
void main(){vec3 n=vS*vX+vN*sqrt(max(0.,1.-vX*vX));float h=vP.y-uT.y,bark=vK.y;float gu=dot(vP.xz-uT.xz,vS.xz),gr=smoothstep(0.,.09,h-.10-.13*vn(vec2(gu*31.+uT.x,h*3.))-.10*vn(vec2(gu*9.,uT.z)));if(bark>.5&&gr<.02)discard;vec3 al=uTint*uG.z;
 float g=bark*(.72+.56*vn(vec2(atan(n.x,n.z)*5.,vP.y*3.2)));al*=mix(1.,g,bark);if(uBirch>.5)al=mix(al,vec3(.40,.385,.36)*(1.-.75*smoothstep(.62,.72,vn(vec2(atan(n.x,n.z)*1.5,vP.y*7.)))),bark*.85);
 vec3 am=mix(uAmb,vec3(dot(uAmb,vec3(.3,.5,.2))),.55);
 vec3 col=al*(.42*vK.x*(.62+.38*n.y)*am*PI*.95*mix(.62,1.,smoothstep(.0,4.5,h))+uSunCol*.42*max(dot(n,uSun),0.)*mix(.16,1.1,vK.z)*sqrt(vK.x)*mix(.30,1.,smoothstep(0.,4.,h)))/PI*1.45*1.25;
 O=vec4(inAir(col,vP),vA*uG.w*(bark>.5?gr:1.));}`;

export const TREE_V = /* glsl */`
in vec4 aT;in float aR;uniform float uHalf;out vec2 vUV;out vec3 vP;flat out vec4 vSel;flat out vec3 vRt;flat out float vDim;out float vH;flat out float vFd;uniform float uNear,uMirror;
void main(){vec3 c=aT.xyz+vec3(0,aT.w*.5,0),t=uCam-c;float d=length(t);t/=d;vec3 r=normalize(cross(vec3(0,1,0),t)),u=cross(t,r);vec2 q=position.xy;float s=aT.w*uHalf*2.*.5;
 vec3 p=c+(r*q.x+u*q.y)*s*1.0;vP=p;vUV=q*.5+.5;vRt=r;vH=p.y-aT.y;
 float el=degrees(asin(clamp(abs(t.y),0.,1.))),e=el<2.?0.:el<18.?(el-2.)/16.:el<40.?1.+(el-18.)/22.:min(3.,2.+(el-40.)/26.);
 float az=fract(aR-atan(t.x,t.z)/(2.*PI)+1.)*8.;vSel=vec4(floor(az),fract(az),min(floor(e),2.),e-min(floor(e),2.));vDim=.8+.4*fract(aR*7.31);vFd=aT.w<5.45?1.-smoothstep(.34,.62,abs(t.y)):1.;
 if(uMirror<.5&&uNear>0.)vFd*=smoothstep(.74,.90,d/uNear);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(d<3.||vFd<.02)gl_Position=vec4(2,2,2,1);}`;
export const TREE_F = /* glsl */`
in vec2 vUV;in vec3 vP;flat in vec4 vSel;flat in vec3 vRt;flat in float vDim;in float vH;flat in float vFd;uniform sampler2D uMap;uniform vec3 uTint;uniform float uMirror;
vec4 tile(float a,float e,vec2 dx,vec2 dy){vec2 p=clamp(vUV,.004,.996);return textureGrad(uMap,(vec2(mod(a,8.),e)+vec2(p.x,1.-p.y))/vec2(8.,4.),dx,dy);}
void main(){vec2 u=vec2(vUV.x,1.-vUV.y)/vec2(8.,4.),dx=dFdx(u)*.7,dy=dFdy(u)*.7;float fa=smoothstep(.3,.7,vSel.y);
 vec4 c=mix(mix(tile(vSel.x,vSel.z,dx,dy),tile(vSel.x+1.,vSel.z,dx,dy),fa),mix(tile(vSel.x,vSel.z+1.,dx,dy),tile(vSel.x+1.,vSel.z+1.,dx,dy),fa),vSel.w);
 if(uMirror>.5&&vP.y<0.)discard;if(c.a<(uMirror>.5?.35:.04))discard;c*=vFd;if(c.a<.03)discard;vec3 L=c.rgb*c.rgb/max(c.a*vFd,.02)*1.0;
 vec2 s=normalize(uSun.xz);float k=dot(s,vRt.xz),f=dot(s,normalize(uCam.xz-vP.xz));float side=max(k,0.)*L.b+max(-k,0.)*L.g+max(f,0.)*(L.g+L.b)*.55;
 vec3 am=mix(uAmb,vec3(dot(uAmb,vec3(.3,.5,.2))),.55);float in_=length(vUV-vec2(.5,.62))*2.;vec3 col=uTint*vDim*(L.r*am*PI*.95*mix(.35,1.,smoothstep(.8,4.5,vH))+uSunCol*side*.50*smoothstep(0.,5.,vH)*mix(.45,1.15,smoothstep(.15,.95,in_)))/PI*1.45;
 float ld=.5*log2(max(dot(dFdx(u),dFdx(u))*6553600.,1e-4)),a=c.a*(1.+.62*clamp(ld,0.,2.9));a=mix(a,vFd*smoothstep(.10,.75,c.a/vFd),smoothstep(.2,-1.2,ld));O=vec4(inAir(col,vP),uMirror>.5?1.:sat(a));}`;

const BED = /* glsl */`
const float HR=2.05;
vec2 muv(vec2 p){return p/4096.+.5;}
float sdf(vec2 p,int k){vec4 t=textureLod(uM1,muv(p),0.);return (t[k]*255.-128.)/127.*14.;}
// how far inside the reed bed a point lies, in metres, with the ragged margin that real reed has
float wob(vec2 p){return (vn(p*.031+11.)-.5)*6.4+(vn(p*.14)-.5)*3.6;}
float rag(vec2 p,float s,float foot){if(s<-7.||s>9.)return s;return s+wob(p)*(1.-smoothstep(5.,16.,foot))+(vn(p*.47+5.)-.5)*2.2*(1.-smoothstep(1.2,4.,foot))+(vn(p*1.9)-.5)*1.2*(1.-smoothstep(.3,1.,foot));}
float bed(vec2 p,float foot){return rag(p,sdf(p,1),foot);}
vec2 inward(vec2 p){vec2 e=vec2(2.,0);return normalize(vec2(sdf(p+e.xy,1)-sdf(p-e.xy,1),sdf(p+e.yx,1)-sdf(p-e.yx,1))+1e-4);}
vec2 slope2(vec2 p){vec2 e=vec2(2.6,0);return vec2(sdf(p+e.xy,1)-sdf(p-e.xy,1),sdf(p+e.yx,1)-sdf(p-e.yx,1))/5.2;}
vec2 lay(vec2 p){p+=(vec2(vn(p*.045),vn(p*.045+31.))-.5)*9.;return vec2(p.x*.94+p.y*.34,(p.y*.94-p.x*.34)*2.9);} // reed is combed by the prevailing wind: long along it, tight across it, swirling a little
float lumps(vec2 p,float foot){return (vn(p*.09)-.5)*.55*(1.-smoothstep(4.,12.,foot))+(vn(lay(p)*.21)-.5)*.36*(1.-smoothstep(1.2,4.,foot));}
float stand(float r){return smoothstep(-.7,.45,r)*.70+smoothstep(-.2,4.2,r)*.30;} // short and thin at the water, full height a few steps in
vec3 straw(vec2 p){float m=fbm(p*.021),m2=vn(p*.11),d=fbm(p*.0125+17.),q=vn(p*.037+9.);vec3 c=mix(vec3(.43,.385,.27),vec3(.60,.555,.43),smoothstep(.36,.66,m*.65+m2*.35));c=mix(c,vec3(.215,.180,.120),smoothstep(.47,.62,d)*.80);return mix(c,vec3(.205,.215,.130),smoothstep(.60,.80,q)*.55);}
// a low sun throws a two metre reed's shadow forty metres: is this spot on the ground in it?
float reedShade(vec2 p,float y){vec2 s=normalize(uSun.xz);float ta=max(uSun.y,.004)/length(uSun.xz),far=min((HR*.9-y)/ta,70.),k=0.;for(int i=0;i<5;i++){float f=far*(float(i)+.6)/5.;k=max(k,smoothstep(-1.5,1.5,sdf(p+s*f,1))*(1.-.55*float(i)/5.));}return 1.-.94*k;}
`;
const REED_V = /* glsl */`
uniform sampler2D uM1;uniform float uWind,uMirror;out vec2 vUV;out vec3 vP;flat out vec3 vAlb;flat out vec4 vL;out float vK;
`+BED+/* glsl */`
void main(){gl_Position=vec4(2,2,2,1);vUV=vec2(0);vP=vec3(0);vAlb=vec3(0);vL=vec4(0);vK=0.;if(uMirror>.5||uCam.y>190.)return;
 vec3 fw=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);vec2 c=floor(uCam.xz/S+fw.xz*(float(N)*.5-24.))+vec2(gl_InstanceID%N,gl_InstanceID/N)-float(N/2),h=hash2(c+4100.),q=hash2(c+8377.),p=(c+h)*S;
 if(max(abs(p.x),abs(p.y))>2030.)return;vec3 to=vec3(p.x,1.2,p.y)-uCam;float d=length(to);if(dot(to,fw)<-3.||d<1.2)return;float s=sdf(p,1);if(s<-7.)return;float r=rag(p,s,0.);if(r<-.95)return;
 float in0=smoothstep(1.5,2.6,r),far=mix(float(N)*S*.94,95.,in0);if(d>far||q.x<in0*max(smoothstep(22.,95.,d)*.97,smoothstep(.35,.8,abs(to.y/d))*.75))return;
 float s1=(HR*stand(max(r,-.35))*(1.+lumps(p,0.))*(.84+.34*q.y)+mix(-.12,.40,h.x))/2.35,H=2.7*s1,wd=1.3*mix(1.,s1,.6)*1.12,an=h.y*3.14159*7.;vec2 ax=vec2(cos(an),sin(an));
 vec2 g=inward(p),sx=normalize(uSun.xz);float y=position.y;vP=vec3(p.x,H*y,p.y);vP.xz+=ax*position.x*wd;float gust=vn(p*vec2(.055,.035)-vec2(uTime*.42,uTime*.16));vP.xz+=vec2(.94,.34)*y*y*(.06+.30*gust+.05*sin(uTime*(2.1+q.x)+q.y*6.28))*uWind;
 float fl=q.y>.5?-1.:1.;vUV=vec2((floor(fract(q.x*37.)*7.999)+.5+position.x*fl*.985)/8.,1.-y);vAlb=straw(p)*(.62+.56*fract(q.y*13.7));vK=vP.y/HR;
 float k=dot(sx,ax)*fl,open=1.-smoothstep(.2,2.6,r)*(1.-sat(-dot(g,sx))*.4);
 vL=vec4(k,reedShade(p,HR*.55),open,(1.-smoothstep(far*.72,far,d))*smoothstep(.05,.26,abs(dot(normalize(to.xz),vec2(-ax.y,ax.x)))));
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
export const REED_F = /* glsl */`
in vec2 vUV;in vec3 vP;flat in vec3 vAlb;flat in vec4 vL;in float vK;uniform sampler2D uTuft;
void main(){vec4 s=texture(uTuft,vUV);vec2 z=vUV*vec2(textureSize(uTuft,0));float lod=.5*log2(max(dot(dFdx(z),dFdx(z)),dot(dFdy(z),dFdy(z)))+1e-6);float a=s.a*(1.+.28*max(lod,0.))*vL.w;if(a<.04)discard;
 vec3 v=normalize(vP-uCam),c3=s.rgb*s.rgb;float dens=textureLod(uTuft,vUV,max(lod+1.6,2.6)).a;float side=max(vL.x,0.)*c3.b+max(-vL.x,0.)*c3.g+.35*(c3.g+c3.b);
 float top=smoothstep(.45,1.05,vK),sun=mix(vL.y*vL.z,1.,top);float toSun=sat(dot(v,uSun)),front=sat(-dot(normalize(v.xz),normalize(uSun.xz))*.6+.4);
 float rim=pow(toSun,3.)*(.05+1.25*sq(1.-dens))*(.25+.75*top);vec3 alb=mix(vAlb*vec3(.62,.60,.56),vAlb*1.12,smoothstep(.1,.95,vK));
 vec3 col=alb/PI*(uAmb*PI*(c3.r*1.7+.02)*mix(.22,.95,smoothstep(.05,1.,vK))+uSunCol*(side*2.3*front*sun+rim*sun*1.5));O=vec4(inAir(col,vP),sat(a*1.2));}`;
const GROUND = /* glsl */`
in vec3 vP;in vec3 vN;flat in vec2 vZ;uniform sampler2D uM1,uM2,uFields,uReed,uReedSide,uRefl;uniform vec2 uRes;uniform float uWind,uMirror,uFocal;
`+BED+/* glsl */`
vec3 wn(vec2 p,float t,float far){ // small wind ripples, patchy like cat's paws
 vec2 g=vec2(0);float a=1.;mat2 r=mat2(.8,.6,-.6,.8);vec2 q=p*.55;for(int i=0;i<5;i++){vec2 s=q+vec2(t*.55,t*.22)*(1.+.3*float(i));float e=.18;float n=vn(s);g+=a*vec2(vn(s+vec2(e,0))-n,vn(s+vec2(0,e))-n)/e*(1.-sat(far*float(i+1)*.16));q=r*q*1.93;a*=.62;}return vec3(-g.x,1.,-g.y);}
vec3 lit(vec3 alb,vec3 n,float ao,float thru,vec3 v){vec3 a=ambient(n)*ao;float d=max(dot(n,uSun),0.);float back=pow(sat(dot(v,uSun)),3.);return alb/PI*(a+uSunCol*(d+thru*back)*3.0);}
const mat2 RT=mat2(.6,.8,-.8,.6);vec2 gX,gY; // how the ground moves from one pixel to the next
vec4 rt(vec2 p,float s,vec2 o){return textureGrad(uReed,p*s+o,gX*s,gY*s);} vec4 rq(vec2 p,float s,vec2 o){return textureGrad(uReed,RT*p*s+o,RT*gX*s,RT*gY*s);}
vec4 reedTex(vec2 p){vec4 a=rt(p,1./9.,vec2(0)),b=rq(p,.83/9.,vec2(.3)),c=rq(p,.21/9.,vec2(.7));float k=vn(p*.17),m=smoothstep(.32,.68,k);return mix(mix(a,b,m),c*1.12,.30);} // two lays of the same bed, so the eye finds no repeat
float canopy(vec2 w,float r,float foot,float near,out float rr,out vec4 a){rr=rag(w,r,foot);a=vec4(0);if(rr<-.7)return 0.;a=reedTex(w);float f1=1.-smoothstep(.4,1.4,foot),f0=1.-smoothstep(.14,.45,foot);return HR*stand(rr)*(1.+lumps(w,foot)+(vn(lay(w)*.75)-.5)*.30*f1+(vn(w*3.6)-.5)*.28*f0+near*(a.r*1.5-.62)*.42);}
vec3 reedAlb(vec2 p,float foot){vec2 w=vec2(p.x*.94+p.y*.34,p.y*.94-p.x*.34);float lane=mix(vn(w*vec2(.028,.24)),.5,smoothstep(1.5,5.,foot));
 vec3 c=straw(p);float k1=1.-smoothstep(.35,1.2,foot),k0=1.-smoothstep(.10,.36,foot);float cl=mix(.5,vn(lay(p)*.62+3.),k1),st=mix(.5,vn(p*3.3)*.6+vn(p*7.1)*.4,k0);return c*(.74+.52*lane)*(.70+.60*cl)*(.58+.84*st)*mix(1.,.18+1.14*(rt(p,1./53.,vec2(0)).r+rq(p,1./21.,vec2(.3)).r),smoothstep(.25,1.1,foot)*.9*(1.-.8*smoothstep(1.6,6.,foot)));}
vec3 reedTop(vec2 p,vec3 v,float t,float foot,float rr,vec2 g,vec4 a){ // looking down on winter reed: straw plumes, dark gaps, combed by wind, low sun raking across
 vec2 sx=normalize(uSun.xz);float gust=vn(p*vec2(.055,.035)-vec2(uTime*.42,uTime*.16));vec3 alb=reedAlb(p,foot);vec2 lp=lay(p);g=slope2(p);g*=smoothstep(.15,.9,length(g));
 float rel=(vn(p*.09)-vn((p+sx*3.2)*.09))*2.1*(1.-smoothstep(4.,12.,foot))+(vn(lp*.21)-vn(lay(p+sx*1.0)*.21))*1.15*(1.-smoothstep(1.2,4.,foot))+(vn(lp*.75)-vn(lay(p+sx*.34)*.75))*1.05*(1.-smoothstep(.3,1.1,foot))+(vn(p*.032+4.)-vn((p+sx*8.)*.032+4.))*1.5*(1.-smoothstep(12.,30.,foot));
 rel*=mix(1.,.45,smoothstep(350.,1200.,t));float edge=smoothstep(5.,.4,rr),ed=-dot(g,sx)*edge,lam=clamp(.62+rel*1.5+ed*.85,.04,2.),open=1.-.34*edge*(1.-sat(ed));
 float gz=1.-sat(-v.y*1.5),fade=smoothstep(.35,2.2,foot);float am=mix(a.r*a.r,.235+.16*gz,max(fade*.75,gz*gz*.45));float s1=mix(dot(a.gb*a.gb,vec2(.8)),.085,fade*.8);float bk=pow(sat(dot(v,uSun)),2.5);
 float wv=.80+.40*gust;return alb/PI*(uAmb*PI*(am*1.75+.03)*wv*open*(.8+.35*lam)+uSunCol*(s1*2.4*lam+bk*.62*sq(am*1.5)*(.45+.7*lam))*wv*wv);}
// standing stems: noise read along whichever map axis runs along the wall, so the lines stay upright round every bend
float stems(vec2 p,float wx,float f,float o){return mix(vn(vec2(p.x*f+o,p.y*f*.06)),vn(vec2(p.y*f+o+17.,p.x*f*.06)),wx);}
vec3 reedWall(vec2 p,float h,vec2 n,vec3 v,float dn,float foot){float wx=smoothstep(.35,.65,abs(n.x)),k=sat(h/HR);vec2 lx=vec2(foot/6.,0),ly=vec2(0,foot/2.6);vec4 s=mix(textureGrad(uReedSide,vec2(p.x/6.,1.-(h+.12)/2.6),lx,ly),textureGrad(uReedSide,vec2(p.y/6.+.37,1.-(h+.12)/2.6),lx,ly),wx);vec3 alb=mix(vec3(.20,.170,.112),vec3(.53,.470,.335),k);float bk=pow(sat(dot(v,uSun)),2.);vec3 nn=vec3(-n.x,.25,-n.y);
 float f2=1.-smoothstep(.035,.11,foot),f0=1.-smoothstep(.10,.34,foot),f1=1.-smoothstep(.35,1.3,foot),lean=h*.10;float st=(.62+.76*mix(.5,stems(p+lean,wx,13.,3.),f2))*(.38+1.24*mix(.5,stems(p-lean,wx,5.2,0.),f0))*(.50+1.0*mix(.5,stems(p,wx,1.3,40.),f1));
 float L=mix(.42,s.r*s.r*2.3+.03,dn)*st;return alb/PI*(ambient(normalize(nn))*(.16+.80*k)*L+uSunCol*(max(dot(normalize(nn),uSun),0.)*1.05+bk*.45*k)*L*(.25+.75*k));}
// blades and dead stems lying every way, for ground seen from low down
float blades(vec2 p,float foot){float a=1.-smoothstep(.16,.6,foot),b=1.-smoothstep(.07,.26,foot),w=1.-smoothstep(.7,2.4,foot);if(w<.01)return 1.;vec2 q=RT*p;float m=smoothstep(.35,.65,vn(p*.4)),k=mix(1.,.10+2.5*mix(texture(uReed,p/27.).r,texture(uReed,q/19.+.6).r,1.-m),w*.8);
 k*=mix(1.,.30+2.1*mix(texture(uReed,p/6.7).r,texture(uReed,q/4.1+.4).r,m),a*.85);return k*mix(1.,.55+1.35*texture(uReed,q.yx/1.7+.2).r,b*.8);}
vec3 field(vec2 p,vec3 v,float t,float foot,out float wet){float q1=1.-smoothstep(4.,14.,foot),q2=1.-smoothstep(14.,50.,foot),q0=1.-smoothstep(.3,1.,foot);vec4 m2=texture(uM2,muv(p));vec3 F=texture(uFields,p/18000.+.5).rgb;float in1=step(max(abs(p.x),abs(p.y)),2046.);
 float n=mix(.47,fbm(p*.05),q1),n2=mix(.5,vn(p*.9),q0),n3=mix(.47,fbm(p*.012+7.),q2);vec3 g=mix(vec3(.060,.072,.030),vec3(.095,.100,.045),n);g=mix(g,vec3(.135,.115,.062),smoothstep(.45,.8,n3)*.7);g*=.75+.5*F.r;g*=mix(.8+.4*n2,1.,smoothstep(60.,300.,t));
 float road=in1*smoothstep(.47,.58,m2.r+(vn(p*.7)-.5)*.10*q0+(vn(p*2.3)-.5)*.06*q0),marsh=in1*smoothstep(.49,.53,m2.g);g=mix(g,vec3(.20,.165,.085)*(.7+.6*n),marsh*.8);g=mix(g,vec3(.16,.14,.115),road*.8);g=mix(g,vec3(.05,.05,.026),F.g*.6*(1.-in1));
 float dry=textureLod(uFields,p/18000.+.5+(vec2(n,n2)-.5)*.0011,2.5).r;wet=mix(.10,smoothstep(.56,.63,fbm(p*.017+31.)+.12*n+.16*(dry-.75)*(1.+in1)),1.-smoothstep(6.,22.,foot))*(1.-road)*(in1>0.?step(m2.b,.3):1.)*(vN.y>.9995?1.:0.);wet=max(wet,smoothstep(.30,.75,F.b+(vn(p*.06)-.5)*.5)*(1.-in1)*smoothstep(4500.,2500.,length(p))*.7);
 float tor=1.-smoothstep(300.,700.,length(p-vec2(5586.,712.)));vec3 nn=normalize(vec3(vN.x*(1.+.8*tor),vN.y,vN.z*(1.+.8*tor)));if(tor>.01){float hh=vP.y/11.5+.25*vn(p*.02),tr=fract(hh);g=mix(g,vec3(.135,.138,.062)*(.86+.28*vn(p*.03)),tor)*(1.-.30*tor*smoothstep(.0,.35,tr)*smoothstep(.75,.45,tr)*smoothstep(25.,60.,vP.y));} // the Tor: cropped grass over seven old terraces
 return lit(g,nn,.85,.25,v);}
vec3 water(vec3 P,vec3 v,float t,float shallow){vec2 p=P.xz;float far=t/90.;float gust=smoothstep(.25,.85,vn(p*.012+vec2(uTime*.03,0.))*.7+vn(p*.05)*.3);float amp=(.010+.075*gust)*uWind*(1.-.75*shallow);vec3 n=wn(p,uTime,far);n=normalize(vec3(n.x*amp,1.,n.z*amp));
 float c=max(-v.y,.0);float slope=amp*.9;float ce=max(dot(-v,n),0.);ce=sqrt(ce*ce+slope*slope*.35);float F=.036+.964*pow(1.-ce,5.);vec3 r=reflect(v,n);r.y=max(r.y,.004);r=normalize(r);
 // reeds standing at the far bank, seen upside down
 float kn=smoothstep(60.,12.,t);vec3 r2=reflect(v,normalize(vec3(n.x*kn,1.,n.z*kn)));r2.y=max(r2.y,.004);float hit=0.,h=0.;vec2 rd=normalize(r2.xz);float rs=r2.y/max(length(r2.xz),1e-3);float s=.0;for(int i=0;i<14;i++){vec2 z=p+rd*s;float sr=-sdf(z,1);if(sr<7.)sr-=wob(z);if(sr<.12){hit=1.;break;}s+=max(sr*.8,.25+.004*t);h=s*rs;if(h>HR+1.6)break;}
 h=s*rs;vec2 uv=gl_FragCoord.xy/uRes;vec2 dis=vec2(n.x,n.z)*vec2(.55,1.)*(.9/(1.+t*.004));float bl=clamp(log2(1.+slope*170.),0.,4.2)+3.*smoothstep(.22,.62,c);vec3 R=textureLod(uRefl,vec2(uv.x+dis.x*.35,uv.y-abs(dis.y)*.55),bl).rgb;
 float sp=min(1.5,s*slope*.8);if(hit>.5&&h<HR+sp){vec2 e=vec2(1.5,0),w=p+rd*s;vec2 g=normalize(vec2(sdf(w+e.xy,1)-sdf(w-e.xy,1),sdf(w+e.yx,1)-sdf(w-e.yx,1))+1e-4);vec3 W=reedWall(w,min(h,HR),g,r2,smoothstep(160.,40.,t),t/uFocal);R=mix(R,W,smoothstep(HR+sp,HR-.5-sp,h+.3*vn(w*3.)*smoothstep(120.,40.,t)));}
 vec3 body=vec3(.070,.058,.038)*uAmb;R*=clamp(1.+6.*dot(n.xz,-normalize(uSun.xz)),.65,1.5);vec3 c0=mix(body,R,F);
 vec3 Hv=normalize(uSun-v);vec2 e2=Hv.xz/max(Hv.y,.03)-n.xz/max(n.y,.3)*1.4;float sg=max(slope*(.42+.9*sat(far*.6)),.0075),D=exp(-dot(e2,e2)/(2.*sg*sg))/(6.2832*sg*sg);
 if(D>.02&&uSun.y>-.012)c0+=uSunCol*min((.02+.98*pow(1.-max(dot(-v,Hv),0.),5.))*D/(4.*max(c,.05)),26.)*reedShade(p,0.)*smoothstep(-.012,.01,uSun.y);return c0;}
void main(){vec3 v=normalize(vP-uCam);float t=length(vP-uCam);vec3 P=vP,col;float dn=smoothstep(260.,60.,t),foot=t/(uFocal*max(-v.y,.008));if(uMirror>.5&&vP.y<=.02)discard;gl_FragDepth=gl_FragCoord.z;
 bool in1=max(abs(vP.x),abs(vP.z))<2040.&&vP.y<1.;
 if(!in1){float wet;col=field(vP.xz,v,t,foot,wet);if(wet>.01&&vP.y<2.){vec3 r=vec3(v.x,-v.y,v.z);col=mix(col,sky(normalize(r+vec3(0,.02,0)))*(.02+.98*pow(1.-max(-v.y,0.),5.)),wet*.9);}O=vec4(inAir(col,vP),0.);return;}
 // walk the view ray down through the reeds to the ground
 bool done=false;float cov=0.;vec3 rc=vec3(0),rp=vP;
 float hh=HR*(foot>.8?1.+(vn(vP.xz*.19)-.5)*.62*(1.-smoothstep(1.5,5.,foot)):1.);vec2 Af=vP.xz-v.xz*hh/max(-v.y,.008);gX=dFdx(vP.xz);gY=dFdy(vP.xz);float rf=bed(Af,foot),rw=max(fwidth(rf),.04);
 if(foot>.8){ // a pixel is wider than the bank is sharp: work out how much of it is reed
  float g1=rag(mix(Af,vP.xz,.4),(textureLod(uM1,muv(mix(Af,vP.xz,.4)),max(0.,log2(rw))).g*255.-128.)/127.*14.,foot),g2=rag(mix(Af,vP.xz,.8),(textureLod(uM1,muv(mix(Af,vP.xz,.8)),max(0.,log2(rw))).g*255.-128.)/127.*14.,foot);float c0=smoothstep(-.7,.7,(rf-.8)/rw),cw=max(smoothstep(-.7,.7,g1/rw),smoothstep(-.7,.7,g2/rw)*.8);
  cov=max(c0,cw);if(cov>.004){vec2 g=inward(Af);float face=max(-dot(g,normalize(uSun.xz)),0.);vec3 a=c0>.004?reedTop(Af,v,t,foot,rf,g,reedTex(Af)):vec3(0);float hi=smoothstep(-.7,.7,g1/rw);float fl=t/uFocal;vec2 vh=v.xz/max(length(v.xz),1e-4),pw=Af+vh*clamp(-rf/max(dot(g,vh),.25),0.,hh*length(v.xz)/max(-v.y,.008));float wx=smoothstep(.35,.65,abs(g.x)),sk=(.45+1.1*mix(.5,stems(pw,wx,1.9,0.),1.-smoothstep(.20,.60,fl)))*(.55+.9*mix(.5,stems(pw,wx,.55,40.),1.-smoothstep(.7,2.,fl)));vec3 b=reedAlb(pw,max(fl,.4))*sk*vec3(.66,.61,.56)/PI*(uAmb*PI*mix(.20,.50,hi)+uSunCol*(face*.34+.05)*mix(.35,1.1,hi));rc=mix(b,a,c0/cov);rp=vec3(Af.x,HR,Af.y);}
  if(cov>.996){col=rc;P=rp;done=true;}
 }else if(uCam.y>HR+.8){
  float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));const float H0=3.0;float cot=length(v.xz)/max(-v.y,.004),hz=H0*cot,s=0.,near=smoothstep(170.,50.,t);vec2 vh=v.xz/max(length(v.xz),1e-4),A=vP.xz-vh*hz;
  float s0=0.;bool last=false;for(int i=0;i<33;i++){if(s>=hz){if(last)break;last=true;s=hz-.004;}vec2 w=A+vh*s;float y=H0*(1.-s/hz),r=sdf(w,1);if(r<-7.){s0=s;s+=max((-r-6.6)*.96,max(.25,hz*.034));continue;}
   float rr;vec4 a;float h=canopy(w,r,foot,near,rr,a);
   if(rr<-.7){s0=s;s+=max((-rr-.6)*.5,max(.22,hz*.030));continue;}
   if(y<h){for(int k=0;k<4;k++){float m=(s0+s)*.5;vec2 w1=A+vh*m;float y1=H0*(1.-m/hz),r1;vec4 a1;float h1=canopy(w1,sdf(w1,1),foot,near,r1,a1);if(y1<h1){s=m;w=w1;y=y1;h=h1;rr=r1;a=a1;}else s0=m;}
    float side=smoothstep(.84,.40,y/HR)*smoothstep(4.5,1.6,rr);vec2 g=inward(w);vec3 tp=reedTop(w,v,t,foot,rr,g,a);if(side>.01)tp=mix(tp,reedWall(w,y,g,v,dn,t/uFocal),side);col=tp;P=vec3(w.x,y,w.y);done=true;break;}
   s0=s;s+=max((y-h)*cot*mix(.9,.55,near),max(.07+.0022*t,hz*.020))*(.72+.5*ign);}
 }
 if(!done){float w=sdf(vP.xz,0)+(vn(vP.xz*.10+7.)-.5)*3.2+(vn(vP.xz*1.3)-.5)*.8*dn;float aa=max(fwidth(w),.05);float k=smoothstep(-aa,aa,w);float wet;vec3 land=field(vP.xz,v,t,foot,wet);float under=smoothstep(-6.,3.,sdf(vP.xz,2));if(under>.01){vec2 q=vP.xz;float n0=1.-smoothstep(.05,.22,foot),n1=1.-smoothstep(.25,1.1,foot),m=fbm(q*.4),lf=mix(.5,vn(q*7.)*.5+vn(q*17.+3.)*.5,n0),tf=mix(.5,vn(q*1.7)*.6+vn(q*3.9)*.4,n1);
   // leaf litter, moss and bramble under the trees, with a little light let through
   vec3 fl=mix(vec3(.150,.098,.052),vec3(.092,.078,.050),smoothstep(.35,.65,m));fl=mix(fl,vec3(.075,.092,.036),smoothstep(.52,.70,m*.6+tf*.4)*.8);fl*=.55+.9*lf;fl*=.7+.6*tf;
   float dap=smoothstep(.50,.66,vn(q*vec2(.35,.35)+7.)*.6+vn(q*1.1)*.4)*mix(.25,1.,smoothstep(5.,-5.,sdf(q,2)));land=mix(land,fl/PI*(uAmb*PI*mix(.62,.85,smoothstep(4.,-4.,sdf(q,2)))+uSunCol*(.05+.30*dap)),under*.92);}{float k1=1.-smoothstep(.5,1.6,foot),k0=1.-smoothstep(.12,.45,foot);vec2 q=vP.xz,sx=normalize(uSun.xz)*.45;float b=mix(.5,vn(q*1.5),k1),b2=mix(.5,vn(q*4.1)*.6+vn(q*9.3)*.4,k0),b3=vn(q*.33),rl=(vn(q*1.5)-vn((q+sx*.6)*1.5))*k1;vec3 sg=mix(vec3(.098,.080,.047),vec3(.190,.160,.094),smoothstep(.25,.80,b*.45+b2*.25+b3*.30+.5*(fbm(q*.06)-.47)))*(.70+.60*b2);land=mix(land,sg/PI*(uAmb*PI*.8+uSunCol*(.24+.7*max(rl,-.2))),smoothstep(-8.5,-3.,w)*.85);}land*=mix(blades(vP.xz,foot),1.,under);land*=1.-.5*smoothstep(-1.5,0.,w);k=max(k,wet*.92*(1.-under));
  col=k>.003?mix(land,water(vP,v,t,wet*(1.-smoothstep(-aa,aa,w))),k):land;}
 if(!done&&cov>.004){col=mix(col,rc,cov);}
 if(done){float z=-(viewMatrix*vec4(P,1.)).z;gl_FragDepth=clamp(.5+.5*(-vZ.x*z+vZ.y)/z,0.,1.);}
 O=vec4(inAir(col,P),0.);}`;
