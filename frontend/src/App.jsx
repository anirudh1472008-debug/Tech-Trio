import React, { useEffect, useMemo, useRef, useState } from 'react';
import ScenePreview from './ScenePreview.jsx';
import PhysicsDoodles from './PhysicsDoodles.jsx';
import { examples, labels, fieldLabels, fieldSpecs, prepareScene, validate } from '../scene.js';
import { toEngineScene } from './engineBridge.js';

function PopText({text}) {
  return (
    <span className="pop-text" aria-label={text}>
      {[...text].map((char,i)=>(
        <span className="pop-char" aria-hidden="true" style={{'--char-index':i}} key={i}>
          <span className="pop-main">{char===' '? '\u00a0':char}</span>
          <span className="pop-slice slice-top">{char}</span>
          <span className="pop-slice slice-middle">{char}</span>
          <span className="pop-slice slice-bottom">{char}</span>
        </span>
      ))}
    </span>
  );
}
const groupFor=key=>['gravity','friction','parallel','restitution','n1','n2'].includes(key)?'Environment & assumptions':['mass','mass1','mass2','resistance1','resistance2'].includes(key)?'Objects & loads':'Setup & motion';

function checkAllFieldRanges(kind, values) {
  const specs = fieldSpecs[kind];
  if (!specs) return [];
  const issues = [];
  for (const [key, spec] of Object.entries(specs)) {
    const raw = values[key];
    const unit = spec.unit ? ` ${spec.unit}` : '';
    if (raw === '' || raw === null || raw === undefined) {
      issues.push(`${labels[kind]}: ${spec.label} is missing. Enter a value between ${spec.min} and ${spec.max}${unit}.`);
      continue;
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      issues.push(`${labels[kind]}: ${spec.label} must be a valid number between ${spec.min} and ${spec.max}${unit}.`);
    } else if (num < spec.min || num > spec.max) {
      issues.push(`${labels[kind]}: ${spec.label} (${num}${unit}) is out of range. Allowed range is ${spec.min} to ${spec.max}${unit}.`);
    }
  }
  return issues;
}

export default function App(){
  const [kind,setKind]=useState('projectile');
  const [values,setValues]=useState({...examples.projectile});
  const [origins,setOrigins]=useState({});
  const [image,setImage]=useState(null);
  const [fileName,setFileName]=useState('');
  const [file,setFile]=useState(null);
  const [status,setStatus]=useState('Upload a sketch for Gemini, or enter your own values below.');
  const [loading,setLoading]=useState(false);
  const [uploadOpen,setUploadOpen]=useState(false);
  const [notes,setNotes]=useState([]);
  const [ready,setReady]=useState(false);
  const [json,setJson]=useState('');
  const [reviewStatus,setReviewStatus]=useState('Choose an experiment and enter values, or interpret a sketch.');
  const [alertModal,setAlertModal]=useState(null); // { title, message, details, tone: 'warning'|'error', showSample? }
  const fileRef=useRef(null);

  useEffect(()=>()=>{if(image)URL.revokeObjectURL(image)},[image]);

  const moveTo=id=>document.getElementById(id)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});

  function openWarning({ title, message, details = [], tone = 'warning', showSample = false }) {
    setAlertModal({ title, message, details: [...new Set(details.filter(Boolean))], tone, showSample });
  }

  function applyScene(raw,origin='Entered by you',extraNotes=[]){
    try{
      const {scene:next,origins:found,warnings:rangeWarnings=[]}=prepareScene(raw);
      const combinedNotes = [...new Set([...(rangeWarnings??[]),...(extraNotes??[])])];
      setKind(next.experiment);
      setValues(next.parameters);
      setOrigins(origin==='Read from sketch'?found:Object.fromEntries(Object.keys(next.parameters).map(key=>[key,origin])));
      setNotes(combinedNotes);
      setReady(true);
      setUploadOpen(false);
      setReviewStatus(origin==='Read from sketch'?'Sketch interpreted. Please confirm the experiment and every value.':'Scene loaded. Review and confirm its values.');
      moveTo('confirm');
      if (rangeWarnings.length > 0) {
        openWarning({
          title: 'Values Adjusted to Safe Limits',
          message: 'One or more values from your sketch were outside the simulator limits.',
          details: [...rangeWarnings, ...(extraNotes ?? [])],
          tone: 'warning',
          showSample: false,
        });
      }
      return true;
    }catch(error){
      setStatus(error.message);
      openWarning({
        title: 'Could Not Load Diagram',
        message: error.message,
        tone: 'error',
        showSample: true,
      });
      moveTo('confirm');
      return false;
    }
  }

  function loadImage(next){
    if(!next)return;
    if(!['image/png','image/jpeg','image/webp','image/gif'].includes(next.type)||next.size>10*1024*1024){
      const msg = 'Please choose a PNG, JPG, WEBP, or GIF image under 10 MB.';
      setStatus(msg);
      openWarning({ title: 'Invalid Image File', message: msg, tone: 'error', showSample: true });
      return;
    }
    setFile(next);
    setImage(URL.createObjectURL(next));
    setFileName(next.name);
    setStatus('Image ready. Select Interpret sketch to ask Gemini to identify the setup.');
  }

  async function interpret(){
    if(!file)return;
    setLoading(true);
    setStatus('Interpreting sketch…');
    try{
      const body=new FormData();
      body.append('image',file);
      body.append('experiment_hint','auto');
      const response=await fetch('/api/interpret',{method:'POST',body});
      let result;
      try{result=await response.json()}catch{throw Error('The interpretation service returned an unreadable response. Try again or use a sample scene.')}
      if(!response.ok||result.ok===false){
        const errCode = result.error?.code;
        const errMsg = result.error?.message||result.error||'Sketch interpretation failed. Try again or use a sample scene.';
        const title = errCode === 'UNSUPPORTED_EXPERIMENT'
          ? 'Unsupported Diagram Detected'
          : errCode === 'INVALID_IMAGE' || errCode === 'IMAGE_TOO_LARGE'
            ? 'Invalid or Oversized Image'
            : errCode === 'MODEL_RATE_LIMIT'
              ? 'API Rate Limit Reached'
              : 'Could Not Interpret Sketch';
        setStatus(errMsg);
        openWarning({ title, message: errMsg, tone: 'error', showSample: true });
        return;
      }
      const raw=result.scene??result;
      const warningsList = [...(raw.warnings??[]),...(result.warnings??[])];
      const uncertaintiesList = [...(raw.uncertainties??[])];
      const sourceNotesList = [...(raw.source_notes??[])];
      const success=applyScene(raw,'Read from sketch',[...warningsList,...uncertaintiesList,...sourceNotesList]);
      if(success){
        setStatus('Sketch interpreted. Review the proposed setup below.');
        const hasIssues = warningsList.length > 0 || uncertaintiesList.length > 0;
        if (hasIssues) {
          openWarning({
            title: warningsList.length > 0 ? 'Check Your Sketch Values' : 'Sketch Needs Quick Confirmation',
            message: warningsList.length > 0
              ? 'Some values from your sketch were out of range, missing, or need attention before running the simulation.'
              : 'This sketch was somewhat complex or unclear. Please review the highlighted items below before simulating.',
            details: [...warningsList, ...uncertaintiesList],
            tone: 'warning',
            showSample: false,
          });
        }
      }
    }catch(error){
      const msg = error.message.includes('fetch')?'Interpretation service is unavailable. Start the backend or try a sample scene.':error.message;
      setStatus(msg);
      openWarning({ title: 'Connection Issue', message: msg, tone: 'error', showSample: true });
    }finally{
      setLoading(false);
    }
  }

  function changeExperiment(next){
    setKind(next);
    setValues({...examples[next]});
    setReady(true);
    setOrigins({});
    setNotes(['Experiment changed by you. Check the new default values before confirming.']);
    setReviewStatus('Experiment changed. Review the default values before confirming.');
  }

  function startSimulation(){
    const rangeIssues = checkAllFieldRanges(kind, values);
    if (rangeIssues.length > 0) {
      setReviewStatus(`Cannot start simulation yet. ${rangeIssues[0]}`);
      openWarning({
        title: 'Parameter Out of Range',
        message: 'Fix the value(s) below so they stay within the simulator limits:',
        details: rangeIssues,
        tone: 'error',
        showSample: false,
      });
      return;
    }
    try{
      const parameters=Object.fromEntries(Object.entries(values).map(([key,value])=>[key,value===''?NaN:Number(value)]));
      const confirmed=validate({experiment:kind,parameters});
      const engineScene=toEngineScene(confirmed);
      sessionStorage.setItem('inkalive:confirmed-scene',JSON.stringify(engineScene));
      sessionStorage.setItem('inkalive:source-scene',JSON.stringify(confirmed));
      window.dispatchEvent(new CustomEvent('inkalive:scene-confirmed',{detail:{scene:structuredClone(confirmed),engineScene:structuredClone(engineScene)}}));
      window.location.assign('/physics-engine/index.html');
    }catch(error){
      setReviewStatus(`Cannot start this simulation yet. ${error.message}`);
      openWarning({
        title: 'Cannot Start Simulation',
        message: error.message,
        tone: 'error',
        showSample: false,
      });
    }
  }

  const fields=useMemo(()=>{
    let previous='';
    const specs = fieldSpecs[kind] || {};
    return Object.keys(examples[kind]).flatMap(key=>{
      const group=groupFor(key),items=[];
      if(group!==previous){items.push(<div className="field-group" key={`group-${key}`}>{group}</div>);previous=group}
      const [name,unit]=fieldLabels[kind][key];
      const spec = specs[key];
      const numVal = values[key] === '' ? NaN : Number(values[key]);
      const outOfRange = spec && Number.isFinite(numVal) && (numVal < spec.min || numVal > spec.max);
      items.push(
        <div className={`field${outOfRange?' field-invalid':''}`} key={key}>
          <label htmlFor={`field-${key}`}>{name}{spec ? <span className="range-pill">{spec.min}–{spec.max}{unit ? ` ${unit}` : ''}</span> : null}</label>
          <div className="input-wrap">
            <input
              id={`field-${key}`}
              type="number"
              step="any"
              min={spec?.min}
              max={spec?.max}
              value={values[key]}
              onChange={event=>{
                setValues(old=>({...old,[key]:event.target.value}));
                setReady(true);
                setOrigins(old=>({...old,[key]:'Entered by you'}));
                setReviewStatus('Values changed. Confirm the setup again.');
              }}
            />
            <span className="unit">{unit||'—'}</span>
          </div>
          <small className={outOfRange ? 'error-hint' : ''}>
            {outOfRange
              ? `Out of range! Allowed: ${spec.min} to ${spec.max}${unit ? ` ${unit}` : ''}`
              : (origins[key]??'Default · confirm value')}
          </small>
        </div>
      );
      return items;
    });
  },[kind,values,origins]);

  useEffect(()=>{
    const close=e=>{
      if(e.key==='Escape'){
        if(alertModal) setAlertModal(null);
        else setUploadOpen(false);
      }
    };
    window.addEventListener('keydown',close);
    document.body.style.overflow=(uploadOpen||alertModal)?'hidden':'';
    return()=>{window.removeEventListener('keydown',close);document.body.style.overflow=''};
  },[uploadOpen,alertModal]);

  useEffect(()=>{
    const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('is-visible');observer.unobserve(e.target)}}),{threshold:.1});
    document.querySelectorAll('[data-reveal]').forEach(e=>observer.observe(e));
    const scroll=()=>{
      const progress=Math.min(1,scrollY/(innerHeight*.8));
      document.documentElement.style.setProperty('--hero-scroll',progress);
      document.documentElement.style.setProperty('--particle-scroll',scrollY*.07+'px');
    };
    window.addEventListener('scroll',scroll,{passive:true});
    scroll();
    return()=>{observer.disconnect();window.removeEventListener('scroll',scroll)};
  },[]);
  useEffect(()=>{
    const fine=matchMedia('(hover: hover) and (pointer: fine)'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
    if(!fine.matches||reduced.matches)return;
    const hero=document.getElementById('hero'),stage=hero?.querySelector('.hero-stage'),layer=hero?.querySelector('.hero-doodles');
    if(!hero||!stage||!layer)return;
    let targetX=0,targetY=0,currentX=0,currentY=0,frame=0;
    const tick=()=>{
      currentX+=(targetX-currentX)*.08;
      currentY+=(targetY-currentY)*.08;
      layer.style.setProperty('--parallax-x',`${(-currentX*12).toFixed(2)}px`);
      layer.style.setProperty('--parallax-y',`${(-currentY*9).toFixed(2)}px`);
      frame=Math.abs(targetX-currentX)>.001||Math.abs(targetY-currentY)>.001?requestAnimationFrame(tick):0;
    };
    const queue=()=>{if(!frame)frame=requestAnimationFrame(tick)};
    const move=event=>{const rect=stage.getBoundingClientRect();targetX=((event.clientX-rect.left)/rect.width-.5)*2;targetY=((event.clientY-rect.top)/rect.height-.5)*2;queue()};
    const leave=()=>{targetX=0;targetY=0;queue()};
    hero.addEventListener('pointermove',move,{passive:true});
    hero.addEventListener('pointerleave',leave);
    return()=>{
      hero.removeEventListener('pointermove',move);
      hero.removeEventListener('pointerleave',leave);
      if(frame)cancelAnimationFrame(frame);
      layer.style.removeProperty('--parallax-x');
      layer.style.removeProperty('--parallax-y');
    };
  },[]);

  return <>
    <header className="topbar"><a className="brand" href="#hero" data-magnetic><span className="brand-mark">✳</span> InkAlive</a><span className="topbar-note">PHYSICS LAB</span></header>
    <main>
      <section className="hero" id="hero">
        <div className="hero-stage">
          <div className="hero-grid" aria-hidden="true"/>
          <div className="hero-glow" aria-hidden="true"/>
          <div className="hero-ring ring-one" aria-hidden="true"/>
          <div className="hero-ring ring-two" aria-hidden="true"/>
          <PhysicsDoodles/>
          <div className="hero-inner">
            <p className="hero-kicker">FROM SKETCH TO SIMULATION</p>
            <h1><PopText text="InkAlive"/></h1>
            <p className="hero-tagline">Sketch it. See the science come alive.</p>
            <div className="hero-actions">
              <button className="primary" data-magnetic onClick={()=>setUploadOpen(true)}>Upload your sketch ↗</button>
              <button className="secondary" data-magnetic onClick={()=>moveTo('confirm')}>Enter values manually ↓</button>
            </div>
          </div>
          <button className="scroll-cue" data-magnetic onClick={()=>moveTo('sketch')}>SCROLL TO EXPLORE <span>↓</span></button>
        </div>
      </section>
      <div className="content-zone">
        <div className="particles" aria-hidden="true">{Array.from({length:40},(_,i)=><span key={i} style={{'--x':`${(i*37)%100}%`,'--y':`${(i*71)%100}%`,'--d':`${i%9}s`,'--s':`${2+i%4}px`}}/>)}</div>
        <section className="flow-section" id="sketch" data-reveal>
          <div className="section-head"><span className="step">01 / FROM IDEA TO SETUP</span><div><h2><PopText text="Upload your sketch."/></h2><p>Give Gemini a drawing or photo. Review what it identifies.</p></div></div>
          <div className="sketch-grid">
            <div className="panel glass feature-card" data-reveal>
              <span className="feature-icon">✳</span>
              <div><small>START WITH AN IMAGE</small><h3>Bring your idea in.</h3><p>Upload a sketch and see what the model identifies.</p></div>
              <button className="primary" data-magnetic onClick={()=>setUploadOpen(true)}>{file?'View your sketch':'Upload a sketch'} ↗</button>
              {image&&<div className="mini-preview"><img src={image} alt="Uploaded sketch"/><span>{fileName}</span></div>}
            </div>
            <div className="panel glass feature-card" data-reveal>
              <span className="feature-icon orbit-icon">◉</span>
              <div><small>OR EXPLORE A SAMPLE</small><h3>No sketch yet?</h3><p>Load a projectile example, then change any value below.</p></div>
              <button className="secondary" data-magnetic onClick={()=>{applyScene({experiment:'projectile',parameters:examples.projectile},'Sample scene');setStatus('Sample scene loaded. It was not read from a sketch.')}}>Try sample scene ↗</button>
            </div>
          </div>
          <button className="phase-next" data-magnetic onClick={()=>moveTo('confirm')}>NEXT / CONFIRM SETUP <span>↓</span></button>
        </section>
        <section className="flow-section confirm-section" id="confirm" data-reveal>
          <div className="section-head"><span className="step">02 / MAKE IT YOURS</span><div><h2><PopText text="Confirm the setup."/></h2><p>Correct the identified experiment and values before continuing.</p></div></div>
          <div className="panel glass review">
            <div className="review-banner"><span className="banner-icon">◇</span><div><strong>{labels[kind]}</strong><p>{reviewStatus}</p></div></div>
            <label className="select-label" htmlFor="experiment">Experiment type</label>
            <select id="experiment" value={kind} onChange={event=>changeExperiment(event.target.value)}>{Object.keys(examples).map(name=><option key={name} value={name}>{labels[name]}</option>)}</select>
            <p className="hint origin-note">{reviewStatus==='Choose an experiment and enter values, or interpret a sketch.'?'You can start with these editable defaults or enter your own values. No sketch is required.':'Change this if the identified experiment is wrong.'}</p>
            {notes.length>0&&<div className="uncertainties"><strong>Needs confirmation</strong><ul>{notes.map((note,index)=><li key={index}>{note}</li>)}</ul></div>}
            <div className="fields">{fields}</div>
            {ready&&<details className="advanced scene-preview-toggle"><summary>Preview setup in 3D</summary><ScenePreview scene={{experiment:kind,parameters:values}}/></details>}
            <div className="button-row">
              <button className="secondary" onClick={()=>moveTo('sketch')}>Back to sketch</button>
              <button className="primary launch-button" data-magnetic onClick={startSimulation}>Start simulation ↗</button>
            </div>
          </div>
        </section>
        <footer>✳ InkAlive <span>FROM SKETCH TO SIMULATION</span></footer>
      </div>
    </main>

    {uploadOpen&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setUploadOpen(false)}}>
      <div className="upload-modal panel glass" role="dialog" aria-modal="true" aria-labelledby="upload-title">
        <div className="modal-head"><div><small>01 / YOUR STARTING POINT</small><h2 id="upload-title">Upload your sketch</h2><p>Gemini will interpret the setup, then you can confirm its details.</p></div><button className="close-button" data-magnetic aria-label="Close upload dialog" onClick={()=>setUploadOpen(false)}>×</button></div>
        <div className="upload" data-magnetic role="button" tabIndex={0} aria-label="Upload sketch image" onClick={()=>fileRef.current?.click()} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();fileRef.current?.click()}}} onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();loadImage(event.dataTransfer.files[0])}}>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={event=>loadImage(event.target.files[0])}/>
          <div className="upload-icon">↥</div>
          <strong>Drop a sketch here or click to browse</strong>
          <span>PNG, JPG, WEBP, GIF · up to 10 MB</span>
        </div>
        {image&&<div className="preview-wrap"><img src={image} alt="Uploaded physics sketch"/><div className="preview-info"><strong>{fileName}</strong><span>Image ready to interpret</span><div><button className="text-button" onClick={()=>fileRef.current?.click()}>Replace</button><button className="text-button" onClick={()=>{setImage(null);setFile(null);setFileName('');if(fileRef.current)fileRef.current.value='';setStatus('Image removed. Upload another sketch or try a sample scene.')}}>Remove</button></div></div></div>}
        <div className="upload-actions">
          <button className="primary" data-magnetic disabled={!file||loading} onClick={interpret}>{loading?'Interpreting…':'Interpret sketch'}</button>
        </div>
        <p className="hint" role="status">{status}</p>
        <details className="advanced"><summary>Advanced · paste scene JSON</summary><label htmlFor="jsonInput">Scene JSON</label><textarea id="jsonInput" spellCheck="false" value={json} onChange={event=>setJson(event.target.value)} placeholder='{"experiment":"projectile","parameters":{"initialVelocity":20,"angle":45,"initialHeight":0,"gravity":9.81}}'/><button className="secondary" data-magnetic onClick={()=>{try{const parsed=JSON.parse(json);applyScene(Array.isArray(parsed)?parsed[0]:parsed)}catch{setStatus('That JSON could not be read. Check its commas and brackets, then try again.')}}}>Load JSON</button></details>
      </div>
    </div>}

    {alertModal&&<div className="modal-backdrop alert-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setAlertModal(null)}}>
      <div className={`alert-modal panel glass alert-${alertModal.tone}`} role="alertdialog" aria-modal="true" aria-labelledby="alert-title">
        <div className="alert-head">
          <span className="alert-badge" aria-hidden="true">{alertModal.tone === 'error' ? '!' : '⚠'}</span>
          <div>
            <small>{alertModal.tone === 'error' ? 'ACTION REQUIRED' : 'SKETCH CAUTION'}</small>
            <h2 id="alert-title">{alertModal.title}</h2>
          </div>
          <button className="close-button" aria-label="Dismiss warning" onClick={()=>setAlertModal(null)}>×</button>
        </div>
        <p className="alert-message">{alertModal.message}</p>
        {alertModal.details?.length>0&&(
          <ul className="alert-list">
            {alertModal.details.map((item,idx)=><li key={idx}>{item}</li>)}
          </ul>
        )}
        <div className="alert-actions">
          {alertModal.showSample&&(
            <button className="secondary" onClick={()=>{setAlertModal(null);applyScene({experiment:'projectile',parameters:examples.projectile},'Sample scene');setStatus('Sample scene loaded. It was not read from a sketch.')}}>
              Try sample scene
            </button>
          )}
          <button className="primary" onClick={()=>setAlertModal(null)}>Got it</button>
        </div>
      </div>
    </div>}
  </>;
}
