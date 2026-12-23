// how does coherence behave: hands off, chasing the ring, and pulling away
import {Flock} from '../web/js/sim.js';
const [,,mode='idle',seed='5',secs='40']=process.argv;const f=new Flock(+seed, process.argv[5] || "starling");for(let i=0;i<240;i++)f.step();
const S=f.stats;const pick=()=>{let best=0,bs=-1e9;const sp=Math.hypot(S.vx,S.vy,S.vz);for(let i=0;i<f.n;i++){const I=i*3,x=f.p[I]-S.cx,y=f.p[I+1]-S.cy,z=f.p[I+2]-S.cz,al=(x*S.vx+y*S.vy+z*S.vz)/sp;const s=-Math.abs(al+12)*.02-Math.hypot(x,y,z)*.008-Math.abs(f.edge[i]-.3)*1.2;if(s>bs){bs=s;best=i}}return best};
const P=f.pilot;P.i=pick();P.on=true;const A=[],O=[],N=[];let lx=0,ly=0;
for(let t=0;t<+secs*60;t++){const I=P.i*3,s=Math.hypot(f.v[I],f.v[I+1],f.v[I+2]),fx=f.v[I]/s,fy=f.v[I+1]/s,fz=f.v[I+2]/s,h=Math.hypot(fx,fz),g=P.go,gl=Math.hypot(...g);
 let x=0,y=0,w=0;if(mode==='chase'){x=((-fz*g[0]+fx*g[2])/h/gl)*1.4;y=(g[1]/gl-fy)*1.4;w=.62}else if(mode==='away'){x=.7*Math.sin(t/60*1.3);w=.62}else if(mode==='lean'){x=.55;w=.62}
 const m=Math.hypot(x,y);if(m>1){x/=m;y/=m}lx+=(x-lx)*.12;ly+=(y-ly)*.12;P.x=lx;P.y=ly;P.want=w;P.will+=(P.want*(1-.82*P.alone)-P.will)*.12;f.step();A.push(P.coh);O.push(P.off);if(t%60===0)N.push(f.inStep())}
const q=(a,k)=>[...a].sort((x,y)=>x-y)[Math.floor(a.length*k)].toFixed(2);console.log(mode.padEnd(6),'seed',seed,'coh 10/50/90%',q(A,.1),q(A,.5),q(A,.9),'over .8:',(A.filter(x=>x>.8).length/A.length*100).toFixed(0)+'%','off 50/90',q(O,.5),q(O,.9),'in step',N.filter((_,i)=>i%5===0).join(' '),'fol',P.followers);
