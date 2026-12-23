// Fine threads of light: you to your seven, and (in the maths view) everyone near you to theirs.
import * as T from '../vendor/three.module.js';
import { mat } from './world.js';
export class Threads {
  constructor(world, cap = 3600) {
    this.cap = cap; const g = this.g = new T.InstancedBufferGeometry(); const S = 14, P = [], X = []; for (let i = 0; i <= S; i++) P.push(i / S, -1, 0, i / S, 1, 0); for (let i = 0; i < S; i++) X.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setIndex(X);
    this.d = new Float32Array(cap * 12); this.b = new T.InstancedInterleavedBuffer(this.d, 12); this.b.setUsage(T.DynamicDrawUsage); ['aA', 'aB', 'aC'].forEach((n, i) => g.setAttribute(n, new T.InterleavedBufferAttribute(this.b, 4, i * 4))); g.instanceCount = 0; this.n = 0;
    this.m = mat({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, side: T.DoubleSide, uniforms: { uGain: { value: 1 } },
      // slack threads hang and drift, strained ones pull straight; beads of light run from the neighbour to you
      vertexShader: `in vec4 aA,aB,aC;uniform float uFocal;out vec2 q;flat out vec4 vC;out float vX;flat out vec2 vS;
void main(){vec3 a=aA.xyz,b=aB.xyz;float t=position.x,st=aC.w,L=length(b-a),ph=fract(dot(floor(aC.rgb*99.)+aA.w*9e3,vec3(.37,.71,.13)));float bow=4.*t*(1.-t);vec3 D=(b-a)/max(L,1e-3),side=normalize(cross(D,vec3(.3,1.,.2)));
 vec3 p=mix(a,b,t);float slack=(1.-st)*L;p+=(vec3(0,-1,0)*.075+side*.05*sin(uTime*2.1+L*17.))*bow*slack+side*sin(t*9.+uTime*5.+L*31.)*.006*slack*bow;
 vec4 c=viewMatrix*vec4(p,1.),ca=viewMatrix*vec4(a,1.),cb=viewMatrix*vec4(b,1.);vec3 d=normalize(cb.xyz-ca.xyz),s=normalize(cross(d,c.xyz));float w=max(aA.w*2.1,1.25*max(-c.z,.02)/uFocal)*(.30+.70*sin(3.14159*clamp(t,.0,1.)));c.xyz+=s*position.y*w;q=vec2(t,position.y);vX=t*L;vS=vec2(st,ph+L);
 vC=vec4(aC.rgb,aB.w*min(1.,aA.w*2.1/w*1.5+.18)*smoothstep(.10,.45,-c.z)*mix(1.,.45,smoothstep(8.,45.,-c.z)));gl_Position=projectionMatrix*c;if(ca.z>-.05||cb.z>-.05)gl_Position=vec4(2,2,2,1);}`,
      fragmentShader: `in vec2 q;in float vX;flat in vec4 vC;flat in vec2 vS;uniform float uGain;void main(){float e=smoothstep(0.,.20,q.x)*smoothstep(1.,.80,q.x),y=q.y*q.y;float run=fract(vX*.85+uTime*(1.1+1.5*vS.x)+vS.y);float bead=exp(-pow((run-.5)*7.,2.));float core=exp(-y*22.),halo=exp(-y*3.4);
 O=vec4(vC.rgb*vC.a*e*(core*(.42+.95*bead)+halo*(.05+.24*bead))*uGain,0.);}` });
    this.o = new T.Mesh(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 6; world.scene.add(this.o);
  }
  begin() { this.n = 0; }
  add(ax, ay, az, bx, by, bz, w, a, r, g, b, strain = .5) { if (this.n >= this.cap) return; const o = this.n++ * 12, d = this.d; d[o] = ax; d[o + 1] = ay; d[o + 2] = az; d[o + 3] = w; d[o + 4] = bx; d[o + 5] = by; d[o + 6] = bz; d[o + 7] = a; d[o + 8] = r; d[o + 9] = g; d[o + 10] = b; d[o + 11] = strain; }
  end(gain) { this.m.uniforms.uGain.value = gain; this.g.instanceCount = this.n; this.b.clearUpdateRanges(); this.b.addUpdateRange(0, this.n * 12); this.b.needsUpdate = true; this.o.visible = this.n > 0; }
}
