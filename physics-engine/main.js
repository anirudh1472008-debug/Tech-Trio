import {experiments,defaultScene,getExperiment,normalizeScene} from './engine.js';
import {mountSimulation} from './player.js';
const $=id=>document.getElementById(id),make=(tag,txt)=>{const el=document.createElement(tag);if(txt!==undefined)el.textContent=txt;return el;},fmt=v=>typeof v==='number'?Number(v.toFixed(3)).toString():v??'—';
let scene=defaultScene('pulley'),player=null;
for(const e of experiments){const opt=make('option',e.title);opt.value=e.id;$('experiment').append(opt);}
function controls(){const e=getExperiment(scene.experiment);$('experiment').value=e.id;$('title').textContent=e.title;$('description').textContent=e.description;$('formula').textContent=e.formula;$('domain').textContent=e.domain;$('graphHelp').textContent=e.id==='refraction'?'The marker tracks the selected incident angle.':'The marker tracks the current simulation time.';$('fields').replaceChildren();$('assumptions').replaceChildren(...e.assumptions.map(a=>make('li',a)));$('related').replaceChildren(...e.related.map(a=>make('span',a)));$('graphKey').replaceChildren(...e.series.map(s=>{let o=make('option',s.label);o.value=s.key;return o;}));
 for(const [key,f] of Object.entries(e.parameters)){
 const box=make('div');box.className='parameter';const lab=make('label',f.label);lab.htmlFor='number-'+key;const row=make('div');row.className='value-row';const range=make('input'),num=make('input');range.type='range';num.type='number';num.id='number-'+key;range.setAttribute('aria-label',f.label+' slider');for(const input of [range,num]){input.min=f.min;input.max=f.max;input.step=f.step;input.value=scene.parameters[key];}
 // Some defaults, e.g. g = 9.81, are not exact range steps; preserve numeric field.
 function update(value){const v=Number(value);if(value===''||!Number.isFinite(v)||v<f.min||v>f.max){$('error').textContent=f.label+' is outside its supported range.';return;}try{const next={...scene,parameters:{...scene.parameters,[key]:v}};player.setScene(next);scene=next;range.value=v;num.value=v;$('error').textContent='';refreshMetrics();syncJSON();}catch(err){$('error').textContent=err.message;}}
 range.addEventListener('input',()=>update(range.value));num.addEventListener('change',()=>update(num.value));row.append(range,num,make('span',f.unit));box.append(lab,row);$('fields').append(box);
 }
}
function syncJSON(){$('sceneJSON').value=JSON.stringify(scene,null,2);}
function refreshMetrics(){const result=player.getSimulation();$('metrics').replaceChildren(...result.summary.map(m=>{const d=make('div');d.className='metric';d.append(make('small',m.label),make('strong',fmt(m.value)),make('span',m.unit));return d;}));}
function onFrame({time,duration,state,playing,simulation}){$('play').textContent=playing?'❚❚ Pause':'▶ Play';$('timeline').max=duration||1;$('timeline').value=time;$('time').textContent=fmt(time)+' / '+fmt(duration)+' s';$('live').replaceChildren(...simulation.series.map(s=>{const d=make('span',s.label+': ');d.append(make('b',fmt(state[s.key])+' '+(s.unit||'')));return d;}));}
function load(next,{allowDefaults=false}={}){try{const normalized=normalizeScene(next,{allowDefaults});if(player)player.destroy();scene={schema_version:'1.0',experiment:normalized.experiment,parameters:normalized.parameters};controls();player=mountSimulation({canvas:$('scene'),graph:$('graph'),scene,onFrame});player.setSpeed(Number($('speed').value));refreshMetrics();syncJSON();$('error').textContent=normalized.warnings.join(' ');}catch(err){$('error').textContent=err.message;}}
$('experiment').onchange=()=>load(defaultScene($('experiment').value));$('defaults').onclick=()=>load(defaultScene(scene.experiment));$('play').onclick=()=>{$('play').textContent.includes('Pause')?player.pause():player.play();};$('reset').onclick=()=>player.reset();$('timeline').oninput=()=>player.seek(Number($('timeline').value));$('speed').onchange=()=>player.setSpeed(Number($('speed').value));$('graphKey').onchange=()=>player.setGraphKey($('graphKey').value);
$('import').onclick=()=>{try{load(JSON.parse($('sceneJSON').value),{allowDefaults:true});}catch(e){$('error').textContent=e.message;}};
$('export').onclick=async()=>{syncJSON();try{await navigator.clipboard.writeText($('sceneJSON').value);$('error').textContent='Scene copied.';}catch{$('sceneJSON').select();$('error').textContent='Select and copy the JSON manually.';}};
<<<<<<< HEAD
let initialScene=scene;
try{const saved=sessionStorage.getItem('inkalive:confirmed-scene');if(saved)initialScene=JSON.parse(saved);}catch{sessionStorage.removeItem('inkalive:confirmed-scene');}
load(initialScene);
=======
load(scene);
>>>>>>> 424f723f281a14d391514b96b38ddd0d5d5067a1
