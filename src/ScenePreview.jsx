import React, { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Grid, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

function Block({ position, color = '#c8ee95', size = [1, .7, .7], onClick }) {
  return <mesh position={position} castShadow onClick={onClick}>
    <boxGeometry args={size} /><meshStandardMaterial color={color} roughness={.35} metalness={.08} />
  </mesh>;
}
function Ball({ position, color = '#c8ee95', radius = .32, onClick }) {
  return <mesh position={position} castShadow onClick={onClick}>
    <sphereGeometry args={[radius, 32, 24]} /><meshStandardMaterial color={color} roughness={.28} metalness={.12} />
  </mesh>;
}
function Rod({ start, end, radius = .035, color = '#b4c7be' }) {
  const a = useMemo(() => new THREE.Vector3(...start), [start]);
  const b = useMemo(() => new THREE.Vector3(...end), [end]);
  const center = useMemo(() => a.clone().add(b).multiplyScalar(.5), [a, b]);
  const direction = useMemo(() => b.clone().sub(a), [a, b]);
  const rotation = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize()), [direction]);
  return <mesh position={center.toArray()} quaternion={rotation} castShadow><cylinderGeometry args={[radius, radius, direction.length(), 12]} /><meshStandardMaterial color={color} /></mesh>;
}
function Setup({ scene, onSelect }) {
  const kind = scene?.experiment ?? 'projectile';
  const select = (name) => (event) => { event.stopPropagation(); onSelect(name); };
  if (kind === 'projectile' || kind === 'free_fall') return <>
    <Ball position={kind === 'projectile' ? [-2, 1.45, 0] : [0, 2.4, 0]} onClick={select('Moving body')} />
    <mesh position={[-2.25, .34, 0]} receiveShadow><boxGeometry args={[.75,.68,.75]}/><meshStandardMaterial color="#678c88" /></mesh>
    {kind === 'projectile' && <Rod start={[-2,1.1,0]} end={[-1.3,1.65,0]} color="#d3edb0" />}
  </>;
  if (kind === 'inclined_plane') return <>
    <mesh rotation={[0,0,-.35]} position={[0, .8, 0]} receiveShadow><boxGeometry args={[4,.15,1.6]}/><meshStandardMaterial color="#62847d" roughness={.7}/></mesh>
    <Block position={[-.45,1.1,0]} onClick={select('Inclined block')} />
  </>;
  if (kind === 'pendulum') return <>
    <Rod start={[0,2.7,0]} end={[1,1.1,0]} radius={.025} />
    <Ball position={[1,1.1,0]} radius={.4} onClick={select('Pendulum mass')} />
    <Ball position={[0,2.7,0]} radius={.1} color="#98bcb2" />
  </>;
  if (kind === 'spring_mass') return <>
    <Block position={[-2,.62,0]} size={[.3,1.2,1.2]} color="#6f9290" onClick={select('Fixed wall')} />
    <Rod start={[-1.85,.75,0]} end={[.3,.75,0]} radius={.07} color="#9ccbb1" />
    <Block position={[.65,.5,0]} onClick={select('Spring mass')} />
  </>;
  if (kind === 'circular_motion') return <>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,.04,0]}><torusGeometry args={[1.7,.025,8,80]}/><meshStandardMaterial color="#739f91"/></mesh>
    <Rod start={[0,.7,0]} end={[1.6,.7,0]} radius={.025} /><Ball position={[1.6,.7,0]} onClick={select('Orbiting mass')}/>
  </>;
  if (kind === 'waves') return <>
    {Array.from({length:20},(_,i)=>{const x=-2+i*.2;return <Rod key={`a${i}`} start={[x,1.25+Math.sin(i*.5)*.32,0]} end={[x+.2,1.25+Math.sin((i+1)*.5)*.32,0]} radius={.025} color="#c8ee95"/>})}
    {Array.from({length:20},(_,i)=>{const x=-2+i*.2;return <Rod key={`b${i}`} start={[x,.6+Math.sin(i*.5+1)*.26,.25]} end={[x+.2,.6+Math.sin((i+1)*.5+1)*.26,.25]} radius={.025} color="#a6c6de"/>})}
  </>;
  if (kind === 'refraction') return <>
    <mesh position={[0,1.1,0]}><boxGeometry args={[4,.04,2]}/><meshStandardMaterial color="#6ea0a1" transparent opacity={.6}/></mesh>
    <Rod start={[-1.6,2.5,0]} end={[0,1.1,0]} radius={.035} color="#c8ee95"/>
    <Rod start={[0,1.1,0]} end={[.8,.25,0]} radius={.035} color="#a6c6de"/>
  </>;
  if (kind === 'dc_circuit') return <>
    <Rod start={[-1.8,.5,0]} end={[-1.8,1.8,0]}/><Rod start={[-1.8,1.8,0]} end={[1.8,1.8,0]}/><Rod start={[1.8,1.8,0]} end={[1.8,.5,0]}/><Rod start={[1.8,.5,0]} end={[-1.8,.5,0]}/>
    <Block position={[-1.8,1.1,0]} size={[.4,.8,.5]} color="#a6c6de" onClick={select('DC source')}/>
    <Block position={[-.6,1.8,0]} size={[.6,.4,.5]} onClick={select('Resistor 1')}/>
    <Block position={[.7,1.8,0]} size={[.6,.4,.5]} onClick={select('Resistor 2')}/>
  </>;
  if (kind === 'pulley') return <>
    <Ball position={[0,2.5,0]} radius={.34} color="#94b6ae" onClick={select('Pulley')} />
    <Rod start={[-.34,2.5,0]} end={[-.34,1.25,0]} /><Rod start={[.34,2.5,0]} end={[.34,1.55,0]} />
    <Block position={[-.34,.9,0]} size={[.65,.7,.65]} onClick={select('Mass 1')} /><Block position={[.34,1.25,0]} size={[.55,.6,.55]} color="#a6c6de" onClick={select('Mass 2')} />
  </>;
  return <><Block position={[-.9,.42,0]} onClick={select('Body 1')} />
    <Block position={[.9,.42,0]} color="#a6c6de" onClick={select('Body 2')} />
  </>;
}
export default function ScenePreview({ scene }) {
  const [selected, setSelected] = useState('');
  return <div className="viewer-shell"><div className="viewer-top"><div><strong>3D setup preview</strong><span>Drag to orbit · scroll to zoom · click an object</span></div><span className="preview-tag">Visual preview only</span></div>
    <div className="viewer-canvas"><Canvas shadows camera={{ position:[4.8,3.7,5.6], fov:45 }} gl={{ antialias:true }}>
      <color attach="background" args={['#102029']} /><ambientLight intensity={1.5}/><directionalLight position={[4,8,5]} intensity={2.3} castShadow shadow-mapSize={[1024,1024]}/>
      <Grid position={[0,-.015,0]} args={[10,10]} cellSize={.5} cellColor="#355b57" sectionColor="#577c68" fadeDistance={15} fadeStrength={1.5} infiniteGrid />
      <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.035,0]} receiveShadow><planeGeometry args={[200,200]}/><shadowMaterial transparent opacity={.15}/></mesh>
      <Setup scene={scene} onSelect={setSelected}/><ContactShadows position={[0,.005,0]} opacity={.35} blur={2.3} scale={9} far={5} />
      <OrbitControls makeDefault enableDamping minDistance={3} maxDistance={11} maxPolarAngle={Math.PI/2.02}/>
    </Canvas></div><div className="viewer-bottom"><span>{selected ? `${selected} selected` : 'Select an object to inspect the setup'}</span><span>Start simulation to explore motion</span></div></div>;
}
