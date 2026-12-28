import {rad} from '../simulations/common.js';
const C={ink:'#e4edf9',muted:'#91a6bf',line:'#39506a',blue:'#67d9fa',green:'#a4e69f',orange:'#ffbf77',pink:'#f18bb7',bg:'#101c2d'};
const line=(c,x,y,X,Y,color=C.line,w=2)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();};
const dot=(c,x,y,r=9,color=C.blue)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
const label=(c,s,x,y,color=C.muted,size=13)=>{c.font=size+'px system-ui';c.fillStyle=color;c.fillText(String(s),x,y);};
const block=(c,x,y,w,h,color,name)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,5);c.fill();c.fillStyle='#0f2031';c.font='bold 13px system-ui';c.textAlign='center';c.fillText(name,x+w/2,y+h/2+4);c.textAlign='left';};
const arrow=(c,x,y,dx,dy,color)=>{let a=Math.atan2(dy,dx);line(c,x,y,x+dx,y+dy,color,2);line(c,x+dx,y+dy,x+dx-9*Math.cos(a-.5),y+dy-9*Math.sin(a-.5),color);line(c,x+dx,y+dy,x+dx-9*Math.cos(a+.5),y+dy-9*Math.sin(a+.5),color);};
const fmt=x=>Number.isFinite(x)?Number(x.toFixed(2)):'—';
function path(c,points,color,width=2,dash=[]){c.save();c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.beginPath();let started=false;for(const q of points){if(!q||!q.every(Number.isFinite)){started=false;continue;}if(!started)c.moveTo(...q);else c.lineTo(...q);started=true;}c.stroke();c.restore();}
export function prepare(canvas,w=760,h=440){const d=Math.min(2,globalThis.devicePixelRatio||1);if(canvas.width!==w*d||canvas.height!==h*d){canvas.width=w*d;canvas.height=h*d;}const c=canvas.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);c.fillStyle=C.bg;c.fillRect(0,0,w,h);return c;}
export function drawScene(canvas,simulation,time=0){
 const c=prepare(canvas),p=simulation.scene.parameters,s=simulation.at(time),W=760,H=440;
 for(let x=0;x<W;x+=38)line(c,x,0,x,H,'#192a40',1);
 for(let y=0;y<H;y+=38)line(c,0,y,W,y,'#192a40',1);
 label(c,simulation.spec.title,24,33,C.ink,19);
 label(c,'t = '+fmt(s.t)+' s',640,33,C.blue,14);
 switch(simulation.scene.experiment){
 case 'pulley':{
 const cx=380,cy=105,r=52,scale=104/p.travel,left=225+s.position*scale,right=225-s.position*scale;
 line(c,380,45,380,105,C.muted,5);dot(c,cx,cy,r,'#344d65');dot(c,cx,cy,8,C.ink);
 c.save();c.translate(cx,cy);c.rotate(s.position*scale/r);line(c,-42,0,42,0,C.muted,3);line(c,0,-42,0,42,C.muted,3);c.restore();
 c.strokeStyle=C.ink;c.lineWidth=3;c.beginPath();c.moveTo(cx-r,left);c.lineTo(cx-r,cy);c.arc(cx,cy,r,Math.PI,2*Math.PI);c.lineTo(cx+r,right);c.stroke();
 block(c,cx-r-34,left,68,47,C.blue,p.mass1+' kg');block(c,cx+r-34,right,68,47,C.orange,p.mass2+' kg');
 arrow(c,cx-r-45,left+20,0,46,C.orange);arrow(c,cx+r+45,right+20,0,46,C.orange);
 arrow(c,cx-r-45,left+20,0,-40,C.green);arrow(c,cx+r+45,right+20,0,-40,C.green);
 label(c,'mg',cx-r-74,left+65,C.orange);label(c,'T',cx-r-67,left-26,C.green);
 label(c,'a = '+fmt(s.acceleration)+' m/s²',25,392,C.blue,17);label(c,'T = '+fmt(s.tension)+' N',500,392,C.green,17);break;}
 case 'projectile':{
 const floor=352,left=65,range=simulation.summary[0].value,maxHeight=simulation.summary[1].value,scale=Math.min(630/Math.max(range,1),260/Math.max(maxHeight,1)),map=q=>[left+q.x*scale,floor-q.y*scale];
 line(c,40,floor,720,floor,C.muted);line(c,left,70,left,floor,C.line);
 path(c,simulation.samples.map(map),C.line,2,[6,6]);path(c,simulation.samples.filter(q=>q.t<=s.t).concat(s).map(map),C.blue,3);
 const [x,y]=map(s);dot(c,x,y,9,C.orange);if(s.speed>0)arrow(c,x,y,s.vx/s.speed*48,-s.vy/s.speed*48,C.green);
 label(c,'x = '+fmt(s.x)+' m',65,395,C.blue);label(c,'y = '+fmt(s.y)+' m',275,395,C.blue);label(c,'Scale: '+fmt(100/scale)+' m / 100 px',490,395);break;}
 case 'free_fall':{
 const floor=365,x=380,scale=265/p.height,y=floor-s.height*scale;line(c,110,floor,650,floor,C.muted);line(c,270,100,270,floor,C.line);
 for(let i=0;i<=4;i++){const yy=floor-i*265/4;line(c,260,yy,280,yy,C.muted);label(c,fmt(p.height*i/4)+' m',185,yy+4);}
 dot(c,x,y,14,C.orange);if(s.velocity>0)arrow(c,x+24,y,0,Math.min(46,10+s.velocity),C.green);
 label(c,'v = '+fmt(s.velocity)+' m/s',450,220,C.green,17);label(c,'Height = '+fmt(s.height)+' m',450,250,C.blue,16);break;}
 case 'inclined_plane':{
 const a=rad(p.angle_deg),len=Math.min(535/Math.max(.1,Math.cos(a)),260/Math.max(.1,Math.sin(a))),x0=100,y0=350-len*Math.sin(a),x1=x0+len*Math.cos(a),y1=350;
 c.fillStyle='#20344c';c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.lineTo(x0,y1);c.closePath();c.fill();line(c,x0,y0,x1,y1,C.muted,3);
 let f=s.position/p.length,x=x0+(x1-x0)*f,y=y0+(y1-y0)*f;
 c.save();c.translate(x,y);c.rotate(a);block(c,-21,-38,42,38,C.blue,p.mass+' kg');arrow(c,0,-20,0,-47,C.green);if(s.friction>0)arrow(c,0,-20,-45,0,C.pink);c.restore();
 arrow(c,x,y-18,0,50,C.orange);label(c,'θ = '+p.angle_deg+'°',x1-80,370,C.ink);label(c,'N (green) · friction (pink) · mg (orange)',25,402);break;}
 case 'pendulum':{
 const cx=380,cy=86,L=235,x=cx+L*Math.sin(s.angle),y=cy+L*Math.cos(s.angle);
 line(c,310,cy,450,cy,C.muted,5);line(c,cx,cy,cx,cy+L,C.line);path(c,Array.from({length:41},(_,i)=>{const a=rad(-15+i*30/40);return [cx+L*Math.sin(a),cy+L*Math.cos(a)];}),C.line,2,[5,5]);line(c,cx,cy,x,y,C.ink,3);dot(c,cx,cy,6,C.orange);dot(c,x,y,18,C.blue);label(c,'θ = '+fmt(s.angle_deg)+'°',470,150,C.blue,17);label(c,'L = '+p.length+' m',470,180);break;}
 case 'spring_mass':{
 const wall=100,eq=440,scale=125/Math.max(1,Math.abs(p.displacement)),x=eq+s.position*scale,y=221;
 line(c,wall,120,wall,305,C.muted,7);line(c,wall,270,680,270,C.line,3);line(c,eq,100,eq,290,C.muted,1);label(c,'Equilibrium',eq-42,90);
 const pts=[[wall,y],[wall+14,y]];for(let i=0;i<20;i++)pts.push([wall+14+(x-34-wall-14)*(i+1)/21,y+(i%2?15:-15)]);pts.push([x-34,y]);path(c,pts,C.green,2.5);block(c,x-34,y-31,68,62,C.blue,p.mass+' kg');if(Math.abs(s.force)>.001)arrow(c,x,y-48,Math.sign(s.force)*52,0,C.orange);
 label(c,'F = '+fmt(s.force)+' N',25,395,C.orange);label(c,'x = '+fmt(s.position)+' m',280,395,C.blue);break;}
 case 'collision':{
 let all=simulation.samples.flatMap(q=>[q.x1,q.x2]),lo=Math.min(...all),hi=Math.max(...all),scale=570/Math.max(1,hi-lo),map=v=>95+(v-lo)*scale,x1=map(s.x1),x2=map(s.x2),y=230;
 line(c,40,y+28,720,y+28,C.muted,3);block(c,x1-60,y-25,60,50,C.blue,p.mass1+' kg');block(c,x2,y-25,60,50,C.orange,p.mass2+' kg');
 if(s.v1)arrow(c,x1-30,y-40,Math.sign(s.v1)*45,0,C.blue);if(s.v2)arrow(c,x2+30,y-40,Math.sign(s.v2)*45,0,C.orange);
 label(c,'v₁ = '+fmt(s.v1)+' m/s',50,365,C.blue,16);label(c,'v₂ = '+fmt(s.v2)+' m/s',420,365,C.orange,16);break;}
 case 'circular_motion':{
 let cx=380,cy=221,r=141,x=cx+s.x/p.radius*r,y=cy-s.y/p.radius*r;
 c.strokeStyle=C.line;c.lineWidth=3;c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.stroke();line(c,cx,cy,x,y,C.muted,2);dot(c,cx,cy,4,C.ink);dot(c,x,y,12,C.blue);
 arrow(c,x,y,s.vx/p.speed*65,-s.vy/p.speed*65,C.green);arrow(c,x,y,-s.x/p.radius*65,s.y/p.radius*65,C.orange);
 label(c,'Velocity (green)',25,395,C.green);label(c,'Acceleration (orange)',510,395,C.orange);break;}
 case 'waves':{
 let A=Math.max(.1,p.amplitude1+p.amplitude2),colors=[C.blue,C.orange,C.green],base=[115,220,325],points=[[],[],[]];
 for(let i=0;i<=240;i++){let x=i/240*3*p.wavelength,a=2*Math.PI*(x/p.wavelength-p.frequency*s.t),u=p.amplitude1*Math.sin(a),v=p.amplitude2*Math.sin(a+rad(p.phase_deg));[u,v,u+v].forEach((z,j)=>points[j].push([65+i/240*650,base[j]-z/A*42]));}
 base.forEach((b,i)=>{line(c,65,b,715,b,C.line);path(c,points[i],colors[i],2.5);label(c,['Wave 1','Wave 2','Sum'][i],26,b-42,colors[i]);});break;}
 case 'refraction':{
 let x=380,y=230,a=rad(p.angle_deg),L=145;
 c.fillStyle='#173452';c.fillRect(0,y,W,H-y);line(c,40,y,720,y,C.blue,2);path(c,[[x,55],[x,405]],C.muted,1,[5,5]);
 arrow(c,x-L*Math.sin(a),y-L*Math.cos(a),L*Math.sin(a),L*Math.cos(a),C.orange);arrow(c,x,y,L*Math.sin(a),-L*Math.cos(a),C.pink);
 if(s.transmitted!==null){let b=rad(s.transmitted);arrow(c,x,y,L*Math.sin(b),L*Math.cos(b),C.green);}
 label(c,'n₁ = '+p.n1,28,76,C.ink,16);label(c,'n₂ = '+p.n2,28,268,C.ink,16);label(c,s.transmitted===null?'Total internal reflection':'θ₂ = '+fmt(s.transmitted)+'°',485,380,C.green,16);break;}
 case 'dc_circuit':{
 const resistor=(x,y,name)=>{block(c,x-46,y-15,92,30,C.orange,name);};
 const loops=p.parallel?[[[120,220],[120,100],[300,100],[600,100],[600,340],[120,340],[120,220]],[[120,220],[120,220],[600,220],[600,340],[120,340],[120,220]]]:[[[120,220],[120,110],[600,110],[600,340],[120,340],[120,220]]];
 loops.forEach((loop,j)=>{path(c,loop,C.muted,3);let I=p.parallel?(j?s.current2:s.current1):s.current;if(I>0){let lengths=loop.slice(1).map((q,i)=>Math.hypot(q[0]-loop[i][0],q[1]-loop[i][1])),sum=lengths.reduce((a,b)=>a+b,0);for(let k=0;k<8;k++){let d=(s.t*Math.min(180,35+I*15)+k*sum/8)%sum;let i=0;while(i<lengths.length-1&&d>=lengths[i])d-=lengths[i++];if(lengths[i])dot(c,loop[i][0]+(loop[i+1][0]-loop[i][0])*d/lengths[i],loop[i][1]+(loop[i+1][1]-loop[i][1])*d/lengths[i],4,C.green);}}});
 block(c,86,198,68,44,C.blue,p.voltage+' V');resistor(300,p.parallel?100:110,'R1 '+p.resistance1+'Ω');resistor(p.parallel?300:495,p.parallel?220:110,'R2 '+p.resistance2+'Ω');label(c,'I = '+fmt(s.current)+' A',260,395,C.green,17);break;}
 }
}
export function drawGraph(canvas,simulation,key,time=0){
 const height=canvas.dataset?.plotHeight==='440'?440:240;
 const c=prepare(canvas,760,height),spec=simulation.series.find(s=>s.key===key)||simulation.series[0],optics=simulation.scene.experiment==='refraction';
 let data=simulation.samples.map(s=>({x:optics?s.sweepAngle:s.t,y:optics?(spec.key==='transmitted'?s.sweepRefraction:s.sweepAngle):s[spec.key]})),values=data.map(d=>d.y).filter(Number.isFinite),min=Math.min(0,...values),max=Math.max(0,...values);
 if(max-min<1e-9){const offset=Math.max(1,Math.abs(max)*.1);min-=offset;max+=offset;}
 const X=60,Y=30,w=665,h=height-80,end=optics?89:simulation.duration||1,map=(x,y)=>[X+x/end*w,Y+(max-y)/(max-min)*h];
 for(let i=0;i<=4;i++){const y=Y+i*h/4;line(c,X,y,X+w,y,C.line,1);label(c,fmt(max-i*(max-min)/4),8,y+4);}
 for(let i=0;i<=5;i++){const x=X+i*w/5;line(c,x,Y,x,Y+h,C.line,1);label(c,fmt(i*end/5),x-8,Y+h+22);}
 label(c,spec.label+' ('+spec.unit+')',60,18,C.ink);label(c,optics?'Incident angle (°)':'Time (s)',620,height-8);
 path(c,data.map(q=>Number.isFinite(q.y)?map(q.x,q.y):null),C.blue,2.6);
 const cursor=optics?simulation.scene.parameters.angle_deg:time,cx=map(cursor,min)[0],state=simulation.at(time),value=state[spec.key];line(c,cx,Y,cx,Y+h,C.orange,1);if(Number.isFinite(value))dot(c,...map(cursor,value),4,C.orange);
}
