# InkAlive Physics Engine — Tech-Trio

Dependency-free JavaScript ES modules, built for the Member 3 workstream. The standalone lab is a test harness, not a replacement for Member 1's UI. No Gemini key, API, npm dependencies, or internet required. Node 24 is supported.

## Run from Tech-Trio root on Windows PowerShell

Extract the ZIP at the Tech-Trio root. It contains one top-level folder named `physics-engine`. If an earlier placeholder folder exists, merge/replace only that folder with the archive; do not overwrite teammates' frontend/backend.

```powershell
git status
git switch physics-engine
Expand-Archive -LiteralPath "$HOME\Downloads\InkAlive_Physics_Engine.zip" -DestinationPath . -Force
cd physics-engine
npm test
npm start
```

Open http://localhost:5174 in Chrome/Edge. Stop the server with Ctrl+C. If the port is occupied, use `$env:PORT=5175; npm start`. No npm install is needed. On Windows, if execution policy blocks npm.ps1, use `npm.cmd test` and `npm.cmd start`.

## Experiments (11)

| ID | Model | Limitation |
|---|---|---|
| pulley | Atwood machine | fixed ideal pulley, two hanging masses |
| projectile | ballistic motion | no drag, level ground |
| free_fall | gravity drop | downward initial velocity, no drag |
| inclined_plane | friction on a straight ramp | static and kinetic coefficient equal; released from rest |
| pendulum | harmonic small-angle | initial angle at most 15 degrees |
| spring_mass | ideal horizontal Hooke oscillator | no damping |
| collision | 1-D point-contact collision | instantaneous contact, no external force |
| circular_motion | uniform circular motion | fixed radius and speed |
| waves | two-wave superposition | same wavelength and frequency |
| refraction | planar Snell interface | geometric rays; graph is incident-angle sweep |
| dc_circuit | two resistors series or parallel | ideal source, ohmic resistors, steady state |

Physics equations, assumptions and related concepts appear in the lab. Calculations use SI units (angles explicitly in degrees). A single model produces animation samples, numerical outputs and plots. Every simulation has finite duration; playback speed changes wall-clock playback only. Visual objects (mass sizes, pulley size, ray length, etc.) are schematic; not all artwork is drawn to physical scale. Circuit dots are illustrative current direction, not electron drift measurements.

## Shared API contract

Share `contracts/experiments.json`, `contracts/scene.schema.json`, and `contracts/sample-scenes.json` with both teammates now. The backend should return a supported experiment ID and canonical parameter names. Each parameter has a unit/range/default. Do not guess missing values from an image: send null for uncertain values, present defaults for student confirmation, then submit a fully populated scene. Never ask Gemini to generate or execute code.

Example: `{"schema_version":"1.0","experiment":"pulley","parameters":{"mass1":5,"mass2":3,"gravity":9.81,"travel":2}}`

Backend may include other top-level fields (e.g. uncertainties, related concepts, original labels), but the engine only consumes schema_version, experiment, parameters. Unknown parameter keys are rejected (some common unit-suffixed aliases are accepted); unsupported experiment types are rejected. The confirmed scene JSON Schema describes canonical names only. A partially recognized scene is not a confirmed scene.

`normalizeScene(scene, {allowDefaults:true})` fills missing/null parameters and explicitly lists defaults and warnings. Use this only for an editable preview. Unrecognized parameters, invalid numbers and unsupported values fail validation. Default strict mode refuses missing values. The standalone import supports partial values and displays the default warning.

## React integration

Keep the physics-engine folder at the repo root. If your React bundler restricts cross-directory imports (or deployment copies only frontend), copy the engine modules into frontend/src/physics and adjust relative imports. Keep the module directories together. Do not copy the test harness UI into the final app unless needed.

Example component in `frontend/src/PhysicsLab.jsx` (adjust path for your actual folder structure):

```jsx
import {useEffect, useRef, useState} from 'react';
import {mountSimulation} from '../../physics-engine/player.js';

export default function PhysicsLab({scene}) {
  const canvas = useRef(null);
  const graph = useRef(null);
  const player = useRef(null);
  const [frame,setFrame] = useState(null);
  const [error,setError] = useState('');
  useEffect(() => {
    try {
      setError('');
      const instance = mountSimulation({
        canvas: canvas.current,
        graph: graph.current,
        scene, // confirmed canonical JSON, not the API response envelope
        onFrame: setFrame
      });
      player.current = instance;
      return () => {instance.destroy(); player.current=null;};
    } catch(e) { setError(e.message); setFrame(null); }
  }, [scene]); // parent should memoize scene rather than recreate it every render
  return <>
    {error && <p role="alert">{error}</p>}
    <canvas ref={canvas} style={{width:'100%',height:'auto'}} />
    <button onClick={() => player.current?.play()}>Play</button>
    <button onClick={() => player.current?.pause()}>Pause</button>
    <button onClick={() => player.current?.reset()}>Reset</button>
    {frame && <input type="range" min="0" max={frame.duration || 1}
      step=".01" value={frame.time}
      onChange={e => player.current?.seek(Number(e.target.value))} />}
    <canvas ref={graph} style={{width:'100%',height:'auto'}} />
    {frame?.simulation.summary.map(m => <p key={m.label}>
      {m.label}: {typeof m.value==='number' ? m.value.toFixed(3) : m.value ?? 'N/A'} {m.unit}
    </p>)}
  </>;
}
```

For parameter sliders use `getExperiment(scene.experiment).parameters` for min, max, step, default and label. On change, update the scene in React state (numeric values, not strings). This reruns locally without Gemini.

### Pure solver API (for custom frontend rendering)

```js
import {defaultScene, createSimulation, simulate, getExperiment, experiments} from './engine.js';
const scene=defaultScene('pulley');
const sim=createSimulation(scene);
console.log(sim.at(0.5), sim.summary, sim.samples);
const serializable=simulate(scene);
```

- `createSimulation(scene)` returns scene, duration, summary, assumptions, series, samples and `at(t)`.
- `simulate(scene)` returns the same data excluding methods and specification (JSON-safe).
- `summary` is an array of {label, unit, value}; null means not applicable, not zero.
- `series` is an array of {key,label,unit}; samples contain t and matching fields. Refraction graph uses sweepAngle/sweepRefraction; its incident/reflected sweep uses sweepAngle. A null transmitted value means total internal reflection.
- `mountSimulation` accepts canvas, optional graph, scene, onFrame, optional graphKey and allowDefaults. Returns play/pause/reset/seek/setSpeed/setGraphKey/setScene/getSimulation/destroy. Always destroy on unmount.
- `drawScene(canvas,sim,time)` and `drawGraph(canvas,sim,key,time)` can be imported from renderers/canvas.js.

### Git push (run at repo root after testing)
```powershell
# Stop npm start with Ctrl+C, then:
cd ..
git branch --show-current
git status
git add physics-engine
git commit -m "Implement InkAlive deterministic physics engine and simulation lab"
git push origin physics-engine
```
Open PR from physics-engine to main after teammates agree on contract. No changes outside physics-engine are required.

## Tests and scope
`npm test` runs Node's built-in test runner: analytical checks, parameter boundaries, deterministic samples, draw-call tests for all canvas renderers and graph series, and playback transport tests using mocked Canvas/animation frames. These do not replace a real Chrome/Edge visual smoke test. Open the local lab and check upload JSON import, sliders, play/pause, reset and plot selection before presentation. This is an educational supported-model library, not a general-purpose solver for arbitrary pulley arrangements, nonlinear mechanics, optical systems, or circuit diagrams. No simultaneous multi-model simulation is implemented.
