export const rad = d => d*Math.PI/180;
export const magnitude = (x,y) => Math.hypot(x,y);
export const field = (label,unit,min,max,step,value) => ({label,unit,min,max,step,default:value});
export const g = field('Gravity','m/s²',0.1,30,0.01,9.81);
export const mass = (label='Mass',value=2) => field(label,'kg',0.1,50,0.1,value);
export const metric = (label,unit,value) => ({label,unit,value});
export const series = (key,label,unit) => ({key,label,unit});
export const motion = [series('position','Displacement','m'),series('velocity','Velocity','m/s'),series('acceleration','Acceleration','m/s²')];
