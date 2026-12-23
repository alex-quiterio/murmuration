// runs the flock headless, prints the numbers that field studies report, saves projected views
import { Flock } from '../web/js/sim.js'; import fs from 'fs';
const [,, secs='30', out='art/out/sim', shots='4', hawk='0', over='{}', seed='5'] = process.argv;
const f = new Flock(+seed); Object.assign(f.o, JSON.parse(over));
const W=300,H=200, frames=[]; const T=+secs, every=Math.max(1,Math.round(T*60/+shots)); let t0=performance.now(), rep=[];
if(+hawk)f.callFalcon(+hawk);
for(let k=1;k<=T*60;k++){ f.step(); const S=f.stats;
  if(k%240===0){ let m=[S.cx,S.cy,S.cz],C=[0,0,0,0]; for(let i=0;i<f.n;i++){const a=f.p[i*3]-m[0],b=f.p[i*3+1]-m[1],c=f.p[i*3+2]-m[2];C[0]+=a*a;C[1]+=b*b;C[2]+=c*c;C[3]+=a*c}
    const n=f.n,cxx=C[0]/n,czz=C[2]/n,cxz=C[3]/n,tr=cxx+czz,dt=Math.sqrt((cxx-czz)**2/4+cxz*cxz),l1=Math.sqrt(tr/2+dt),l2=Math.sqrt(Math.max(0,tr/2-dt)),ly=Math.sqrt(C[1]/n); let bank=0; for(let i=0;i<n;i++)bank+=Math.acos(Math.min(1,f.u[i*3+1])); const w=f.follow(f.ideaId);
    rep.push([k/60,S.polar.toFixed(2),'nn'+S.nnd.toFixed(2),(4*ly).toFixed(0)+'x'+(4*l2).toFixed(0)+'x'+(4*l1).toFixed(0),'y'+S.cy.toFixed(0),'home'+Math.hypot(S.cx,S.cz).toFixed(0),'bank'+(bank/n*57.3).toFixed(0),'v'+S.speed.toFixed(1),'al'+S.alarm.toFixed(2),w?w.reached+'/'+w.took.toFixed(1)+'s':'','dep'+f.depth[77].toFixed(2)].join(' ')) }
  if(k%every===0){ const im=new Float32Array(W*H); for(let i=0;i<f.n;i++){ if(f.dead[i])continue; const x=((f.p[i*3]-S.cx)/200+.5)*W|0,y=(.5-(f.p[i*3+1]-S.cy)/133)*H|0; if(x>=0&&x<W&&y>=0&&y<H)im[y*W+x]++ } frames.push(im) } }
const ms=(performance.now()-t0)/(T*60); console.log(rep.join('\n')); console.log('ms/step',ms.toFixed(2),'pairs/s',(f.stats.pairs*20/1e6).toFixed(1)+'M');
const cols=Math.min(4,frames.length),rows=Math.ceil(frames.length/cols),B=Buffer.alloc(cols*W*rows*H); frames.forEach((im,q)=>{const ox=(q%cols)*W,oy=Math.floor(q/cols)*H;for(let y=0;y<H;y++)for(let x=0;x<W;x++)B[(oy+y)*cols*W+ox+x]=(x===0||y===0)?90:255*Math.exp(-im[y*W+x]*.75)});
fs.writeFileSync(out+'.pgm',Buffer.concat([Buffer.from(`P5 ${cols*W} ${rows*H} 255\n`),B]));
