// Rendering: mirror pass for the water, the scene in high dynamic range, then lens and film.
import * as T from '../vendor/three.module.js';
import { U } from './world.js';
const FS = new T.BufferGeometry(); FS.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
// one broken pixel would spread through the glow as a black hole, so none gets past here (a test on the bits, which fast maths can't optimise away)
const OK = 'vec3 ok(vec3 c){uvec3 b=floatBitsToUint(c)&0x7f800000u;return vec3(b.x==0x7f800000u?0.:c.x,b.y==0x7f800000u?0.:c.y,b.z==0x7f800000u?0.:c.z);}\n';
const pass = (fs, u) => { const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'in vec3 position;out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;in vec2 v;out vec4 O;\n' + OK + fs }); const q = new T.Mesh(FS, m); q.frustumCulled = false; const s = new T.Scene(); s.add(q); s.u = u; return s; };
export class Gfx {
  constructor(canvas, { low = false, film = false } = {}) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: film, alpha: false }); r.autoClear = false; r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.info.autoReset = false;
    this.low = low; this.film = film; this.cam = new T.PerspectiveCamera(60, 1, .05, 30000); this.cam.matrixWorldAutoUpdate = false; this.flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.time = 0; this.reflScale = low ? .4 : .6; this.dpr = 1;
    this.down = pass('uniform sampler2D t;uniform vec2 px;uniform float first;vec3 g(vec2 o){vec3 c=ok(texture(t,v+o*px).rgb);return first>.5?c/(1.+max(c.r,max(c.g,c.b))*.02):c;}void main(){vec3 c=g(vec2(0))*4.+g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1));O=vec4(c/8.,1);}', { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } });
    this.up = pass('uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0);c+=texture(t,v+px*vec2(-2,0)).rgb+texture(t,v+px*vec2(2,0)).rgb+texture(t,v+px*vec2(0,2)).rgb+texture(t,v+px*vec2(0,-2)).rgb;c+=2.*(texture(t,v+px*vec2(-1,1)).rgb+texture(t,v+px*vec2(1,1)).rgb+texture(t,v+px*vec2(1,-1)).rgb+texture(t,v+px*vec2(-1,-1)).rgb);O=vec4(c/12.*k,1);}', { t: { value: null }, px: { value: new T.Vector2() }, k: { value: 1 } }); this.up.children[0].material.blending = T.AdditiveBlending; this.up.children[0].material.transparent = true;
    this.add = pass('uniform sampler2D t;uniform float k;void main(){O=vec4(min(ok(texture(t,v).rgb),vec3(400.))*k,1);}', { t: { value: null }, k: { value: 1 } }); Object.assign(this.add.children[0].material, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation, transparent: true });
    this.final = pass(FINAL, { t: { value: null }, b: { value: null }, ex: { value: 1 }, seed: { value: 0 }, res: { value: new T.Vector2() }, vig: { value: .34 }, fade: { value: 1 }, warm: { value: 0 }, dark: { value: 0 }, asp: { value: 1 }, grain: { value: .012 }, aa: { value: film ? 0 : 1 }, rad: { value: 0 }, open: { value: 1 }, tune: { value: 0 }, dull: { value: 0 }, pop: { value: 0 } });
  }
  size(w, h, dpr = 1) {
    this.dpr = dpr;    const W = Math.round(w * dpr), H = Math.round(h * dpr); if (W === this.W && H === this.H) return; this.W = W; this.H = H; this.r.setPixelRatio(1); this.r.setSize(W, H, false); const HF = T.HalfFloatType, o = { type: HF, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false };
    for (const k of ['rt', 'mir', 'acc']) this[k]?.dispose(); this.mips?.forEach(m => m.dispose());
    this.rt = new T.WebGLRenderTarget(W, H, { ...o, samples: 4 }); const s = this.film ? 1 : this.reflScale; this.mir = new T.WebGLRenderTarget(Math.round(W * s), Math.round(H * s), { ...o, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
    if (this.film) this.acc = new T.WebGLRenderTarget(W, H, { ...o, type: T.FloatType, depthBuffer: false }); this.mips = []; let a = W, b = H; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new T.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); }
    this.cam.aspect = W / H; U.uRes.value.set(W, H); U.uRefl.value = this.mir.texture;
  }
  // the camera is placed by hand: position, forward, up, field of view
  place(pos, fwd, up, fov, jx = 0, jy = 0, sx = 0, sy = 0) { // sx, sy slide the picture the way a shift lens does
    const c = this.cam, z = fwd.clone().negate().normalize(), x = new T.Vector3().crossVectors(up, z).normalize(), y = new T.Vector3().crossVectors(z, x); c.matrixWorld.makeBasis(x, y, z).setPosition(pos); c.position.copy(pos); c.fov = fov; c.updateProjectionMatrix();
    c.projectionMatrix.elements[8] += jx * 2 / this.W - sx; c.projectionMatrix.elements[9] += jy * 2 / this.H - sy; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.matrixWorldInverse.copy(c.matrixWorld).invert(); U.uFocal.value = this.H / 2 / Math.tan(fov * Math.PI / 360);
  }
  scene(world, birds, hidden) {
    const { r, cam } = this, V = cam.matrixWorldInverse, W = cam.matrixWorld, mir = MIR, keepV = V.clone(), keepW = W.clone(), pv = new T.Matrix4(); r.info.reset(); U.uTime.value = this.time;
    world.now.before?.(cam); const dry = world.now.dry || []; dry.forEach(o => { o.visible = false; }); // mirror pass
    U.uMirror.value = 1; U.uCam.value.set(cam.position.x, -cam.position.y, cam.position.z); V.multiply(mir); W.copy(V).invert(); world.inv.value.copy(pv.multiplyMatrices(cam.projectionMatrix, V)).invert(); const hid = hidden || []; hid.forEach(o => { o.userData.v = o.visible; o.visible = false; });
    U.uRefl.value = null; r.setRenderTarget(this.mir); r.clear(); r.render(world.scene, cam); hid.forEach(o => { o.visible = o.userData.v; }); U.uRefl.value = this.mir.texture;
    dry.forEach(o => { o.visible = true; }); // the scene itself
    V.copy(keepV); W.copy(keepW); U.uMirror.value = 0; U.uCam.value.copy(cam.position); world.inv.value.copy(pv.multiplyMatrices(cam.projectionMatrix, V)).invert(); r.setRenderTarget(this.rt); r.clear(); r.render(world.scene, cam);
  }
  clearAcc() { this.r.setRenderTarget(this.acc); this.r.setClearColor(0, 0); this.r.clear(); }
  accumulate(k) { this.add.u.t.value = this.rt.texture; this.add.u.k.value = k; this.r.setRenderTarget(this.acc); this.r.render(this.add, this.flat); }
  finish(src, o = {}) {
    const { r, flat, mips: m } = this; let t = src.texture, w = src.width, h = src.height; for (let i = 0; i < m.length; i++) { this.down.u.t.value = t; this.down.u.px.value.set(1 / w, 1 / h); this.down.u.first.value = i ? 0 : 1; r.setRenderTarget(m[i]); r.render(this.down, flat); t = m[i].texture; w = m[i].width; h = m[i].height; }
    for (let i = m.length - 1; i > 0; i--) { this.up.u.t.value = m[i].texture; this.up.u.px.value.set(1 / m[i].width, 1 / m[i].height); this.up.u.k.value = .82; r.setRenderTarget(m[i - 1]); r.render(this.up, flat); }
    const u = this.final.u; u.t.value = src.texture; u.b.value = m[0].texture; u.res.value.set(this.W, this.H); u.asp.value = this.W / this.H; for (const k in o) if (u[k]) u[k].value = o[k]; r.setRenderTarget(null); r.render(this.final, flat);
  }
}
const MIR = new T.Matrix4().makeScale(1, -1, 1);
const FINAL = /* glsl */`
uniform sampler2D t,b;uniform float ex,seed,vig,fade,warm,dark,asp,grain,aa,rad,open,tune,dull,pop;uniform vec2 res;
// AgX, by Troy Sobotka, in the compact form by Benjamin Wrensch
vec3 agx(vec3 c){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);c=A*c;c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);vec3 x=c*c,y=x*x;c=15.5*y*x-40.14*y*c+31.96*y-6.868*x*c+.4298*x+.1191*c-.00232;
 float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.12));c=l+(c-l)*1.16;const mat3 B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return clamp(B*c,0.,1.);}
float sat01(float x){return clamp(x,0.,1.);}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float lu(vec3 c){float l=dot(c*ex,vec3(.3,.59,.11));return sqrt(l/(1.+l));}
// the marsh is drawn by marching rays, which the hardware can't smooth; it marks itself with a clear alpha and gets its edges filtered here
vec3 calm(vec4 m){vec2 p=1./res;float M=lu(m.rgb),a=lu(texture(t,v+p*vec2(-1,-1)).rgb),b=lu(texture(t,v+p*vec2(1,-1)).rgb),c=lu(texture(t,v+p*vec2(-1,1)).rgb),d=lu(texture(t,v+p*vec2(1,1)).rgb);float lo=min(M,min(min(a,b),min(c,d))),hi=max(M,max(max(a,b),max(c,d)));if(hi-lo<max(.03,hi*.09))return m.rgb;
 vec2 q=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float k=1./(min(abs(q.x),abs(q.y))+max((a+b+c+d)*.03,.008));q=clamp(q*k,-6.,6.)*p;vec3 A=.5*(texture(t,v-q/6.).rgb+texture(t,v+q/6.).rgb),B=A*.5+.25*(texture(t,v-q*.5).rgb+texture(t,v+q*.5).rgb);float l=lu(B);return l<lo||l>hi?A:B;}
void main(){if(rad>.5){vec2 q=abs((v-.5)*res)-.5*res*vec2(1.,open)+rad;if(open*res.y<rad*2.)discard;if(length(max(q,0.))>rad)discard;}vec4 m=texture(t,v);m.rgb=ok(m.rgb);vec3 c=aa>.5&&m.a<.9?mix(calm(m),m.rgb,sat01(m.a)):m.rgb;vec3 B=texture(b,v).rgb;c=mix(c,B*.22*mix(vec3(1),vec3(1.30,1.,.66),tune),.10+.09*tune+.10*pop);vec2 q=(v-.5)*vec2(min(asp,1.6),1.);float d=dot(q,q);c*=ex*mix(1.,1./(1.+d*2.2),vig*(2.+.5*dull-1.1*tune))*(1.+.10*tune+.22*pop);c=agx(c);c=mix(c,c*c*(3.-2.*c),.28);
 float gr=dot(c,vec3(.2126,.7152,.0722));c=max(gr+(c-gr)*(1.-.20*dull+.20*tune),0.);c*=mix(vec3(1),vec3(1.055,1.,.90),tune*.85);c+=tune*vec3(.010,.003,-.004)*(1.-c);
 c*=fade;c=mix(c,c*vec3(.55,.62,.75),dark);vec2 s=gl_FragCoord.xy+seed*vec2(37.,17.);float n=h(s)+h(s+71.7)-1.;float l=dot(c,vec3(.33));c+=n*(grain*(1.-l*.6)+.0025);O=vec4(c,1.);}`;
