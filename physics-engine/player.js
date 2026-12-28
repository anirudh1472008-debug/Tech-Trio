import {createSimulation} from './engine.js';
import {drawScene,drawGraph} from './renderers/canvas.js';
export function mountSimulation({canvas,graph=null,scene,onFrame=()=>{},graphKey,allowDefaults=false}){
 let sim=createSimulation(scene,{allowDefaults}),t=0,speed=1,playing=false,raf=0,last=null,key=graphKey||sim.series[0].key;
 function render(){drawScene(canvas,sim,t);if(graph)drawGraph(graph,sim,key,t);onFrame({time:t,duration:sim.duration,state:sim.at(t),playing,simulation:sim});}
 function tick(now){if(!playing)return;if(last!==null)t=Math.min(sim.duration,t+Math.min(.1,(now-last)/1000)*speed);last=now;if(t>=sim.duration)playing=false;render();if(playing)raf=requestAnimationFrame(tick);}
 function pause(){playing=false;cancelAnimationFrame(raf);last=null;render();}
 function play(){if(playing||sim.duration===0)return;if(t>=sim.duration)t=0;playing=true;last=null;render();raf=requestAnimationFrame(tick);}
 const api={play,pause,reset(){pause();t=0;render();},seek(time){if(!Number.isFinite(time))throw new RangeError('Invalid time');t=Math.max(0,Math.min(sim.duration,time));render();},setSpeed(v){if(!Number.isFinite(v)||v<=0||v>10)throw new RangeError('Speed must be >0 and <=10');speed=v;},setGraphKey(v){if(!sim.series.some(s=>s.key===v))throw new RangeError('Unknown graph');key=v;render();},setScene(next){const candidate=createSimulation(next,{allowDefaults});playing=false;cancelAnimationFrame(raf);last=null;sim=candidate;t=0;if(!sim.series.some(s=>s.key===key))key=sim.series[0].key;render();},getSimulation:()=>sim,destroy(){playing=false;cancelAnimationFrame(raf);}};
 render();return api;
}
