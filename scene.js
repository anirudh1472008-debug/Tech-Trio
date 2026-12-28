export const examples = {
  projectile:{initialVelocity:20,angle:45,initialHeight:0,gravity:9.81},
  pulley:{mass1:5,mass2:3,gravity:9.81},
  inclined_plane:{mass:5,angle:30,frictionCoefficient:.2,initialVelocity:0,gravity:9.81},
  spring:{mass:2,springConstant:100,displacement:.2,initialVelocity:0,damping:.1},
  pendulum:{mass:2,length:2,initialAngle:30,gravity:9.81,damping:0},
  collision:{mass1:5,mass2:3,velocity1:10,velocity2:-5,restitution:1},
  free_fall:{height:50,mass:2,initialVelocity:0,gravity:9.81},
  circular_motion:{mass:2,radius:3,angularVelocity:2},
  horizontal_motion:{mass:5,appliedForce:20,frictionCoefficient:.2,initialVelocity:0,gravity:9.81},
  lever:{effortForce:100,effortArm:2,loadForce:50,loadArm:3},
  connected_blocks:{mass1:5,mass2:3,appliedForce:40,frictionCoefficient:.1,gravity:9.81},
  pulley_incline:{inclinedMass:5,hangingMass:3,angle:30,frictionCoefficient:.2,gravity:9.81}
};
export const labels={projectile:'Projectile motion',pulley:'Pulley',inclined_plane:'Inclined plane',spring:'Spring and mass',pendulum:'Pendulum',collision:'Collision',free_fall:'Free fall',circular_motion:'Circular motion',horizontal_motion:'Horizontal motion',lever:'Lever',connected_blocks:'Connected blocks',pulley_incline:'Pulley on an incline'};
export const fieldLabels={initialVelocity:['Initial velocity','m/s'],angle:['Angle','°'],initialHeight:['Initial height','m'],gravity:['Gravity','m/s²'],mass:['Mass','kg'],mass1:['Mass 1','kg'],mass2:['Mass 2','kg'],frictionCoefficient:['Friction coefficient',''],springConstant:['Spring constant','N/m'],displacement:['Initial displacement','m'],damping:['Damping','1/s'],length:['Length','m'],initialAngle:['Initial angle','°'],velocity1:['Velocity 1','m/s'],velocity2:['Velocity 2','m/s'],restitution:['Restitution',''],height:['Height','m'],radius:['Radius','m'],angularVelocity:['Angular velocity','rad/s'],appliedForce:['Applied force','N'],effortForce:['Effort force','N'],effortArm:['Effort arm','m'],loadForce:['Load force','N'],loadArm:['Load arm','m'],inclinedMass:['Inclined mass','kg'],hangingMass:['Hanging mass','kg']};
const positive=new Set(['gravity','mass','mass1','mass2','springConstant','length','radius','effortArm','loadArm','inclinedMass','hangingMass']);
const nonnegative=new Set(['initialHeight','height','frictionCoefficient','damping','restitution']);
export function validate(scene){
  if(!scene||typeof scene!=='object'||!Object.hasOwn(examples,scene.experiment))throw Error('Choose a supported experiment.');
  if(!scene.parameters||typeof scene.parameters!=='object')throw Error('The scene needs a parameters object.');
  const required=Object.keys(examples[scene.experiment]);
  for(const key of required){const value=scene.parameters[key];if(typeof value!=='number'||!Number.isFinite(value))throw Error(`${key} must be a finite number.`);if(positive.has(key)&&value<=0)throw Error(`${key} must be greater than zero.`);if(nonnegative.has(key)&&value<0)throw Error(`${key} cannot be negative.`)}
  if(scene.parameters.restitution>1)throw Error('Restitution must be between 0 and 1.');
  if(scene.parameters.angle!==undefined&&Math.abs(scene.parameters.angle)>90&&['inclined_plane','pulley_incline'].includes(scene.experiment))throw Error('Incline angle must be between -90° and 90°.');
  return {experiment:scene.experiment,parameters:Object.fromEntries(required.map(k=>[k,scene.parameters[k]]))};
}
