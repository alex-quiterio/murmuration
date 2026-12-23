// Offline sky for the marsh: a spherical-Earth atmosphere (Rayleigh, haze, ozone, second-order bounce) and
// ray-marched clouds lit by a sun that sinks below the horizon. Output: small sky tables plus cloud panoramas.
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>
#include <thread>
#include <atomic>
#include <algorithm>
#include <functional>
#include <string>
using std::vector; typedef float F;
struct V{F x,y,z;V(F a=0,F b=0,F c=0):x(a),y(b),z(c){} V operator+(V o)const{return V(x+o.x,y+o.y,z+o.z);}V operator-(V o)const{return V(x-o.x,y-o.y,z-o.z);}V operator*(F s)const{return V(x*s,y*s,z*s);}V operator*(V o)const{return V(x*o.x,y*o.y,z*o.z);}};
static F dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static F len(V a){return sqrtf(dot(a,a));} static V nrm(V a){return a*(1/len(a));} static V vexp(V a){return V(expf(a.x),expf(a.y),expf(a.z));}
static F cl(F x,F a,F b){return x<a?a:x>b?b:x;} static F ss(F a,F b,F x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);} static F mix(F a,F b,F t){return a+(b-a)*t;}
const F PI=3.14159265f,RG=6360,RT=6460; // km
struct S6{F c[6];S6(F a=0){for(F&x:c)x=a;}};
#define OP(o) static S6 operator o(S6 a,const S6&b){for(int i=0;i<6;i++)a.c[i]=a.c[i] o b.c[i];return a;} static S6 operator o(S6 a,F b){for(int i=0;i<6;i++)a.c[i]=a.c[i] o b;return a;}
OP(+) OP(-) OP(*) OP(/)
static S6 sexp(S6 a){for(F&x:a.c)x=expf(x);return a;} static F avg(const S6&a){F s=0;for(F x:a.c)s+=x;return s/6;}
static S6 mk(const F*q){S6 r;for(int i=0;i<6;i++)r.c[i]=q[i];return r;}
const F QR[6]={0.0362888f,0.0243709f,0.0169681f,0.0121745f,0.00896039f,0.00653839f},QO[6]={3.0415e-05f,0.00028756f,0.00107835f,0.00218435f,0.00268205f,0.00129955f};const F RGBM[3][6]={{0.062304f,-0.0891843f,-0.298705f,0.279017f,0.833783f,0.212785f},{-0.0661759f,0.0601804f,0.508845f,0.497406f,0.0189737f,-0.0192293f},{0.562073f,0.540546f,-0.00562938f,-0.0713339f,-0.0230066f,-0.00264924f}};
static V rgb(const S6&a){F o[3];for(int r=0;r<3;r++){o[r]=0;for(int i=0;i<6;i++)o[r]+=RGBM[r][i]*a.c[i];}F y=.2126f*o[0]+.7152f*o[1]+.0722f*o[2],m=std::min(o[0],std::min(o[1],o[2]));if(m<.04f*y&&y>0){F k=(y-.04f*y)/(y-m);for(F&x:o)x=y+(x-y)*k;}return V(o[0],o[1],o[2]);}
const S6 bR=mk(QR),bO=mk(QO); const F bMs=6.5e-3f,bMe=7.2e-3f; // per km; hazy winter lowland
static void par(int n,std::function<void(int)>f){std::atomic<int>i{0};vector<std::thread>T;for(int k=0;k<4;k++)T.emplace_back([&]{for(;;){int j=i++;if(j>=n)break;f(j);}});for(auto&t:T)t.join();}
struct Med{S6 ext,sR;F sM;}; static Med med(F h){h=std::max(h,0.f);F r=expf(-h/8),m=expf(-h/1.15f),o=std::max(0.f,1-fabsf(h-25)/15);Med M;M.sR=bR*r;M.sM=bMs*m;M.ext=bR*r+S6(bMe*m)+bO*o;return M;}
static F ray(F r,F mu,F R,bool nearHit){F b=r*mu,d=b*b-r*r+R*R;if(d<0)return -1;d=sqrtf(d);F t=nearHit?-b-d:-b+d;return t>0?t:-1;}
const int TW=512,TH=128;static vector<S6>TL(TW*TH);
static S6 tr(F r,F mu){F h=cl((r-RG)/(RT-RG),0,1),hz=-sqrtf(std::max(0.f,1-RG*RG/(r*r)));if(mu<hz-.0045f)return S6();F fade=ss(-.0045f,.0045f,mu-hz);F m=std::max(mu,hz+1e-4f);F u=cl((atanf((m-hz)*6)/atanf((1-hz)*6)),0,1)*(TW-1),v=sqrtf(h)*(TH-1);int a=std::min((int)u,TW-2),b=std::min((int)v,TH-2);u-=a;v-=b;return ((TL[b*TW+a]*(1-u)+TL[b*TW+a+1]*u)*(1-v)+(TL[(b+1)*TW+a]*(1-u)+TL[(b+1)*TW+a+1]*u)*v)*fade;}
static void mkT(){par(TH,[&](int j){for(int i=0;i<TW;i++){F h=powf(j/(F)(TH-1),2)*(RT-RG),r=RG+h+1e-3f,hz=-sqrtf(std::max(0.f,1-RG*RG/(r*r)));F m=hz+tanf(i/(F)(TW-1)*atanf((1-hz)*6))/6;m=cl(m,hz+1e-5f,1);F t=ray(r,m,RT,false);S6 o;int N=300;for(int k=0;k<N;k++){F a=powf(k/(F)N,1.6f)*t,b=powf((k+1)/(F)N,1.6f)*t,s=(a+b)/2;F R=sqrtf(r*r+s*s+2*r*m*s);o=o+med(R-RG).ext*(b-a);}TL[j*TW+i]=sexp(o*-1);}});}
const int MN=48;static vector<S6>ML(MN*MN);
static S6 ms(F r,F mu){F u=cl((mu*.5f+.5f)*(MN-1),0,MN-1.001f),v=cl(sqrtf(cl((r-RG)/(RT-RG),0,1))*(MN-1),0,MN-1.001f);int a=u,b=v;u-=a;v-=b;return (ML[b*MN+a]*(1-u)+ML[b*MN+a+1]*u)*(1-v)+(ML[(b+1)*MN+a]*(1-u)+ML[(b+1)*MN+a+1]*u)*v;}
static void mkM(){vector<S6>out(MN*MN);par(MN*MN,[&](int q){int i=q%MN,j=q/MN;F mu=i/(F)(MN-1)*2-1,r=RG+powf(j/(F)(MN-1),2)*(RT-RG)+.01f;V S(sqrtf(std::max(0.f,1-mu*mu)),mu,0);S6 L,f;const int D=12;for(int a=0;a<D;a++)for(int b=0;b<D*2;b++){F c=1-2*(a+.5f)/D,s=sqrtf(1-c*c),ph=(b+.5f)/(D*2)*2*PI;V d(s*cosf(ph),c,s*sinf(ph));F tg=ray(r,c,RG,true),t=tg>0?tg:ray(r,c,RT,false);S6 T(1);int N=28;for(int k=0;k<N;k++){F dt=t/N,x=(k+.5f)*dt;V P=V(0,r,0)+d*x;F R=len(P);Med m=med(R-RG);S6 st=sexp(m.ext*-dt),sc=m.sR+S6(m.sM);S6 in=(S6(1)-st)/m.ext;S6 su=tr(R,dot(P,S)/R);L=L+T*in*sc*su*(1/(4*PI));f=f+T*in*sc;T=T*st;}if(tg>0){V P=V(0,r,0)+d*tg;F c2=dot(P,S)/RG;if(c2>0)L=L+T*tr(RG,c2)*(c2*.25f/PI);}}F w=1.f/(D*D*2);L=L*w;f=f*w;out[q]=L/(S6(1)-f);});ML=out;}
static F phR(F c){return 3/(16*PI)*(1+c*c);} static F phM(F c,F g){return 3/(8*PI)*(1-g*g)*(1+c*c)/((2+g*g)*powf(1+g*g-2*g*c,1.5f));}
static S6 sky(V d,V S,F h0,F tmax,S6*Tout=nullptr,int N=64){F r=RG+h0,mu=d.y,tg=ray(r,mu,RG,true),t=tg>0?tg:ray(r,mu,RT,false);t=std::min(t,tmax);F c=dot(d,S);S6 T(1),L;for(int k=0;k<N;k++){F a=powf(k/(F)N,2)*t,b=powf((k+1)/(F)N,2)*t,dt=b-a,x=(a+b)/2;V P=V(0,r,0)+d*x;F R=len(P),mS=dot(P,S)/R;Med m=med(R-RG);S6 st=sexp(m.ext*-dt),in=(S6(1)-st)/m.ext;S6 su=tr(R,mS),src=su*(m.sR*phR(c)+S6(m.sM*(.92f*phM(c,.78f)+.08f*phM(c,-.2f))))+ms(R,mS)*(m.sR+S6(m.sM));L=L+T*in*src;T=T*st;}if(Tout)*Tout=T;return L;}
// ---- noise for the clouds
static unsigned H(int x,int y,int z){unsigned h=x*374761393u+y*668265263u+z*2147483647u;h=(h^(h>>13))*1274126177u;return h^(h>>16);} static F hf(int x,int y,int z){return (H(x,y,z)&0xffffff)/(F)0xffffff;}
static F gn(F x,F y,F z){int a=floorf(x),b=floorf(y),c=floorf(z);F u=x-a,v=y-b,w=z-c;auto g=[&](int i,int j,int k){unsigned h=H(a+i,b+j,c+k)&15;F X=u-i,Y=v-j,Z=w-k,p=h<8?X:Y,q=h<4?Y:(h==12||h==14?X:Z);return ((h&1)?-p:p)+((h&2)?-q:q);};auto f=[](F t){return t*t*t*(t*(t*6-15)+10);};F U=f(u),VV=f(v),W=f(w);return mix(mix(mix(g(0,0,0),g(1,0,0),U),mix(g(0,1,0),g(1,1,0),U),VV),mix(mix(g(0,0,1),g(1,0,1),U),mix(g(0,1,1),g(1,1,1),U),VV),W);}
static F fbm(F x,F y,F z,int o){F s=0,a=.5f;for(int i=0;i<o;i++){s+=a*gn(x,y,z);x=x*2.03f+13.1f;y=y*2.03f+7.7f;z=z*2.03f+3.3f;a*=.5f;}return s;}
static F worley(F x,F y,F z){int a=floorf(x),b=floorf(y),c=floorf(z);F m=9;for(int k=-1;k<2;k++)for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){F X=a+i+hf(a+i,b+j,c+k)-x,Y=b+j+hf(a+i+91,b+j,c+k)-y,Z=c+k+hf(a+i,b+j+57,c+k)-z;m=std::min(m,X*X+Y*Y+Z*Z);}return sqrtf(m);}
const F A0=2.6f,A1=3.45f,C0=7.2f,C1=8.1f; // altocumulus deck, cirrus deck (km)
static F SAZ=0; // cover map in world km (x east, z south)
static F cover(F x,F z){F b=fbm(x*.030f+5.2f,1.7f,z*.030f-2.4f,3)*1.5f; F q=fbm(x*.10f+9,3.1f,z*.10f,3); F r=sqrtf(x*x+z*z),a=atan2f(x,-z)*180/PI;a=fabsf(fmodf(a-231+900,360)-180); // leave the birds a clear stage, clearest toward the sunset
  return b+.35f*q-(.15f+.27f*ss(120,40,a))*ss(46,24,r)*(a<70?1:ss(3,9,r));}
static F densA(V P,F h,bool lo,F fp=0){F x=P.x,z=P.z,f=(h-A0)/(A1-A0);if(f<=0||f>=1)return 0;F c=cover(x,z);F base=ss(.03f,.52f,c);if(base<=0)return 0;
  F wx=x*.94f+z*.34f,wz=-x*.34f+z*.94f; // rolls lie across the wind
  F r=1-worley(wx*.98f,f*.55f+3,wz*.50f)*1.05f; F n=r*.72f+fbm(wx*.5f,f,wz*.35f,3)*.75f+base*.62f-.60f; F prof=ss(0,.16f,f)*(1-ss(.45f,1,f)); n=n*prof;if(n<=0)return 0;if(!lo){F k=ss(.45f,.08f,fp);n-=.17f*(k*fbm(x*2.6f,h*3.4f,z*2.6f,4)+.32f)*(1-n);n-=.05f*(k*gn(x*13,h*13,z*13)+.3f);}return n>0?std::min(n*2.2f,1.f)*7.5f:0;}
static F densC(V P,F h){F f=(h-C0)/(C1-C0);if(f<=0||f>=1)return 0;F x=P.x,z=P.z,a=x*.80f+z*.60f,b=-x*.60f+z*.80f;F w=fbm(a*.05f,2,b*.05f,3);F n=fbm(a*.055f+w*1.0f,f*.7f,b*.42f+w*1.3f,6);n=ss(.02f,.55f,n+.55f*fbm(x*.018f+3,7,z*.018f+8,2));F k=fbm(a*.20f+w*2,f,b*2.6f+w*4,4),g=fbm(a*.7f,f*2,b*7.f+w*6,3);n=std::max(0.f,n*(1+1.5f*k+.8f*g)-.03f);return std::min(n,1.3f)*.16f*ss(0,.3f,f)*(1-ss(.6f,1,f));}
static F shadow(V P,V S,F jit){F o=0,t=0;for(int k=0;k<9;k++){F st=.035f*powf(1.55f,k);V Q=P+S*(t+st*(.3f+.5f*jit));F h=len(Q)-RG;o+=densA(Q,h,k>3)*st;t+=st;}return o;}
struct Px{V S;F a;V amb;};
static void f16(FILE*f,F v){unsigned x;memcpy(&x,&v,4);int s=(x>>16)&0x8000,e=((x>>23)&255)-112;unsigned m=x&0x7fffff;unsigned short o;if(e<=0){if(e<-10)o=s;else{m|=0x800000;o=s|(m>>(14-e));}}else if(e>=31)o=s|0x7bff;else o=s|(e<<10)|(m>>13);fwrite(&o,2,1,f);}
int main(int c,char**v){std::string mode=v[1],out=v[2];mkT();mkM();const F h0=.05f;
  if(mode=="lut"){const int W=64,Hh=96;const F el[]={6,5,4,3,2,1.25f,.5f,-.25f,-1,-1.75f,-2.5f,-3.25f,-4,-5,-6,-7.5f};const int NS=16;FILE*f=fopen(out.c_str(),"wb");vector<V>D(W*Hh);
    // v: 0..1 -> elevation, dense at the horizon; below v=.12 it looks slightly down
    for(int s=0;s<NS;s++){V S(cosf(el[s]*PI/180),sinf(el[s]*PI/180),0);par(Hh,[&](int j){F q=j/(F)(Hh-1),e=(q<.1f?-(1-q/.1f)*.06f:powf((q-.1f)/.9f,2)*PI/2);for(int i=0;i<W;i++){F a=powf(i/(F)(W-1),1.6f)*PI;V d(cosf(e)*cosf(a),sinf(e),cosf(e)*sinf(a));V dd=e<.0f?V(cosf(0)*cosf(a),.0005f,sinf(a)):d;D[j*W+i]=rgb(sky(nrm(dd),S,h0,1e9f,nullptr,96));}});
      for(auto&p:D){f16(f,log2f(p.x+1e-9f));f16(f,log2f(p.y+1e-9f));f16(f,log2f(p.z+1e-9f));f16(f,1);}
      S6 am6;F w=0;for(int a=0;a<16;a++)for(int b=0;b<32;b++){F m=(a+.5f)/16,q=sqrtf(1-m*m),p=(b+.5f)/32*2*PI;am6=am6+sky(V(q*cosf(p),m,q*sinf(p)),S,h0,1e9f,nullptr,24)*m;w+=m;}V amb=rgb(am6*(PI/w)),sun=rgb(tr(RG+h0,S.y));
      printf("{\"el\":%g,\"amb\":[%g,%g,%g],\"sun\":[%g,%g,%g]}%s\n",el[s],amb.x,amb.y,amb.z,sun.x,sun.y,sun.z,s<NS-1?",":"");}
    fclose(f);return 0;}
  // clouds: mode "cloud" out W H elevation-list
  const int W=atoi(v[3]),Hh=atoi(v[4]);vector<F>els;for(int i=5;i<c;i++)els.push_back(atof(v[i]));int NS=els.size();const F saz=231*PI/180;vector<V>Ss;for(F e:els){e*=PI/180;Ss.push_back(V(cosf(e)*sinf(saz),sinf(e),-cosf(e)*cosf(saz)));}
  vector<Px>I(W*Hh*NS);
  par(Hh,[&](int j){F q=(j+.5f)/Hh,e=q*q*PI/2;(void)0;for(int i=0;i<W;i++){F a=(i+.5f)/W*2*PI,jit=hf(i,j,5);V d(cosf(e)*sinf(a),sinf(e),-cosf(e)*cosf(a)),O(0,RG+h0,0);
      vector<S6>L(NS),Am(NS);F T=1;F dist=0,wd=0;
      auto march=[&](F a0,F a1,int N,bool ci){F t0=ray(RG+h0,d.y,RG+a0,false),t1=ray(RG+h0,d.y,RG+a1,false);if(t0>330)return;N=ci?N:(int)(N*cl((t1-t0)/3.0f,1,3.2f));F dt=(t1-t0)/N;for(int k=0;k<N&&T>.004f;k++){F t=t0+(k+jit)*dt;V P=O+d*t;F R=len(P),h=R-RG;F de=ci?densC(P,h):densA(P,h,false,t*t*(2*q/Hh)*.9f/(a0));if(de<=0)continue;F st=expf(-de*dt),ab=(1-st)*T;dist+=t*ab;wd+=ab;F up=cl((h-a0)/(a1-a0),0,1);
          for(int s=0;s<NS;s++){V S=Ss[s];F mS=dot(P,S)/R;S6 su=tr(R,mS);F co=dot(d,S);if(su.c[5]+su.c[3]>1e-7f){F o=ci?.05f:shadow(P,S,hf(i,j,k+9)),I=0,at=1,co2=1;for(int m=0;m<4;m++){I+=at*expf(-o*co2)*(.75f*phM(co,.80f*powf(.55f,m))+.25f*phM(co,-.25f*powf(.55f,m)));at*=.62f;co2*=.42f;}L[s]=L[s]+su*(I*ab*1.15f);}
            S6 am=ms(R,mS)*(.62f+.85f*up);Am[s]=Am[s]+am*ab*1.15f;}T*=st;}};
      march(A0,A1,56,false);march(C0,C1,20,true);F al=1-T,D=wd>0?dist/wd:0;
      for(int s=0;s<NS;s++){Px&p=I[(s*Hh+j)*W+i];if(al<=0){p.a=0;continue;}S6 Tv;sky(d,Ss[s],h0,std::max(D,.5f),&Tv,24);F tv=avg(Tv);tv*=ss(330,120,D);p.a=al*tv;p.S=rgb((L[s]+Am[s])*Tv*ss(330,120,D));}}});
  FILE*f=fopen(out.c_str(),"wb");for(auto&p:I){F o[4]={p.S.x,p.S.y,p.S.z,p.a};fwrite(o,4,4,f);}fclose(f);}
