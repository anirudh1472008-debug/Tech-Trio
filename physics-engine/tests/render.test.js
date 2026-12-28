import test from 'node:test';
import assert from 'node:assert/strict';
import {experiments,defaultScene,createSimulation} from '../engine.js';
import {drawScene,drawGraph} from '../renderers/canvas.js';
import {mountSimulation} from '../player.js';
function fakeCanvas(){let calls=0;const context=new Proxy({}, {get(o,k){if(k in o)return o[k];return (...args)=>{for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a),'nonfinite canvas argument '+k);calls++;};}});return {width:0,height:0,getContext:()=>context,get calls(){return calls;}};}
for(const e of experiments)test('renderer and graphs: '+e.id,()=>{const sim=createSimulation(defaultScene(e.id)),canvas=fakeCanvas();for(const t of [0,sim.duration/2,sim.duration]){drawScene(canvas,sim,t);for(const s of sim.series)drawGraph(canvas,sim,s.key,t);}assert.ok(canvas.calls>100);});
test('player transports and deterministic updates',()=>{const canvas=fakeCanvas(),graph=fakeCanvas();let callbacks=[],last,idx=0;
globalThis.requestAnimationFrame=cb=>{callbacks.push(cb);return ++idx;};globalThis.cancelAnimationFrame=()=>{callbacks=[];};
const player=mountSimulation({canvas,graph,scene:defaultScene('pulley'),onFrame:x=>last=x});assert.equal(last.time,0);player.play();callbacks.shift()(0);callbacks.shift()(100);assert.equal(last.time,.1);player.pause();assert.equal(last.playing,false);player.seek(1);assert.equal(last.time,1);player.setSpeed(2);player.reset();assert.equal(last.time,0);player.setGraphKey('velocity');player.setScene(defaultScene('projectile'));assert.equal(last.simulation.scene.experiment,'projectile');assert.equal(last.time,0);player.destroy();});
