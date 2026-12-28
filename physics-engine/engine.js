import pulley from './simulations/pulley.js';
import projectile from './simulations/projectile.js';
import freeFall from './simulations/freeFall.js';
import inclinedPlane from './simulations/inclinedPlane.js';
import pendulum from './simulations/pendulum.js';
import spring from './simulations/spring.js';
import collision from './simulations/collision.js';
import circular from './simulations/circular.js';
import waves from './simulations/waves.js';
import optics from './simulations/optics.js';
import circuit from './simulations/circuit.js';
export const experiments = Object.freeze([pulley,projectile,freeFall,inclinedPlane,pendulum,spring,collision,circular,waves,optics,circuit]);
const registry = new Map(experiments.map(e=>[e.id,e]));
export function getExperiment(id){const e=registry.get(id);if(!e)throw new RangeError('Unsupported experiment: '+id);return e;}
export const defaultScene = id => ({schema_version:'1.0',experiment:id,parameters:Object.fromEntries(Object.entries(getExperiment(id).parameters).map(([k,f])=>[k,f.default]))});
const aliases={gravity_mps2:'gravity',mass_kg:'mass',mass1_kg:'mass1',mass2_kg:'mass2',length_m:'length',height_m:'height',initial_height_m:'height',friction_coefficient:'friction',speed_mps:'speed',radius_m:'radius',spring_constant_npm:'spring_constant',displacement_m:'displacement',velocity1_mps:'velocity1',velocity2_mps:'velocity2',coefficient_of_restitution:'restitution',initial_displacement_m:'displacement'};
export function normalizeScene(scene,{allowDefaults=false}={}){
 if(!scene||typeof scene!=='object')throw new TypeError('Provide a scene object.');
 if(scene.schema_version!=null&&scene.schema_version!=='1.0')throw new RangeError('Unsupported schema version.');
 const e=getExperiment(scene.experiment),p=scene.parameters??{},out={},defaults=[],warnings=[];
 if(typeof p!=='object'||Array.isArray(p))throw new TypeError('parameters must be an object');
 const normalized={};
 for(const [k,v] of Object.entries(p)){const key=Object.hasOwn(e.parameters,k)?k:aliases[k];if(key&&Object.hasOwn(e.parameters,key)){if(Object.hasOwn(normalized,key)&&normalized[key]!==v)throw new RangeError('Conflicting values for '+key);normalized[key]=v;}else if(k==='air_resistance'&&v===false){}else throw new RangeError('Unsupported parameter: '+k);}
 for(const [key,f] of Object.entries(e.parameters)){
 let value=normalized[key];
 if(value===undefined||value===null){if(!allowDefaults)throw new RangeError('Missing parameter: '+key);value=f.default;defaults.push(key);}
 if(typeof value!=='number'||!Number.isFinite(value)||value<f.min||value>f.max||(key==='parallel'&&!Number.isInteger(value)))throw new RangeError(key+' must be a number between '+f.min+' and '+f.max);
 out[key]=value;
 }
 if(defaults.length)warnings.push('Defaults applied: '+defaults.join(', ')+'; confirm before interpreting results.');
 return {schema_version:'1.0',experiment:e.id,parameters:out,defaults,warnings};
}
export function createSimulation(scene,options={}){
 const normalized=normalizeScene(scene,options),spec=getExperiment(normalized.experiment),model=spec.solve(normalized.parameters);
 if(!Number.isFinite(model.duration)||model.duration<0)throw new Error('Invalid duration');
 const at=t=>{if(!Number.isFinite(t))throw new RangeError('Invalid time');const time=Math.max(0,Math.min(model.duration,t));return {t:time,...model.at(time)};};
 const count=Math.max(1,Math.min(1200,Math.ceil(model.duration*60)));
 const samples=Array.from({length:count+1},(_,i)=>at(model.duration*i/count));
 return {scene:normalized,spec,duration:model.duration,summary:model.summary,assumptions:spec.assumptions,series:spec.series,at,samples};
}
export function simulate(scene,options={}){const {spec,at,...result}=createSimulation(scene,options);return result;}
