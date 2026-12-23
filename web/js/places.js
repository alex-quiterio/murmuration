// The other three places. Each one is a ground, what grows on it, and the air above it; the sky and the light are shared with the marsh.
import * as T from '../vendor/three.module.js';
import { U, mat, buf, tex, landGeo, TREE_V, TREE_F, REED_F } from './world.js';
const { sin, cos, PI, hypot, max, min, floor, sqrt } = Math, V3 = a => ({ value: new T.Vector3(...a) }), quad = [[-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3]];
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const still = o => { o.frustumCulled = false; return o; };
const inst = (n, attrs, pos = quad) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos[0]), 3)); g.setIndex(pos[1]); for (const k in attrs) g.setAttribute(k, new T.InstancedBufferAttribute(attrs[k], attrs[k].length / n)); g.instanceCount = n; return g; };
const GV = `out vec3 vP;out vec3 vN;void main(){vP=position;vN=normal*(normal.y<0.?-1.:1.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;

// shared by all three: light on rough ground, and water that mirrors the sky and the birds
const LAND = /* glsl */`
in vec3 vP;in vec3 vN;uniform sampler2D uRefl;uniform vec2 uRes;uniform float uWind,uMirror,uFocal;uniform vec4 uGust;
vec3 lit(vec3 alb,vec3 n,float ao,float thru,vec3 v,float soft){vec3 a=ambient(n)*ao;float d=max(dot(n,uSun),0.),back=pow(sat(dot(v,uSun)),3.);return alb/PI*(a+uSunCol*(d+thru*back)*soft);}
vec3 waves(vec2 p,float t,float far){vec2 g=vec2(0);float a=1.;mat2 r=mat2(.8,.6,-.6,.8);vec2 q=p*.55;for(int i=0;i<5;i++){vec2 s=q+vec2(t*.55,t*.22)*(1.+.3*float(i));float e=.18,n=vn(s);g+=a*vec2(vn(s+vec2(e,0))-n,vn(s+vec2(0,e))-n)/e*(1.-sat(far*float(i+1)*.16));q=r*q*1.93;a*=.62;}return vec3(-g.x,1.,-g.y);}
// n: the surface, rough: how much it scatters, F0..: what a wet thing gives back
vec3 shine(vec3 P,vec3 v,vec3 n,float slope,float far,out float F){float c=max(-v.y,0.),ce=max(dot(-v,n),0.);ce=sqrt(ce*ce+slope*slope*.35);F=.030+.97*pow(1.-ce,5.);vec2 uv=gl_FragCoord.xy/uRes,dis=n.xz*vec2(.55,1.);float bl=clamp(log2(1.+slope*170.),0.,5.)+2.*smoothstep(.22,.62,c)*smoothstep(0.,.05,slope);
 vec3 R=textureLod(uRefl,vec2(uv.x+dis.x*.35,uv.y-abs(dis.y)*.55),bl).rgb;vec3 H=normalize(uSun-v);vec2 e2=H.xz/max(H.y,.03)-n.xz/max(n.y,.3)*1.4;float sg=max(slope*(.42+.9*sat(far*.6)),.0075),D=exp(-dot(e2,e2)/(2.*sg*sg))/(6.2832*sg*sg);
 if(D>.02&&uSun.y>-.012)R+=uSunCol*min((.02+.98*pow(1.-max(dot(-v,H),0.),5.))*D/(4.*max(c,.05)),26.)/max(F,.03)*smoothstep(-.012,.01,uSun.y);return R;}
`;

// ------------------------------------------------------------------ The Wash at low tide: mud, creeks, a skin of water, wind
const FLATS = LAND + /* glsl */`
const vec2 SEA=vec2(-.77715,.62932);
float gustAt(vec2 p){float s=dot(p,uGust.xy)-uTime*uGust.z-uGust.w,g=sin(s*.055)*sin(s*.021+1.1);return max(g,0.)*abs(g)*smoothstep(.18,.62,vn(p*.011)+.18);}
vec2 bend(vec2 p){return p+(vec2(vn(p*.0052+3.),vn(p*.0052+41.))-.5)*104.+(vec2(vn(p*.021+7.),vn(p*.021+23.))-.5)*30.;}
float rill(float y,float s){return abs(fract(y/s)-.5)*s;}
// height of the mud above the water lying on it, in metres
float level(vec2 p,float foot,out float creek){vec2 q=vec2(dot(p,SEA),dot(p,vec2(-SEA.y,SEA.x))),w=bend(p);float tilt=.30-q.x*.00055-smoothstep(560.,1100.,q.x)*1.5+smoothstep(-500.,-900.,q.x)*.55;
 float bars=(vn(vec2(q.x*.0135,q.y*.0042)+5.)-.5)*.95+(vn(vec2(q.x*.041,q.y*.015)+w*.004)-.5)*.40+(vn(p*.11)-.5)*.13*(1.-smoothstep(3.,9.,foot));
 float a=rill(dot(w,vec2(-SEA.y,SEA.x))+30.,236.),b=rill(dot(w,vec2(.92,-.10)+SEA*.35)+18.*vn(p*.018+50.),83.),c=rill(dot(w,vec2(.35,.94))+9.*vn(p*.06+5.),27.);float wide=2.2+5.*sat(q.x*.0016+.45);
 creek=exp(-sq(a/(wide*1.7)))*1.25+exp(-sq(b/1.9))*.62*smoothstep(96.,14.,a+34.*(vn(p*.013+70.)-.5))+exp(-sq(c/.55))*.26*smoothstep(30.,5.,b+16.*(vn(p*.03+20.)-.5))*(1.-smoothstep(1.5,5.,foot));return tilt+bars-creek;}
void main(){vec3 v=normalize(vP-uCam);float t=length(vP-uCam),foot=t/(uFocal*max(-v.y,.008)),far=t/90.;vec2 p=vP.xz;if(uMirror>.5&&vP.y<=.02)discard;vec3 col;
 if(vP.y>.04){ // the shore and the country behind it
  float n=fbm(p*.006),m=vn(p*.0021+4.),h=vP.y,hedge=smoothstep(.62,.70,vn(p*vec2(.011,.004)))*(1.-smoothstep(5000.,9000.,t));vec3 g=mix(vec3(.105,.088,.046),vec3(.066,.078,.030),smoothstep(1.2,4.,h));g=mix(g,vec3(.150,.118,.070),smoothstep(.45,.7,m)*smoothstep(3.,8.,h));g*=.7+.6*n;g=mix(g,vec3(.030,.028,.018),hedge*.8);
  col=lit(g,normalize(vec3(vN.x*1.5,vN.y,vN.z*1.5)),.9,.3,v,2.6);O=vec4(inAir(col,vP),0.);return;}
 float cr,h=level(p,foot,cr),gu=gustAt(p),n1=1.-smoothstep(.10,.38,foot),n2=1.-smoothstep(.02,.07,foot),n0=1.-smoothstep(.8,3.,foot);vec2 e=vec2(max(.5,foot*1.5),0);float c1,hx=level(p+e.xy,foot,c1)-h,hz=level(p+e.yx,foot,c1)-h;vec2 gr=vec2(hx,hz)/e.x;
 // the tide leaves ribs in the sand; water stands between them
 vec2 w=p+(vec2(vn(p*.031),vn(p*.031+9.))-.5)*9.;float ph=dot(w,vec2(-.62,.78))*5.4+3.4*vn(p*.17)+2.2*vn(p*.61+3.),ph2=dot(w,vec2(-.55,.83))*41.+3.*vn(p*1.3);float brk=.25+.95*smoothstep(.25,.7,vn(p*.23+80.)),r1=sin(ph)*brk,r2=sin(ph2);vec2 rg=vec2(-.62,.78)*cos(ph)*brk*5.4*.013*n1+vec2(-.55,.83)*cos(ph2)*41.*.0035*n2;float ribs=smoothstep(.62,.40,vn(p*.027+60.));
 float H=h+(r1*.020*n1+r2*.005*n2)*ribs+(vn(p*1.7)-.5)*.045*n1,aa=max(fwidth(H),.010),wet=1.-smoothstep(-aa,aa,H),film=smoothstep(.30,.0,H);film=max(film,.35*smoothstep(.75,.35,h));
 vec3 mud=mix(vec3(.128,.106,.082),vec3(.205,.176,.138),smoothstep(.05,.6,h+.25*(vn(p*.034)-.5)));mud=mix(mud,vec3(.082,.080,.052),smoothstep(.55,.78,vn(p*.019+12.))*.65*smoothstep(-.1,.2,h)); // a bloom of green algae here and there
 mud*=.80+.40*mix(.5,vn(p*3.1)*.6+vn(p*8.)*.4,n1);mud*=1.-.45*film;
 vec3 n=normalize(vec3(-(gr.x*1.6+rg.x*ribs),1.,-(gr.y*1.6+rg.y*ribs)));vec3 base=lit(mud,n,1.,.10,v,2.1);
 float F,sl=mix(.13,.040,film);vec3 nw=normalize(vec3(n.x*.55,1.,n.z*.55)),R=shine(vP,v,nw,sl,far,F);col=mix(base,R,F*mix(.45,.96,film)); // bare wet mud already gives back the sky
 if(wet>.003){float open=smoothstep(-.35,-1.1,h),amp=(.006+.030*open+.085*gu)*(.55+.45*smoothstep(-.02,-.25,h));vec3 k=waves(p,uTime*(1.+gu),far);k=normalize(vec3(k.x*amp,1.,k.z*amp));float F2;vec3 R2=shine(vP,v,k,amp*.9,far,F2),bed=lit(mud*.55,vec3(0,1,0),.8,0.,v,1.5);bed=mix(bed,vec3(.050,.052,.040)*uAmb,smoothstep(0.,-.5,h));vec3 wa=mix(bed,R2,F2);
  float swash=smoothstep(.05,0.,abs(h+.62+.10*sin(uTime*.35+vn(p*.02)*9.)))*smoothstep(560.,700.,dot(p,SEA));wa+=(uAmb+uSunCol*.12)*swash*.35*smoothstep(.4,.7,vn(p*.31+uTime*.1));col=mix(col,wa,wet);}
 float marsh=smoothstep(.60,.70,h+.30*(vn(p*.06)-.5)+.12*(vn(p*.4)-.5)*n0)*smoothstep(-380.,-560.,dot(p,SEA));if(marsh>.01){float q=vn(p*.9)*.6+vn(p*3.)*.4;vec3 g=mix(vec3(.085,.072,.038),vec3(.155,.118,.066),smoothstep(.3,.7,vn(p*.045)*.6+.4*mix(.5,q,n0)))*(.6+.8*mix(.5,q,n0));col=mix(col,lit(g,vec3(0,1,0),.9,.35,v,2.6),marsh);}
 O=vec4(inAir(col,vP),0.);}`;

// ------------------------------------------------------------------ red sand and spinifex; golden grass and thorn trees
const COVER = /* glsl */`
uniform vec4 uPool;uniform vec3 uSoil,uSoil2,uGrass,uGrass2,uRock,uRock2;uniform float uCover,uSav;
float pool(vec2 p){vec2 q=p-uPool.xy;q=vec2(q.x*.83+q.y*.56,q.y*.83-q.x*.56);return uPool.z-length(q*vec2(1.,uPool.w))+(vn(p*.045+2.)-.5)*uPool.z*.75+(vn(p*.16)-.5)*5.;}
float river(vec2 p){float y=dot(p-uPool.xy,vec2(-.56,.83)),x=dot(p-uPool.xy,vec2(.83,.56));return abs(y+(vn(vec2(x*.006,3.))-.5)*190.*smoothstep(20.,200.,abs(x))+(vn(vec2(x*.021,8.))-.5)*36.*smoothstep(20.,120.,abs(x)))-(8.+7.*vn(vec2(x*.013,1.)));}
float cover(vec2 p){float c=vn(p*.011+3.)*.5+vn(p*.037)*.3+vn(p*.12+5.)*.2;c=smoothstep(.62-uCover*.42,.78-uCover*.30,c);return c*smoothstep(3.,-15.-10.*vn(p*.05),pool(p))*mix(smoothstep(-1.,5.,river(p)),1.,uSav*.6);}
`;
const DRY = LAND + COVER + /* glsl */`
// ribs and gullies on the slopes: ridged noise, finer steps dropping out as they shrink below a pixel
float crag(vec2 p,float foot){float s=0.,a=.5,f=.0062;p+=(vec2(vn(p*.004),vn(p*.004+30.))-.5)*90.;for(int i=0;i<5;i++){float k=1.-smoothstep(.12,.45,foot*f);if(k<.01){s+=a*.62;}else{float r=1.-abs(2.*vn(p*f+float(i)*7.)-1.);s+=a*mix(.62,r,k);}a*=.52;f*=2.17;p=mat2(.8,.6,-.6,.8)*p;}return s;}
void main(){vec3 v=normalize(vP-uCam);float t=length(vP-uCam),foot=t/(uFocal*max(-v.y,.008)),far=t/90.,R0=length(vP.xz);vec2 p=vP.xz;if(uMirror>.5&&vP.y<=.02)discard;vec3 col;float n0=1.-smoothstep(.10,.40,foot),n1=1.-smoothstep(.5,2.,foot),n2=1.-smoothstep(4.,14.,foot);
 float hill=smoothstep(3.,60.,vP.y)*smoothstep(.02,.16,1.-vN.y)+smoothstep(120.,300.,vP.y)*.4;hill=sat(hill);float fh=t/(uFocal*max(dot(-v,normalize(vN)),.12)); // on a slope a pixel covers far less ground
 vec3 soil=mix(uSoil,uSoil2,smoothstep(.35,.68,vn(p*.0085+20.)*.6+vn(p*.05)*.4));soil*=.82+.36*mix(.5,vn(p*.7)*.5+vn(p*2.9)*.5,n1);soil*=.90+.20*mix(.5,vn(p*9.),n0);
 float bed=1.-smoothstep(-2.,3.,river(p)+(vn(p*.2)-.5)*3.*n2);bed*=step(R0,1500.);soil=mix(soil,mix(uSoil2*1.25,vec3(.42,.33,.24),.45)*(.9+.2*vn(p*.4)),bed*.85*(1.-.5*uSav));
 float c=cover(p);c=mix(c,uCover*.62,smoothstep(1500.,2600.,R0));vec2 s=normalize(uSun.xz),x=vec2(dot(p,s),dot(p,vec2(-s.y,s.x)));
 // tufts: a dark side and a long shadow, all lying the same way under a low sun
 float cl=mix(.5,vn(p*.62+7.),n1),tf=mix(.5,vn(p*1.9)*.6+vn(p*4.7)*.4,n0),st=mix(.5,vn(vec2(x.x*.16,x.y*1.15))*.6+vn(vec2(x.x*.42,x.y*3.1)+9.)*.4,1.-smoothstep(.25,1.,foot)),low=smoothstep(.16,.03,uSun.y);
 float tuft=smoothstep(.62-.34*c,.80-.30*c,cl*.72+tf*.28)*smoothstep(0.,.12,c);tuft=mix(mix(tuft,c*.72,smoothstep(.6,2.2,foot)),c*(.82+.18*tuft),uSav);vec3 g=mix(uGrass,uGrass2,smoothstep(.3,.7,vn(p*.021+4.)*.65+.35*tf))*(.62+.76*tf)*(.86+.28*cl);
 vec3 alb=mix(soil,g,tuft);float ao=1.-.35*tuft*(1.-tf);
 if(hill>.004){float band=vn(vec2(vP.y*.055+vn(p*.0016)*7.,3.))*.6+vn(vec2(vP.y*.16+vn(p*.0035)*5.,9.))*.4,sc=mix(.42,smoothstep(.49,.60,vn(p*.045)*.42+vn(p*.13)*.30+vn(p*.41)*.28),1.-smoothstep(3.,16.,fh));vec3 r=mix(uRock,uRock2,smoothstep(.40,.60,band+.22*(vn(p*.21)-.5)));r=mix(r,g*.62,sc*mix(.55,.80,uSav));alb=mix(alb,r,hill);ao=mix(ao,1.,hill);}
 vec3 nn=normalize(vec3(vN.x*1.5,vN.y,vN.z*1.5));if(hill>.004){float e=max(4.,fh*1.6),q=crag(p,fh);nn=normalize(nn+vec3(q-crag(p+vec2(e,0),fh),0.,q-crag(p+vec2(0,e),fh))/e*hill*26.);ao*=mix(1.,.50+.80*q,hill);alb*=mix(1.,.72+.45*q,hill);}
 float shade=mix(1.,mix(1.15,.52,smoothstep(.40,.66,st)*mix(.35,1.,c)),low*(1.-hill));
 vec3 a=ambient(nn)*ao;float d=max(dot(nn,uSun),0.),back=pow(sat(dot(v,uSun)),3.);float rough=mix(2.6,1.15,hill);col=alb/PI*(a+uSunCol*(d*rough+back*tuft*(.18+.45*uSav)*(1.-hill))*shade);
 float w=R0<1400.?pool(p):-99.;if(w>-14.){float aa=max(fwidth(w),.10),k=smoothstep(-aa,aa,w),damp=smoothstep(-3.6,-.2,w+(vn(p*.7)-.5)*2.*n1),bare=smoothstep(-14.,-5.,w+(vn(p*.21)-.5)*7.);col=mix(col,dot(col,vec3(.3,.5,.2))*vec3(1.62,1.22,.74),bare*.5);col*=1.-.52*damp;float F0;vec3 R1=shine(vP,v,normalize(vec3(nn.x,1.,nn.z)),.09,far,F0);col=mix(col,R1,F0*.5*damp);
  if(k>.002){float gu=smoothstep(.35,.85,vn(p*.016+vec2(uTime*.03,0.))*.7+vn(p*.05)*.3),amp=(.0035+.034*gu)*uWind;vec3 n=waves(p,uTime,far);n=normalize(vec3(n.x*amp,1.,n.z*amp));float F;vec3 R=shine(vP,v,n,amp*.9,far,F),b=mix(uSoil*.42,vec3(.030,.034,.022),smoothstep(0.,14.,w))*uAmb;col=mix(col,mix(b,R,F),k);}}
 O=vec4(inAir(col,vP),0.);}`;
// long shadows, thrown by the pictures of the trees themselves
const SHADOW_V = /* glsl */`
in vec4 aT;in float aR;uniform float uHalf;out vec2 vUV;out vec3 vP;flat out float vS;out float vL;uniform float uMirror;
void main(){vec2 s=normalize(uSun.xz);float el=max(uSun.y,.004)/length(uSun.xz),len=min(aT.w/el,150.),hw=aT.w*uHalf;vec3 c=aT.xyz;vec2 r=vec2(-s.y,s.x);float q=position.y*.5+.5;vP=vec3(c.xz+r*position.x*hw-s*(q*len*1.02-len*.02),0.).xzy;vP.y=c.y+.12;vP.xz+=0.;vUV=vec2(position.x*.5+.5,q/(2.*uHalf)+.5-.25/uHalf);vL=q*len;
 vS=mod(floor(fract(aR-atan(s.x,s.y)/(2.*PI)+1.)*8.),8.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);gl_Position.z-=.0004*gl_Position.w;if(uMirror>.5||uSun.y<.002||length(c-uCam)>1500.)gl_Position=vec4(2,2,2,1);}`;
const SHADOW_F = /* glsl */`
in vec2 vUV;in vec3 vP;flat in float vS;in float vL;uniform sampler2D uMap;
void main(){if(vUV.y<0.||vUV.y>1.)discard;float b=clamp(vL*.045,0.,3.5);float a=textureLod(uMap,(vec2(vS,0.)+vec2(clamp(vUV.x,.01,.99),1.-vUV.y))/vec2(8.,4.),max(b,log2(max(length(vP-uCam)*.02,1.)))).a;a*=.62*exp(-vL*.011)*smoothstep(.002,.02,uSun.y);vec4 f=airlight(uCam,vP);O=vec4(vec3(1.-a*(1.-f.a)),1.);}`;
// grass and spinifex, a card at a time, close to where you fly
const GRID = /* glsl */`vec3 fw=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);vec2 c=floor(uCam.xz/S+fw.xz*(float(N)*.5-24.))+vec2(gl_InstanceID%N,gl_InstanceID/N)-float(N/2),h=hash2(c+4100.),q=hash2(c+8377.),p=(c+h)*S;`;
const GRASS_V = COVER + /* glsl */`
uniform float uWind,uMirror;out vec2 vUV;out vec3 vP;flat out vec3 vAlb;flat out vec4 vL;out float vK;const float HR=.95;
void main(){gl_Position=vec4(2,2,2,1);vUV=vec2(0);vP=vec3(0);vAlb=vec3(0);vL=vec4(0);vK=0.;if(uMirror>.5||uCam.y>150.)return;`+GRID+/* glsl */`
 vec3 to=vec3(p.x,.5,p.y)-uCam;float d=length(to);if(dot(to,fw)<-3.||d<1.)return;float cv=cover(p);if(cv<.05+.9*q.y*q.y)return;float far=min(float(N)*S*.94,110.);if(d>far||q.x<max(smoothstep(20.,110.,d)*.96,smoothstep(.36,.78,abs(to.y/d))*.97))return;
 float s1=(.55+.75*h.x)*(.6+.5*cv),H=HR*1.3*s1,wd=1.05*mix(1.,s1,.6),an=h.y*22.;vec2 ax=vec2(cos(an),sin(an)),sx=normalize(uSun.xz);float y=position.y*.5+.5,X=position.x*.5;vP=vec3(p.x,H*y,p.y);vP.xz+=ax*X*wd;float gust=vn(p*vec2(.055,.035)-vec2(uTime*.42,uTime*.16));vP.xz+=vec2(.94,.34)*y*y*(.05+.22*gust+.04*sin(uTime*(2.3+q.x)+q.y*6.28))*uWind;
 float fl=q.y>.5?-1.:1.;vUV=vec2((floor(fract(q.x*37.)*7.999)+.5+X*fl*.985)/8.,1.-y*.60);vAlb=mix(uGrass,uGrass2,smoothstep(.3,.7,vn(p*.021+4.)))*(.72+.5*fract(q.y*13.7));vK=vP.y/HR;
 vL=vec4(dot(sx,ax)*fl,mix(.55,1.,h.x),.9,(1.-smoothstep(far*.72,far,d))*smoothstep(.05,.26,abs(dot(normalize(to.xz),vec2(-ax.y,ax.x)))));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const TUFT_V = COVER + TREE_V.replace('in vec4 aT;in float aR;uniform float uHalf;', 'uniform float uHalf;').replace('void main(){', /* glsl */`
void main(){gl_Position=vec4(2,2,2,1);vUV=vec2(0);vP=vec3(0);vSel=vec4(0);vRt=vec3(0);vDim=0.;vH=0.;vFd=0.;if(uMirror>.5||uCam.y>170.)return;`+GRID+/* glsl */`float cv=cover(p),dd=length(vec3(p.x,.3,p.y)-uCam),far=float(N)*S*.9;if(dd>far||dot(vec3(p.x,.3,p.y)-uCam,fw)<-3.||q.x>cv*.80*(1.-.75*smoothstep(far*.35,far,dd)))return;vec4 aT=vec4(p.x,-.16,p.y,(.55+.75*q.y)*smoothstep(far,far*.85,dd));float aR=h.x;{`) + '}';

const plant = (set, map, half, tint, list, { leaf = 1, white = 0, shadow = true, sink = 0, wide = 0, HA = 5 } = {}) => { // list: x z height seed
  const n = list.length, a = new Float32Array(n * 4), b = new Float32Array(n); list.forEach((t, i) => { a[i * 4] = t[0]; a[i * 4 + 1] = -.10 - sink * t[2]; a[i * 4 + 2] = t[1]; a[i * 4 + 3] = t[2]; b[i] = t[3]; }); const g = inst(n, { aT: a, aR: b }), u = { uMap: { value: map }, uHalf: { value: half }, uTint: V3(tint), uLeaf: { value: leaf }, uWhite: { value: white }, uWide: { value: wide } };
  const o = still(new T.Mesh(g, mat({ uniforms: u, defines: { HA: HA.toFixed(2) }, alphaToCoverage: true, side: T.DoubleSide, vertexShader: PLANT_V, fragmentShader: LEAF_F }))); o.renderOrder = 1; set.g.add(o);
  if (shadow) { const s = still(new T.Mesh(g, mat({ uniforms: u, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, vertexShader: SHADOW_V, fragmentShader: SHADOW_F }))); s.renderOrder = -3; set.g.add(s); (set.fine ??= []); }
  return o;
};
const PLANT_V = TREE_V.replace('uniform float uHalf;', 'uniform float uHalf,uWide;').replace('vec3 p=c+(r*q.x+u*q.y)', 'vec3 p=c+(r*q.x*(1.+uWide*fract(aR*23.7))+u*q.y)');
// the winter trees' shader, given leaves that let the sun through, and pale bark where the picture is brightest
const LEAF_F = TREE_F.replace('uniform vec3 uTint;', 'uniform vec3 uTint;uniform float uLeaf,uWhite;\n#ifndef HA\n#define HA 5.\n#endif\n').replace('smoothstep(.8,4.5,vH)', 'smoothstep(.10*HA,.7*HA,vH)').replace('smoothstep(0.,5.,vH)', 'smoothstep(0.,HA,vH)').replace('vec3 col=uTint*vDim*(', 'vec3 tn=mix(uTint,vec3(.27,.25,.225),uWhite*smoothstep(.42,.74,max(L.r,max(L.g,L.b))));float bk=pow(sat(dot(normalize(vP-uCam),uSun)),6.)*uLeaf*sq(1.-c.a*.55)*(.25+.75*in_);vec3 col=2.3*tn*vDim*(uSunCol*bk*vec3(1.1,.95,.45)*.34*smoothstep(0.,HA,vH)+');

function dust(set, warm, tone, amount) { // whirling dust that shows where the ground is throwing warm air up
  const u = { uCol: { value: new T.Vector4(...tone, amount) }, uW: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 0, 0, 0)) } };
  const g = inst(warm, {}); const m = mat({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    vertexShader: `uniform vec4 uW[4];uniform float uMirror;out vec3 vP;out vec2 vQ;flat out vec4 vW;void main(){vec4 w=uW[gl_InstanceID];vW=w;vec3 c=vec3(w.x,0.,w.y);vec2 t=normalize(uCam.xz-c.xz+1e-3);float y=position.y*.5+.5,H=135.,r=w.z*(.10+1.1*pow(y,1.4))*1.25;vQ=vec2(position.x,y);c.xz+=vec2(cos(uTime*.23+y*2.),sin(uTime*.19+y*2.6))*y*9.;vP=c+vec3(-t.y*position.x*r,y*H,t.x*position.x*r);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);if(w.w<.01)gl_Position=vec4(2,2,2,1);}`,
    fragmentShader: `in vec3 vP;in vec2 vQ;flat in vec4 vW;uniform vec4 uCol;void main(){float y=vQ.y,x=vQ.x,e=1.-x*x;if(e<=0.)discard;float a=asin(clamp(x,-1.,1.)),r=vW.z*(.10+1.1*pow(y,1.4)),h=y*135.,sp=uTime*.9+y*4.,lift=uTime*4.5;
     float d=0.;for(int k=0;k<2;k++){float s=(k==0?a:3.14159-a)+sp;s=mod(s,6.28318);vec2 q=vec2(sin(s),cos(s))*r;float n=vn(vec2(q.x*.11+3.*float(k),(h-lift)*.075+q.y*.11))*.5+vn(vec2(q.x*.31+9.,(h-lift)*.20+q.y*.31))*.32+vn(vec2(q.x*.83+5.,(h-lift)*.55+q.y*.83))*.18;d+=smoothstep(.36,.80,n);}
     d*=pow(e,1.6)*exp(-y*3.0)*smoothstep(1.,.35,y)*smoothstep(0.,.02,y);d+=.8*exp(-y*24.)*e*e*(.4+.6*vn(vec2(x*9.+uTime*.6,y*70.-uTime*.8)));d*=uCol.a*smoothstep(8.,40.,length(vP-uCam))*min(vW.w/5.,1.2)*smoothstep(-.05,.02,uSun.y);
     vec3 v=normalize(vP-uCam);float fw=pow(sat(dot(v,uSun)*.5+.5),5.);vec3 c=uCol.rgb*(uAmb*1.1+uSunCol*(.05+.42*fw)*smoothstep(-.03,.03,uSun.y));d=1.-exp(-d);O=vec4(inAir(c,vP)*d,d);}` });
  const o = still(new T.Mesh(g, m)); o.renderOrder = 6; set.g.add(o); set.warm = u.uW.value; return o;
}
const ground = (set, h16, fs, u = {}) => { const { g } = landGeo(h16), m = still(new T.Mesh(g, mat({ uniforms: u, vertexShader: GV, fragmentShader: fs, side: T.DoubleSide }))); m.renderOrder = -5; set.g.add(m); return m; };

async function flats(w) {
  const set = { g: new T.Group(), fine: [], dry: [], air: { mist: .45, haze: 1 / 13000, dust: [1, 1, 1, 0], cloud: 1, flip: 1, kind: 0, bounce: [.30, .29, .27] } }; ground(set, new Uint16Array(await buf('far-flats.bin', 'tables-away.js')), FLATS);
  // what is left of a jetty from 1942, walking out into the mud
  const r = rng(12), P = [], n0 = 7, pos = [], idx = []; for (let k = 0; k < 2; k++) for (let i = 0; i <= n0; i++) { const a = i / n0 * 2 * PI; pos.push(cos(a), k, sin(a)); } for (let i = 0; i < n0; i++) idx.push(i, i + n0 + 1, i + 1, i + 1, i + n0 + 1, i + n0 + 2); pos.push(0, 1, 0); for (let i = 0; i < n0; i++) idx.push(pos.length / 3 - 1, n0 + 2 + i, n0 + 1 + i);
  for (let i = 0; i < 96; i++) for (const s of [-1, 1]) { if (r() < .16 + .3 * (sin(i * .21) > .72)) continue; const x = -170 + i * 3.6, ax = [-.62, .785]; P.push([75 + ax[0] * x - ax[1] * s * 1.7 + (r() - .5) * .4, 60 + ax[1] * x + ax[0] * s * 1.7 + (r() - .5) * .4, 1.1 + 1.9 * r() ** 1.6 + (r() < .1 ? 1.2 : 0), .11 + .06 * r(), (r() - .5) * .28, (r() - .5) * .28]); }
  const A = new Float32Array(P.length * 4), B = new Float32Array(P.length * 2); P.forEach((p, i) => { A.set(p.slice(0, 4), i * 4); B.set(p.slice(4), i * 2); });
  const o = still(new T.Mesh(inst(P.length, { aA: A, aB: B }, [pos, idx]), mat({ side: T.DoubleSide, vertexShader: `in vec4 aA;in vec2 aB;out vec3 vP;out vec3 vN;flat out float vS;void main(){float y=position.y;vP=vec3(aA.x,-.35+y*(aA.z+.35),aA.y);vP.xz+=position.xz*aA.w*(1.-.18*y)+aB*y*aA.z;vN=length(position.xz)<.01?vec3(0,1,0):normalize(vec3(position.x,0.,position.z));vS=aB.x*31.;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragmentShader: `in vec3 vP;in vec3 vN;flat in float vS;uniform float uMirror;void main(){if(uMirror>.5&&vP.y<0.)discard;float g=vn(vec2(atan(vN.x,vN.z)*5.+vS,vP.y*2.)),wd=smoothstep(.9,.35,vP.y+.3*g);vec3 al=mix(vec3(.105,.085,.066)*(.55+.9*g),vec3(.022,.028,.012),wd);vec3 c=al/PI*(ambient(vN)+uSunCol*max(dot(vN,uSun),0.)*1.2);O=vec4(inAir(c,vP),1.);}` }))); set.g.add(o); return set;
}
// scatter by weight, thinning towards the edge
function scatter(r, n, f, R0 = 30, R1 = 1400) { const L = []; let k = 0; while (L.length < n && k++ < n * 60) { const a = r() * 2 * PI, d = R0 + (R1 - R0) * r() ** .75, x = d * cos(a), z = d * sin(a), t = f(x, z, r); if (t) L.push([x, z, t, r()]); } return L; }
const POOLS = { desert: [14, 26, 34, 1.75], savanna: [-46, 30, 24, 1.5] };
const poolD = (P, x, z) => { let a = x - P[0], b = z - P[1]; [a, b] = [a * .83 + b * .56, b * .83 - a * .56]; return hypot(a, b * P[3]) - P[2]; }, along = (P, x, z) => Math.abs(-.56 * (x - P[0]) + .83 * (z - P[1]));
const bumps = (x, z, s, q) => .5 + .5 * sin(x * s + 3 * sin(z * s * .7 + q)) * sin(z * s * 1.3 + 2 * sin(x * s * .6 + q * 2));

async function desert(w) {
  const P = POOLS.desert, set = { g: new T.Group(), fine: [], dry: [], air: { mist: 0, haze: 1 / 34000, dust: [1.10, .94, .80, .35], cloud: .42, flip: 0, kind: 1, bounce: [.24, .11, .06] } }, away = 'tables-away.js', [h, gum, scrub, bush] = await Promise.all([buf('far-desert.bin', away), tex('tree6.webp', { aniso: 4 }), tex('tree8.webp', { aniso: 4 }), tex('tree9.webp', { aniso: 4 })]);
  const u = { uPool: { value: new T.Vector4(...P) }, uSoil: V3([.300, .108, .050]), uSoil2: V3([.385, .160, .078]), uGrass: V3([.215, .180, .085]), uGrass2: V3([.300, .245, .130]), uRock: V3([.265, .105, .060]), uRock2: V3([.360, .175, .110]), uCover: { value: .62 }, uSav: { value: 0 } }; ground(set, new Uint16Array(h), DRY, u); const r = rng(5);
  const gums = scatter(r, 70, (x, z, q) => { const d = poolD(P, x, z), l = along(P, x, z); return d > 3 && d < 26 && q() < .8 ? 9 + 8 * q() : d > 26 && l < 34 && l > 12 && q() < .25 ? 8 + 8 * q() : 0; }, 20, 900); plant(set, gum, .54, [.120, .122, .062], gums, { white: 1 });
  plant(set, scrub, .54, [.158, .140, .072], scatter(r, w.gfx.low ? 700 : 1900, (x, z, q) => poolD(P, x, z) > 34 && bumps(x, z, .011, 1) * q() > .36 ? 2.6 + 3.2 * q() : 0, 60), { wide: .75, HA: 1.8, leaf: .45 }); plant(set, bush, .791, [.180, .160, .086], scatter(r, w.gfx.low ? 700 : 2000, (x, z, q) => poolD(P, x, z) > 10 && bumps(x, z, .017, 4) * q() > .3 ? .9 + 1.2 * q() : 0, 24, 900), { sink: .12, wide: .45, HA: .7, leaf: .5 });
  const N = w.gfx.low ? 90 : 170, g = inst(N * N, {}), t = still(new T.Mesh(g, mat({ defines: { N, S: '1.45', HA: '.45' }, uniforms: { ...u, uMap: { value: bush }, uHalf: { value: .791 }, uTint: V3([.260, .215, .110]), uLeaf: { value: .5 }, uWhite: { value: 0 } }, alphaToCoverage: true, side: T.DoubleSide, vertexShader: TUFT_V, fragmentShader: LEAF_F }))); t.renderOrder = 0; set.g.add(t); set.fine.push(t); dust(set, 3, [.50, .290, .185], .62); return set;
}
async function savanna(w) {
  const P = POOLS.savanna, set = { g: new T.Group(), fine: [], dry: [], air: { mist: .10, haze: 1 / 15000, dust: [1.16, .93, .66, .80], cloud: 1, flip: 1, kind: 2, bounce: [.21, .14, .07] } }, away = 'tables-away.js', [h, kili, thorn, scrub, bush] = await Promise.all([buf('far-savanna.bin', away), buf('kili.bin', away), tex('tree7.webp', { aniso: 4 }), tex('tree8.webp', { aniso: 4 }), tex('tree9.webp', { aniso: 4 })]);
  const u = { uPool: { value: new T.Vector4(...P) }, uSoil: V3([.300, .165, .092]), uSoil2: V3([.370, .235, .135]), uGrass: V3([.345, .255, .108]), uGrass2: V3([.480, .375, .185]), uRock: V3([.150, .105, .070]), uRock2: V3([.205, .150, .100]), uCover: { value: .92 }, uSav: { value: 1 } }; ground(set, new Uint16Array(h), DRY, u); const r = rng(9);
  plant(set, thorn, .641, [.098, .098, .042], scatter(r, w.gfx.low ? 160 : 330, (x, z, q) => poolD(P, x, z) > 14 && bumps(x, z, .008, 2) * q() > .30 ? 6.5 + 5 * q() : 0, 62)); plant(set, scrub, .54, [.150, .138, .064], scatter(r, w.gfx.low ? 600 : 1500, (x, z, q) => poolD(P, x, z) > 12 && bumps(x, z, .010, 5) * q() > .38 ? 2.2 + 2.6 * q() : 0, 45), { wide: .8, HA: 1.8, leaf: .45 }); plant(set, bush, .791, [.172, .152, .070], scatter(r, w.gfx.low ? 400 : 900, (x, z, q) => poolD(P, x, z) > 6 && bumps(x, z, .019, 3) * q() > .32 ? .9 + 1.3 * q() : 0, 22, 900), { sink: .12, wide: .45, HA: .7, leaf: .5 });
  const N = w.gfx.low ? 190 : 300, t = still(new T.Mesh(inst(N * N, {}), mat({ defines: { N, S: '.70' }, uniforms: u, alphaToCoverage: true, side: T.DoubleSide, vertexShader: GRASS_V, fragmentShader: REED_F.replace(/uniform sampler2D uTuft;/, 'uniform sampler2D uTuft;') }))); t.renderOrder = 0; set.g.add(t); set.fine.push(t); dust(set, 2, [.48, .33, .20], .42);
  // Kilimanjaro, 95 km off, traced from the real skyline
  const k = new Float32Array(kili), n = k.length, pos = [], idx = []; for (let i = 0; i < n; i++) { const a = (254.94 - 20 + 40 * i / (n - 1)) * PI / 180, R = 24000; for (const e of [-.3, k[i]]) pos.push(R * sin(a), R * Math.tan(e * PI / 180), -R * cos(a)); if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); const o = still(new T.Mesh(g, mat({ side: T.DoubleSide, transparent: true, depthWrite: false, vertexShader: `out vec3 vP;void main(){vP=position+vec3(uCam.x,0.,uCam.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, fragmentShader: `in vec3 vP;void main(){vec3 d=normalize(vP-uCam);float e=asin(d.y),q=vn(vec2(atan(d.x,-d.z)*900.,e*700.)),ice=smoothstep(.0385,.0410,e+q*.0022);vec3 c=mix(air(normalize(vec3(d.x,.02,d.z)))*.62+uAmb*.05,sky(d)*1.05+uAmb*.25,ice*.6);float a=.62*smoothstep(-.002,.016,e);O=vec4(mix(sky(d),c,a),1.);}` }))); o.renderOrder = -9; set.g.add(o); return set;
}
export const build = (w, p) => ({ flats, desert, savanna })[p](w);
