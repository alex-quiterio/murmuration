// how does a steady lean spread? run the physics alone, no pictures
import {Flock} from '../web/js/sim.js';
const [,,lx='.35',ly='0',will='.6',secs='12',seed='5']=process.argv;const f=new Flock(+seed);for(let i=0;i<240;i++)f.step();
const S=f.stats;let best=0,bs=-1e9;const sp=Math.hypot(S.vx,S.vy,S.vz);for(let i=0;i<f.n;i++){const I=i*3,x=f.p[I]-S.cx,y=f.p[I+1]-S.cy,z=f.p[I+2]-S.cz,al=(x*S.vx+y*S.vy+z*S.vz)/sp;const s=-Math.abs(al+12)*.02-Math.hypot(x,y,z)*.008-Math.abs(f.edge[i]-.3)*1.2;if(s>bs){bs=s;best=i}}
const P=f.pilot;P.i=best;P.on=true;f.auto=0;const h0=Math.atan2(S.vz,S.vx);let out=[];
for(let t=0;t<+secs*60;t++){const e=Math.min(1,t/30);P.x=+lx*e;P.y=+ly*e;P.want=+will;P.will+=(P.want*(1-.82*P.alone)-P.will)*.12;f.step();if(t%60===59){const I=best*3,h=Math.atan2(S.vz,S.vx),hp=Math.atan2(f.v[I+2],f.v[I]);const w=a=>((a+9.4248)%6.2832-3.1416)*57.3;out.push(`${(t+1)/60}s conv ${P.conv.toFixed(2)} fol ${P.followers} alone ${P.alone.toFixed(2)} d1 ${f.d1[best].toFixed(1)} nn ${f.nn[best]} flock turned ${w(h-h0).toFixed(0)} you ${w(hp-h0).toFixed(0)}`)}}
console.log(out.join('\n'));
