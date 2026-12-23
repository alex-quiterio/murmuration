// Shader pieces that everything in the scene shares: one sky, one light, one air.
export const COMMON = /* glsl */`
precision highp float; precision highp sampler3D;
uniform sampler3D uLut; uniform sampler2D uNoise, uCA, uC0, uC1; uniform float uEl, uCmix, uTime, uMist, uHaze, uFlat, uCool; uniform vec2 uCs; uniform vec3 uKind; uniform vec4 uDust; uniform vec3 uBounce; uniform vec3 uSun, uSunCol, uAmb, uCam;
#define PI 3.14159265
float sat(float x){return clamp(x,0.,1.);} float sq(float x){return x*x;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
// value noise; the random numbers wait in a small texture, so four of them cost one lookup
float vn(vec2 p){vec2 i=floor(p),f=p-i;return textureLod(uNoise,(i+f*f*f*(f*(f*6.-15.)+10.)+.5)/256.,0.).r;}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.5;}return s;}
// clear air, from the table worked out offline
vec3 air(vec3 d){vec2 h=normalize(d.xz+1e-6),s=normalize(uSun.xz);float a=acos(clamp(dot(h,s),-1.,1.)),e=asin(clamp(d.y,-1.,1.));
 float u=pow(a/PI,1./1.6),v=e<0.?.1*sat(1.+e/.06):.1+.9*sqrt(e/(PI*.5));return exp2(texture(uLut,vec3((u*63.+.5)/64.,(v*95.+.5)/96.,(uEl+.5)/16.)).rgb)*mix(vec3(1),uDust.rgb,uDust.a*exp(-max(d.y,0.)*5.));}
vec4 cloud(vec3 d){float e=asin(clamp(d.y,-1.,1.));if(e<=0.)return vec4(0);vec2 p=vec2(atan(d.x,-d.z)/(2.*PI)+1.,1.-sqrt(e/(PI*.5)));p.x=fract(mix(p.x,1.28333-p.x,uKind.y));
 float a=texture(uCA,p).r;vec3 c0=pow(texture(uC0,p).rgb,vec3(2.5))*uCs.x,c1=pow(texture(uC1,p).rgb,vec3(2.5))*uCs.y;float thin=mix(.50,1.,smoothstep(.18,.55,a));return vec4(mix(c0,c1,uCmix),a)*thin*smoothstep(0.,.012,e)*(uKind.x>.99?1.:smoothstep(.78-uKind.x*.8,1.08-uKind.x*.8,vn(d.xz/(max(d.y,0.)+.32)*vec2(1.9,2.3)+uKind.z*13.)));}
vec3 sky(vec3 d){vec3 c=air(d);vec4 k=cloud(d);c=c*(1.-k.a)+k.rgb;return c;}
vec3 sunDisc(vec3 d){float m=dot(d,uSun);float a=acos(clamp(m,-1.,1.));float s=smoothstep(.0052,.0044,a);return uSunCol*s*900.*(1.-cloud(d).a);}
// light arriving at a surface that faces n (sky dome above, dark marsh below)
vec3 ambient(vec3 n){vec3 u=air(normalize(vec3(n.x,max(n.y,0.)*.9+.16,n.z)));float g=sat(.5-.5*n.y);return PI*mix(u*.75+uAmb*.10,uAmb*uBounce,g*g*(3.-2.*g));}
// haze plus the mist that settles on cold water at dusk
float mistAt(vec2 p){return smoothstep(.28,.78,vn(p*.0042+vec2(uTime*.004,3.))*.65+vn(p*.013-vec2(uTime*.006,0.))*.35);}
vec4 airlight(vec3 a,vec3 b){vec3 d=b-a;float t=length(d);d/=t;float h=7.5,k=clamp(d.y*t/h,-40.,1e4);float col=exp(-max(a.y,0.)/h)*(abs(k)<1e-3?1.:(1.-exp(-k))/k)*t;
 vec2 m=(abs(d.y)>1e-4&&d.y<0.)?b.xz:mix(a.xz,b.xz,.6);float om=col*uMist*(.18+1.5*mistAt(m))*(.04+.96*smoothstep(30.,420.,t)),oh=t*uHaze*(.55+.45*exp(-max(b.y,0.)/90.)),od=om+oh;
 vec3 c=air(normalize(vec3(d.x,max(d.y,.0)+.018,d.z)));float f=max(dot(d,uSun),0.);c*=1.-.72*smoothstep(.03,.42,-d.y);c+=uSunCol*(.022*pow(f,6.)+.10*pow(f,40.))*smoothstep(120.,1500.,t);c*=.93;return vec4(mix(c,mix(c,uAmb*.92,uCool),om/max(od,1e-6)),1.-exp(-od));}
vec3 inAir(vec3 c,vec3 p){vec4 f=airlight(uCam,p);return mix(c,f.rgb,f.a);}
`;
