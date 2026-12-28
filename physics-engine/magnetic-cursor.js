const fine = matchMedia('(hover: hover) and (pointer: fine)');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
if (fine.matches && !reduce.matches) {
  document.documentElement.classList.add('engine-cursor');
  const blob = document.createElement('span'), dot = document.createElement('span');
  blob.className = 'engine-cursor-blob'; dot.className = 'engine-cursor-dot'; document.body.append(blob,dot);
  let x=-100,y=-100,vx=0,vy=0,mx=-100,my=-100,active=false,magnet=null;
  function targetAt(px,py){let best=null,nearest=52;for(const el of document.querySelectorAll('button,a,summary')){const r=el.getBoundingClientRect(),dx=Math.max(r.left-px,0,px-r.right),dy=Math.max(r.top-py,0,py-r.bottom),d=Math.hypot(dx,dy);if(d<nearest){best=el;nearest=d}}return best}
  window.addEventListener('pointermove',e=>{mx=e.clientX;my=e.clientY;magnet=targetAt(mx,my);if(!active){x=mx;y=my;active=true;blob.classList.add('visible');dot.classList.add('visible')}},{passive:true});
  document.addEventListener('pointerleave',()=>{active=false;blob.classList.remove('visible');dot.classList.remove('visible')});
  window.addEventListener('pointerdown',e=>{for(let i=0;i<8;i++){const p=document.createElement('span'),a=i*Math.PI/4;p.className='engine-cursor-particle';p.style.left=e.clientX+'px';p.style.top=e.clientY+'px';p.style.setProperty('--dx',Math.cos(a)*30+'px');p.style.setProperty('--dy',Math.sin(a)*30+'px');document.body.append(p);p.addEventListener('animationend',()=>p.remove(),{once:true})}},{passive:true});
  function frame(){let tx=mx,ty=my;if(magnet?.isConnected){const r=magnet.getBoundingClientRect();tx+=(r.left+r.width/2-mx)*.55;ty+=(r.top+r.height/2-my)*.55}vx=(vx+(tx-x)*.2)*.72;vy=(vy+(ty-y)*.2)*.72;x+=vx;y+=vy;const stretch=Math.min(Math.hypot(vx,vy)/25,.5);blob.style.transform=`translate3d(${x-19}px,${y-19}px,0) rotate(${Math.atan2(vy,vx)}rad) scale(${1+stretch},${1-stretch*.5})`;dot.style.transform=`translate3d(${mx-3}px,${my-3}px,0)`;requestAnimationFrame(frame)}requestAnimationFrame(frame);
}
