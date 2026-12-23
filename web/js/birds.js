// Ten thousand birds on screen. The wing is posed in the vertex shader from four joints, so every bird
// beats its own wings; the near ones use the full feathered model, the far ones a few triangles.
import * as T from '../vendor/three.module.js';
import { mat, U, buf } from './world.js';
const V = /* glsl */`
in vec3 aN;in vec2 aUV;in vec4 aW;in vec3 aK;in vec4 iP,iF,iU,iM;uniform float uScale,uPx,uMinPx,uHawk,uArt,uSize;
out vec3 vP,vN,vL;out vec2 vUV;out vec3 vK;flat out vec4 vI;flat out vec3 vU;out float vA;
mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}mat3 rotZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}
const vec3 S=vec3(.0155,.0105,.030),E=vec3(.044,.012,.013),W=vec3(.077,.0125,.036);
void main(){float ph=iP.w,am=iF.w,fo=iU.w;vec3 p=position,n=aN;float sd=aW.w;
 if(uHawk>.5){float kd=aK.x,a=abs(p.x); // reshape the model into a peregrine: hooked bill, barrel chest, long pointed hands
  if(kd<.5){float c=smoothstep(-.03,.035,p.z)*smoothstep(.080,.055,p.z);p.xy*=1.+.24*c+.55*smoothstep(.064,.0775,p.z);p.z=p.z>.062?.062+(p.z-.062)*.86:p.z;}
  else if(kd<1.5){float u=sat((p.z-.0745)/.0245);if(p.z>.0732&&abs(p.x)<.0048&&length(p.xy-vec2(0,.0028))<.0062){p.x*=1.7;p.y=(p.y-.003)*1.75+.003-.0055*u*u;p.z=.0735+(p.z-.073)*.34;}p.z-=.0023;}
  else if(kd<1.9||kd<5.5){float t=smoothstep(.085,.195,a);p.x*=1.+.20*t;p.z=mix(p.z,.026,.42*t);}
  else if(kd<6.5)p.z=-.04+(p.z+.04)*1.32;}
 else if(uArt>.5){float kd=aK.x,a=abs(p.x),t=smoothstep(.03,.19,a),hd=smoothstep(.040,.062,p.z); // the starling's skeleton, restyled for the others
  if(uArt<1.5){ // dunlin: long bill with a droop at the tip, short tail, narrow pointed wings
   if(kd<.5)p.y*=1.+.10*smoothstep(-.04,.0,p.z)*smoothstep(.06,.03,p.z);
   else if(kd<1.5){float u=sat((p.z-.0745)/.0275);p.z+=.014*u;p.y-=.0070*u*u;p.x*=mix(1.,.75,u);}
   else if(kd<5.5){p.x*=1.+.08*t;p.z=mix(p.z,.030,.24*t);}else if(kd<6.5){p.z=-.04+(p.z+.04)*.66;}}
  else if(uArt<2.5){ // budgerigar: round head, tucked hooked bill, long tapering tail
   if(kd<.5){p.xy*=1.+.17*hd;p.z-=.006*hd;p.xy*=1.-.10*smoothstep(.0,-.05,p.z);}
   else if(kd<1.5){float u=sat((p.z-.0740)/.0280),r1=.0004+.0037*pow(1.-u,1.25),r2=.0003+.0040*pow(1.-u,.60),k1=r2/r1,d1=(p.y-mix(.0027,-.0003,u))*k1,h1=2.25*u;p=vec3(p.x*k1*.86,.0042-.0043*(1.-cos(h1))+d1*cos(h1),.0706+.0043*sin(h1)+d1*sin(h1));}
   else if(kd<5.5){p.x*=1.-.07*t;p.z=mix(p.z,.026,.16*t);}else if(kd<6.5){float u=sat((-.04-p.z)/.062);p.x*=mix(1.,.24,u);p.z=-.04-u*.062*(1.35+1.45*(1.-sat(a/.0175)));}
   else{float q=sign(p.x);p=vec3(q*.01055,.0078,.0616)+(p-vec3(q*.00835,.0067,.0686))*1.16;}}
  else{ // quelea: a stout cone of a bill, plump body, short tail, blunt wings
   if(kd<.5)p.xy*=1.10+.05*hd;else if(kd<1.5){float u=sat((p.z-.0745)/.0275);if(p.z>.0730){float b=mix(2.15,.9,u);p.x*=b*1.1;p.y=(p.y-.003)*b+.002;p.z=.0735+(p.z-.0735)*.62;}}
   else if(kd<5.5){p.x*=1.-.12*t;p.z=mix(p.z,.012,-.10*t);}else if(kd<6.5)p.z=-.04+(p.z+.04)*.80;else{float q=sign(p.x);p=vec3(q*.01035,.0076,.0680)+(p-vec3(q*.00835,.0067,.0686))*1.12;}}}
 float dn=sin(ph),up=cos(ph); // dn: wing height, up>0 while rising
 float rise=sat(up)*am;
 if(sd!=0.){p.x*=sd;n.x*=sd;
  float el=radians(4.)+radians(46.)*am*dn+radians(3.)*(1.-am),hand=radians(34.)*am*sin(ph-1.05),tw=radians(-13.)*am*up;
  float f=clamp(fo+.62*rise*sat(1.1-dn*.4),0.,1.);
  float yS=radians(24.)*f,yE=radians(-58.)*f,yW=radians(64.)*f; // elbow and wrist close as the wing folds
  mat3 Rs=rotZ(el)*rotX(-tw*.55)*rotY(yS),Re=Rs*rotZ(hand*.30)*rotX(-tw*.5)*rotY(yE),Rh=Re*rotZ(hand*.75)*rotX(-tw*.8)*rotY(yW);
  vec3 e=S+Rs*(E-S),w=e+Re*(W-E);
  vec3 p1=S+Rs*(p-S),p2=e+Re*(p-E),p3=w+Rh*(p-W);float w0=max(0.,1.-aW.x-aW.y-aW.z);
  if(aK.x<4.5&&aK.x>1.5){ // flight feathers fan out and slide shut as one rigid blade each
   float a=(yS+yE*(1.-aW.x)+yW*aW.z);mat3 fold=rotY(-a*.55*step(aK.x,3.5));}
  p=p*w0+p1*aW.x+p2*aW.y+p3*aW.z;n=normalize(n*w0+Rs*n*aW.x+Re*n*aW.y+Rh*n*aW.z);p.x*=sd;n.x*=sd;}
 if(aK.x>5.5&&aK.x<6.5){float sp=.42+iM.w;float a=aK.y*sp*.42;vec3 b=vec3(0,.003,-.040);p=b+rotY(a)*rotX(.10*sp)*(p-b);}
 p.y-=.0045*am*dn*(1.-abs(sd)*.0);
 vec3 F=normalize(iF.xyz),Up=normalize(iU.xyz-F*dot(iU.xyz,F)),R=cross(Up,F);R=normalize(R);vU=Up;
 vec3 c=iP.xyz;float d=length(c-uCam);float far=smoothstep(30.,130.,d);if(sd==0.)p.xy*=1.+1.3*far;float big=1.+1.25*far,px=.40*uSize*big*uPx/max(d,.1),k=1.;
 if(px<uMinPx){k=uMinPx/px;}vA=pow(1./k,.30);
 vec3 q=(R*p.x+Up*p.y+F*p.z)*uScale*k*big;vP=c+q;vN=R*n.x+Up*n.y+F*n.z;vUV=aUV;vK=aK;vI=iM;vL=p;if(sd==0.)vL.y+=.0045*am*dn;
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const F = /* glsl */`
in vec3 vP,vN,vL;in vec2 vUV;in vec3 vK;flat in vec4 vI;flat in vec3 vU;in float vA;uniform float uLod,uHawk,uMirror,uGlow,uArt;uniform vec4 uYou;uniform vec2 uWave;uniform vec3 uUp,uLo,uHd;
vec3 iri(float c,float h){return .5+.5*cos(6.2831*(c*vec3(1.,1.05,1.2)*1.15+vec3(.02,.36,.62)+h));}
void main(){vec3 v=normalize(vP-uCam),n=vN/max(length(vN),1e-4);if(dot(n,v)>0.)n=-n;float kind=vK.x,t=length(vP-uCam);
 vec3 alb=vec3(.022,.020,.022);float gloss=.5,thin=0.,sheen=.0,hue=0.;float seed=vI.y;float px=fwidth(vUV.y);bool below=dot(n,vU)<0.;
 if(uLod<1.5){
  if(kind<.5){ // body: overlapping feathers, pale winter spangles, oil-slick gloss
   vec2 g=vec2(vUV.x*30.,vUV.y*27.);g+=(vec2(vn(vUV*vec2(26.,22.)+seed*40.),vn(vUV*vec2(24.,20.)+seed*70.+9.))-.5)*.9;g.x+=.5*mod(floor(g.y),2.);vec2 id=floor(g),f=fract(g);float r=hash(id+seed*91.);float back=smoothstep(.12,.30,abs(vUV.x-.5));/* .5 = belly */
   vec2 e=vec2((f.x-.5)*1.15,f.y-.80);float w=fwidth(g.x)+.02;float big=mix(.15,.24,smoothstep(.12,.7,vUV.y))*(.62+.70*r);float sp=smoothstep(big+w,big-w*.6,length(e*vec2(1.,.9))+.10*r);sp*=smoothstep(.9,.35,w);
   float edge=smoothstep(.10,.0,abs(length(vec2(f.x-.5,f.y*.85))-.62));alb=mix(alb,vec3(.40,.33,.235)*(.7+.5*r),sp*mix(.92,.55,back)*smoothstep(.045,.10,vUV.y));alb*=1.-.35*edge;hue=(r-.5)*.5;
   if(w>.6)alb=mix(alb,vec3(.075,.064,.052),sat((w-.6)*1.5));sheen=1.-sp;{vec3 q=n+(f.y-.5)*.22*cross(n,vec3(.2,1,.1))*smoothstep(.8,.2,w);n=q/max(length(q),1e-4);}gloss=.42;
   alb=mix(alb,vec3(.040,.035,.032),smoothstep(.10,.03,vUV.y));}
  else if(kind<1.5){alb=mix(vec3(.050,.040,.032),vec3(.018,.016,.016),vUV.y<.5?1.:.4);gloss=.45;}
  else if(kind<4.5||(kind>5.5&&kind<6.5)){ // flight feathers: dark vane, warm fringe, pale shaft
   float c=vUV.x,q=abs(c-(kind<2.5?.30:.40));float sh=smoothstep(.022+fwidth(c),.0,q)*(1.-vUV.y*.8);float fr=smoothstep(.10,.0,min(c,1.-c))+smoothstep(.93,1.,vUV.y)*.8;float bp=vUV.y*150.+q*46.,barb=mix(.5+.5*sin(bp),.5,smoothstep(.5,1.6,fwidth(bp)));
   alb=mix(vec3(.030,.026,.024),vec3(.052,.043,.036),barb*.6);alb=mix(alb,vec3(.20,.150,.100),fr*.5);alb+=sh*vec3(.05,.04,.03);if(below)alb=mix(vec3(.118,.106,.095)*(.82+.30*barb),vec3(.175,.155,.13),fr*.4+sh*.3);thin=(kind<4.?.80:.35)*(.22+.78*smoothstep(.05,.85,vUV.y))*(.62+.38*smoothstep(.62,.12,c))*(.86+.28*barb);thin*=1.-sh*.75;sheen=.25;gloss=.42;}
  else if(kind<5.5){vec2 g=vec2(vUV.y*26.,(abs(vUV.x*2.-1.))*8.);g+=(vec2(vn(g*.8+seed*30.),vn(g*.7+seed*50.))-.5)*.8;g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g);float w=fwidth(g.x)+.02;float tip=smoothstep(.24+w,.12,length(vec2(f.x-.5,(f.y-.86)*1.3)))*smoothstep(.9,.35,w);alb=mix(vec3(.028,.027,.026),vec3(.20,.150,.10),tip*.6);if(w>.6)alb=mix(alb,vec3(.055,.045,.036),sat((w-.6)*1.5));sheen=.7*(1.-tip);hue=(hash(floor(g)+seed*31.)-.5)*.5;if(below){alb=mix(vec3(.150,.128,.105),vec3(.225,.190,.150),tip);if(w>.6)alb=vec3(.150,.128,.105);sheen=0.;gloss=.7;}}
  else{alb=vec3(.004);gloss=.03;}
 }else{alb=below?uLo:uUp;thin=abs(vL.x)>.03?.5:0.;}
 vec3 tc=vec3(1);float soft=1.;
 if(uHawk<.5&&uArt>.5&&uLod<1.5){float bk=smoothstep(.17,.33,abs(vUV.x-.5)),c=vUV.x,vy=vUV.y,sk=mix(.5+.5*sin(vy*150.+abs(c-.4)*40.),.5,smoothstep(.5,1.6,fwidth(vy*150.)));sheen=0.;gloss=.8;
  float g=vn(vec2(vUV.x*46.,vUV.y*30.)+seed*50.),st=smoothstep(.45,.75,vn(vec2(vUV.x*90.+seed*30.,vUV.y*16.))),hd=smoothstep(.044,.058,vL.z),fw=smoothstep(.5,1.4,fwidth(vUV.x*90.));st=mix(st,.35,fw);bool fl=kind>1.5&&kind<4.5;
  vec2 sq0=vec2(vUV.y*15.,abs(vUV.x*2.-1.)*7.);sq0.x+=.5*mod(floor(sq0.y),2.);vec2 sf=fract(sq0);float sw=fwidth(sq0.x)+.03,scal=mix(smoothstep(.30-sw,.60+sw,length((sf-vec2(.5,.55))*vec2(1.,.85))),.4,smoothstep(.4,1.1,sw));
  float ed=smoothstep(.13,.02,min(c,1.-c))+smoothstep(.90,1.,vy);
  if(uArt<1.5){ // dunlin in winter: grey-brown above, white below, a white bar along the wing
   if(kind<.5){alb=mix(vec3(.62,.60,.565),vec3(.150,.128,.106)*(1.-.24*st),bk);float br=smoothstep(.020,.045,vL.z)*(1.-bk);alb=mix(alb,vec3(.36,.33,.29)*(1.-.4*st),br*.75);}
   else if(kind<1.5)alb=vec3(.012);
   else if(fl){alb=below?vec3(.50,.485,.455)*(.9+.2*sk):mix(vec3(.066,.056,.048)*(.8+.4*sk),vec3(.30,.27,.23),ed*.45);if(!below)alb=mix(alb,vec3(.66,.64,.60),(kind>2.5&&kind<3.5?1.:.55)*smoothstep(.34,.20,vy)*smoothstep(.02,.08,vy+.05));thin*=1.15;}
   else if(kind<5.5){alb=below?vec3(.60,.585,.55):mix(vec3(.105,.088,.072),vec3(.290,.255,.212),scal*.75);if(!below)alb=mix(alb,vec3(.66,.64,.60),smoothstep(.80,.95,vy));}
   else if(kind<6.5)alb=mix(vec3(.50,.48,.45),vec3(.050,.043,.038),smoothstep(.012,.004,abs(vL.x)));
   else alb=vec3(.004);}
  else if(uArt<2.5){ // wild budgerigar: green below, yellow face, black scallops on yellow down the back and wing
   vec3 gr=vec3(.115,.375,.030),ye=vec3(.66,.50,.030),ink=vec3(.020,.022,.016);tc=vec3(.75,1.15,.35);
   if(kind<.5){float q=vL.z*1500.+3.*g,b=mix(smoothstep(-.1,.5,sin(q)),.5,smoothstep(.9,2.6,fwidth(q)));vec3 nape=mix(ye,ink,b*.85),face=ye*(1.05-.1*g);alb=mix(gr*(.85+.3*g),mix(mix(gr,ye,.35),ink,b*.55*smoothstep(-.02,.01,vL.z)),bk*smoothstep(-.03,-.01,vL.z));float cap=smoothstep(.0715,.064,vL.z)*bk;alb=mix(alb,mix(face,nape,cap),hd);
    float cheek=smoothstep(.0045,.0025,length(vec2(vL.z-.0605,vL.y+.0055)))*step(.006,abs(vL.x));alb=mix(alb,vec3(.10,.09,.42),cheek*hd);}
   else if(kind<1.5){alb=mix(vec3(.20,.21,.115),vec3(.31,.30,.17),vUV.y);alb=mix(alb,vec3(.10,.15,.44),smoothstep(.80,.86,vUV.y)*smoothstep(.0035,.0050,vL.y));gloss=.55;}
   else if(fl){alb=below?mix(vec3(.17,.20,.13),vec3(.52,.50,.16),smoothstep(.42,.30,vy)*smoothstep(.10,.2,vy)):mix(vec3(.042,.075,.040)*(.8+.4*sk),ye*.8,ed*.42);alb=mix(alb,ye,(below?.0:.75)*smoothstep(.34,.24,vy)*smoothstep(.08,.16,vy)*(kind>2.5?1.:.5));}
   else if(kind<5.5){vec2 q=vec2(vUV.y*17.,abs(vUV.x*2.-1.)*7.);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q);float w=fwidth(q.x)+.02,sc=smoothstep(.30-w,.40+w,length((f-vec2(.5,.62))*vec2(1.,1.2)));sc=mix(sc,.42,smoothstep(.4,1.1,w));alb=below?gr*1.15:mix(ink*1.4,ye*.92,sc);}
   else if(kind<6.5)alb=mix(vec3(.025,.13,.19),vec3(.34,.40,.05),smoothstep(.004,.010,abs(vL.x))*.8);
   else{alb=mix(vec3(.006),vec3(.30,.27,.19),smoothstep(.00150,.00172,length(vL.yz-vec2(.0078,.0616))));gloss=.05;}thin*=1.1;}
  else{ // red-billed quelea: streaked brown, black mask, sealing-wax bill
   vec3 br=vec3(.250,.178,.105);tc=vec3(1.1,.9,.62);
   if(kind<.5){alb=mix(vec3(.50,.415,.305),br*(1.-.50*st),bk);float mask=smoothstep(.0575,.0635,vL.z)*smoothstep(.0135,.0085,vL.y+.35*(.074-vL.z));alb=mix(alb,mix(vec3(.46,.27,.17),br,.35),hd);if(seed>.42)alb=mix(alb,vec3(.013,.011,.011),mask);}
   else if(kind<1.5){alb=vL.z>.0718?vec3(.52,.028,.018):vec3(.35,.06,.03);gloss=.25;}
   else if(fl)alb=below?vec3(.26,.215,.16)*(.85+.3*sk):mix(vec3(.060,.045,.033)*(.8+.4*sk),vec3(.44,.33,.12),ed*.55);
   else if(kind<5.5){alb=below?vec3(.42,.35,.26):mix(vec3(.085,.062,.044),vec3(.310,.232,.140),scal*.85);}
   else if(kind<6.5)alb=mix(vec3(.070,.052,.037),vec3(.30,.23,.13),ed*.4);else{alb=mix(vec3(.005),vec3(.40,.07,.035),smoothstep(.00115,.0014,length(vL.yz-vec2(.0076,.0680))));gloss=.05;}}
  // up close: rows of soft tips and fine barbs, and plumage that drinks the light instead of shining
  if(kind<.5||(kind>4.5&&kind<5.5)){bool bd=kind<.5;vec2 b=bd?vec2(vUV.x*30.,vUV.y*27.):vec2(vUV.y*17.,abs(vUV.x*2.-1.)*7.);if(bd)b+=(vec2(vn(vUV*vec2(26.,22.)+seed*40.),vn(vUV*vec2(24.,20.)+seed*70.+9.))-.5)*.9;b.x+=.5*mod(floor(b.y),2.);vec2 q=fract(b)-vec2(.5,.0),fz=bd?vec2(vUV.x*640.,vUV.y*46.):vec2(vUV.y*300.,vUV.x*24.);
   float w=max(fwidth(b.x),fwidth(b.y)),near=smoothstep(.55,.12,w),ba=vn(fz+q.x*vec2(0.,9.)),fb=smoothstep(1.4,.35,max(fwidth(fz.x),fwidth(fz.y)));
   alb*=mix(1.,(1.05-(bd?.27:.20)*smoothstep(.42,1.02,length(vec2(q.x*1.5,q.y))))*mix(.95,.72+.46*ba,fb),near);vec3 j=n+near*fb*(ba-.5)*(bd?.50:.30)*normalize(cross(n,vec3(.2,1,.1)));n=normalize(j);soft=.28;}}
 if(uHawk>.5&&uArt>.5){ // the other falcons, told apart by back, breast, crown and barring
  float q1=vL.z*(uArt<1.5?1250.:1700.)+6.*vn(vL.xz*190.),b1=mix(sin(q1),0.,smoothstep(.9,2.6,fwidth(q1))),q2=vUV.y*66.+2.6*abs(vUV.x-.4)*3.,b2=mix(sin(q2),0.,smoothstep(.9,2.6,fwidth(q2)));bool under=dot(vN,vec3(0,1,0))<0.;float bar=uArt<1.5?1.:uArt<2.5?.12:.38,sp=smoothstep(.55,.75,vn(vL.xz*vec2(620.,250.)));
  if(kind<.5){float belly=smoothstep(.001,-.006,vL.y+.0016*sin(vL.z*210.)),head=smoothstep(.052,.062,vL.z);alb=mix(uUp*(1.+.10*b1),uLo*(1.-bar*.72*sp),belly);alb=mix(alb,mix(uHd,uLo*1.05,smoothstep(-.001,-.007,vL.y)*(uArt>1.5&&uArt<2.5?.3:.9)),head);if(uArt>2.5)alb=mix(alb,vec3(.03,.025,.022),head*smoothstep(.0025,.0008,abs(vL.y+.004-.6*(.066-vL.z)))*.8);}
  else if(kind<1.5)alb=vL.z>.0745?vec3(.080,.085,.10):vL.z>.0715?vec3(.42,.31,.09):vec3(.010);
  else if(kind<6.5)alb=under?mix(uLo*.62,uUp*1.1,(.5+.5*b2)*(.35+.5*bar)):uUp*(1.+.25*b2*bar);
  sheen=0.;thin*=.45;gloss=.9;}
 else if(uHawk>.5){ // peregrine: slate back, cream front with fine dark bars, black hood and moustache
  float q1=vL.z*1900.+5.*vn(vL.xz*190.)+1.6*sin(vL.y*210.),b1=mix(sin(q1),0.,smoothstep(.9,2.6,fwidth(q1))),q2=vUV.y*74.+2.6*abs(vUV.x-.4)*3.,b2=mix(sin(q2),0.,smoothstep(.9,2.6,fwidth(q2)));bool under=dot(vN,vec3(0,1,0))<0.;
  if(kind<.5){float belly=smoothstep(.001,-.006,vL.y+.0016*sin(vL.z*210.)),head=smoothstep(.050,.060,vL.z),throat=smoothstep(-.001,-.007,vL.y);alb=mix(vec3(.074,.080,.090)*(1.+.07*b1),vec3(.44,.385,.31)*(.80-.42*smoothstep(-.1,.8,b1)*(.35+.65*vn(vL.xz*260.+7.))*smoothstep(.050,.028,vL.z)),belly);alb=mix(alb,mix(vec3(.022,.024,.030),vec3(.46,.41,.34),throat*.9),head);gloss=.92;}
  else if(kind<1.5)alb=vL.z>.0745?vec3(.075,.080,.095):vL.z>.0715?vec3(.42,.31,.09):vec3(.010);
  else if(kind<6.5)alb=under?mix(vec3(.25,.225,.19),vec3(.085,.080,.078),.5+.5*b2):vec3(.072,.079,.090)*(1.+.22*b2);
  sheen=0.;thin*=.45;}
 float sh=exp(-vI.x*1.25),inner=exp(-vI.x*.55);
 vec3 L=ambient(n)*mix(.7,1.15,inner);float nl=dot(n,uSun);vec3 c=alb/PI*(L+uSunCol*sh*sat(nl*.85+.15)*2.1);
 c+=tc*vec3(.150,.122,.098)*thin/PI*uSunCol*sh*pow(sat(-nl*.8+.25*sat(dot(v,uSun))),1.2)*1.35+tc*vec3(.10,.08,.065)*thin/PI*ambient(-n)*.5; // light through the feathers
 vec3 r=reflect(v,n);float co=sat(-dot(n,v)),fr=.035+.030*sat(dot(n,vec3(0,1,0)))+(kind<1.5||uHawk>.5?.40:.16)*pow(1.-co,5.);vec3 env=air(normalize(vec3(r.x,abs(r.y)*.8+.12,r.z)))*mix(.10,1.,smoothstep(-.30,.22,r.y));
 vec3 h=uSun-v;h/=max(length(h),1e-4);float sp=pow(sat(dot(n,h)),mix(180.,18.,gloss))*mix(6.,.8,gloss);vec3 tint=mix(vec3(1),iri(co*.7+.10*sin(vUV.y*9.),.30+seed*.05+hue*.55),sheen*.42*smoothstep(.02,.45,co));
 c+=soft*tint*(env*(fr*1.15+.060*sheen)*inner+uSunCol*sh*sp*(fr+.05)*1.2);
 if(uLod>1.5)c=mix(c,alb/PI*ambient(vec3(0,.5,0))*1.2,.4);
 c+=uSunCol*sh*vec3(.075,.060,.045)*pow(1.-co,2.6)*sat(.35+.65*dot(v,uSun))*sat(nl+.55)*(uLod>1.5?0.:1.); // the sun catches the loose edges of the plumage
 {float dy=length(vP-uYou.xyz),w=uYou.w*smoothstep(uWave.x,uWave.x*.7-2.,dy)*smoothstep(95.,20.,dy),fr=uWave.y*exp(-sq((dy-uWave.x)/(1.2+.14*uWave.x)));c+=vec3(1.,.60,.24)*uGlow*(w*(uLod>1.5?.17:1.25*pow(1.-co,4.5))+fr*(uLod>1.5?.6:.25+1.1*pow(1.-co,2.)));} // in tune: the birds that move as one with you catch the same light
 c+=vec3(1.,.52,.17)*uGlow*vI.z*(uLod>1.5?.55:.10+.9*pow(1.-co,2.));
 O=vec4(inAir(c,vP),vA);}`;
export class Birds {
  constructor(world, flock) { this.w = world; this.f = flock; this.cap = [90, 2200, flock.n]; this.meshes = []; this.count = [0, 0, 0]; this.order = new Int32Array(flock.n); this.dist = new Float32Array(flock.n); this.r0 = 4.2; this.r1 = 26; this.art = { value: 0 }; this.scale = { value: 1 }; this.up = { value: new T.Vector3() }; this.lo = { value: new T.Vector3() }; this.hawks = []; }
  async load() {
    const S = T.InstancedInterleavedBuffer;
    for (let L = 0; L < 3; L++) {
      const [vb, ib] = await Promise.all([buf(`bird${L}-vtx.bin`), buf(`bird${L}-idx.bin`)]);
      const g = new T.InstancedBufferGeometry(), b = new T.InterleavedBuffer(new Float32Array(vb), 15), a = (n, s, o) => g.setAttribute(n, new T.InterleavedBufferAttribute(b, s, o)); a('position', 3, 0); a('aN', 3, 3); a('aUV', 2, 6); a('aW', 4, 8); a('aK', 3, 12); g.setIndex(new T.BufferAttribute(new Uint16Array(ib), 1));
      const d = new Float32Array(this.cap[L] * 16), ib2 = new S(d, 16); ib2.setUsage(T.DynamicDrawUsage); const q = (n, o) => g.setAttribute(n, new T.InterleavedBufferAttribute(ib2, 4, o)); q('iP', 0); q('iF', 4); q('iU', 8); q('iM', 12); g.instanceCount = 0;
      const m = mat({ uniforms: { uScale: this.scale, uPx: U.uFocal, uMinPx: { value: L === 2 ? 2.4 : 0 }, uLod: { value: L }, uHawk: { value: 0 }, uArt: this.art, uSize: this.scale, uUp: this.up, uLo: this.lo, uHd: { value: new T.Vector3() } }, vertexShader: V, fragmentShader: F, side: T.DoubleSide, transparent: L === 2, depthWrite: L < 2 });
      const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = L === 2 ? 3 : 4; this.w.scene.add(o); this.meshes.push({ o, g, d, b: ib2 });
      if (L === 0) for (let k = 0; k < 2; k++) { // the falcons borrow the same jointed wing, broader and greyer
        const hg = new T.InstancedBufferGeometry(); for (const k of ['position', 'aN', 'aUV', 'aW', 'aK']) hg.setAttribute(k, g.attributes[k]); hg.setIndex(g.index); const hd = new Float32Array(16), hb = new S(hd, 16); hb.setUsage(T.DynamicDrawUsage); [['iP', 0], ['iF', 4], ['iU', 8], ['iM', 12]].forEach(([n, o]) => hg.setAttribute(n, new T.InterleavedBufferAttribute(hb, 4, o))); hg.instanceCount = 1;
        const hm = m.clone(); hm.uniforms = { ...m.uniforms, uScale: { value: 2.6 }, uSize: { value: 1 }, uMinPx: { value: 6.5 }, uHawk: { value: 1 }, uLod: { value: 0 }, uArt: { value: 0 }, uUp: { value: new T.Vector3() }, uLo: { value: new T.Vector3() }, uHd: { value: new T.Vector3() } }; const h = new T.Mesh(hg, hm); h.frustumCulled = false; h.renderOrder = 4; h.visible = false; this.w.scene.add(h); this.hawks.push({ o: h, d: hd, b: hb, u: hm.uniforms });
      }
    }
  }
  // dress the flock and its hunters
  dress(kind, hunter) {
    const A = kind.art; this.art.value = A; this.scale.value = kind.size; this.up.value.set(...[[.034, .029, .027], [.135, .116, .098], [.120, .170, .040], [.165, .122, .078]][A]); this.lo.value.set(...[[.062, .054, .048], [.60, .58, .545], [.085, .175, .040], [.38, .31, .23]][A]);
    const H = hunter.art, c = [[[0, 0, 0], [0, 0, 0], [0, 0, 0]], [[.085, .100, .128], [.46, .36, .235], [.090, .098, .115]], [[.030, .026, .024], [.052, .043, .037], [.036, .030, .026]], [[.185, .158, .128], [.55, .475, .365], [.40, .215, .100]]][H]; for (const h of this.hawks) { h.u.uArt.value = H; h.u.uScale.value = hunter.size; h.u.uUp.value.set(...c[0]); h.u.uLo.value.set(...c[1]); h.u.uHd.value.set(...c[2]); }
  }
  // lead: how far past the last physics step we are drawing, in seconds
  update(cam, lead, hide = -1, near = 1) {
    const clear = this.clear || 0, max = Math.max, f = this.f, { p, v, u, steer } = f, n = f.n, M = this.meshes, c = this.count, gi = this.glowId, gt = this.glowT, Q = this.dist, H = this.hist ??= new Int32Array(512); c.fill(0); H.fill(0); const cx = cam.x, cy = cam.y, cz = cam.z;
    for (let i = 0; i < n; i++) { if (f.dead[i]) { Q[i] = 1e9; continue; } const I = i * 3; Q[i] = Math.sqrt((p[I] + v[I] * lead - cx) ** 2 + (p[I + 1] + v[I + 1] * lead - cy) ** 2 + (p[I + 2] + v[I + 2] * lead - cz) ** 2); H[Math.min(511, Q[i] * 16 | 0)]++; }
    // the detailed models go to the nearest birds, as many as the budget allows and no further than needed
    let k = 0, q = 0, r0 = 0, r1 = 0; while (k < 511 && q + H[k] <= this.cap[0]) q += H[k++]; r0 = Math.min(k / 16, 4.4 * near); k = 0; q = 0; while (k < 511 && q + H[k] <= this.cap[1]) q += H[k++]; r1 = Math.min(k / 16, 27 * near); this.r0 = r0; this.r1 = r1;
    for (let i = 0; i < n; i++) {
      const D = Q[i]; if (D > 1e8 || i === hide || (D < max(.16, clear) && i !== f.pilot.i)) continue; const I = i * 3, x = p[I] + v[I] * lead, y = p[I + 1] + v[I + 1] * lead, z = p[I + 2] + v[I + 2] * lead, L = D < r0 ? 0 : D < r1 ? 1 : 2;
      const d = M[L].d, o = c[L]++ * 16; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = f.phase[i] + lead * f.kind.set.beat * 6.8; d[o + 4] = v[I]; d[o + 5] = v[I + 1]; d[o + 6] = v[I + 2]; d[o + 7] = f.flap[i]; d[o + 8] = u[I]; d[o + 9] = u[I + 1]; d[o + 10] = u[I + 2]; d[o + 11] = f.fold[i];
      d[o + 12] = f.depth[i]; d[o + 13] = f.quirk[i]; d[o + 14] = i === f.pilot.i ? this.me || 0 : gi && f.id[i] === gi ? Math.min(1, f.ic[i] * 1.3) * Math.exp(-Math.max(0, gt - f.ia[i]) * 2.4) : 0; const st = Math.min(1, Math.hypot(steer[I], steer[I + 1], steer[I + 2]) / 26); d[o + 15] = st * 1.6;
    }
    for (let L = 0; L < 3; L++) { M[L].g.instanceCount = c[L]; M[L].b.clearUpdateRanges(); M[L].b.addUpdateRange(0, c[L] * 16); M[L].b.needsUpdate = true; }
    f.hunters.forEach((K, k) => { const h = this.hawks[k]; h.o.visible = !!K.on; if (K.on) { h.d.set([K.p[0] + K.v[0] * lead, K.p[1] + K.v[1] * lead, K.p[2] + K.v[2] * lead, K.phase, K.v[0], K.v[1], K.v[2], K.flap * .8, K.u[0], K.u[1], K.u[2], K.fold, 0, .5, 0, .2]); h.b.needsUpdate = true; } });
  }
}
