import React from 'react';

const svgProps = {
  viewBox: '0 0 120 100',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true
};

function Doodle({ name, children }) {
  return <svg className={`doodle doodle-${name}`} data-reveal {...svgProps}>{children}</svg>;
}

export default function PhysicsDoodles() {
  return <div className="hero-doodles" aria-hidden="true">
    <Doodle name="pulley">
      <path d="M34 12h52" />
      <path d="M42 12l6-6M54 12l6-6M66 12l6-6M78 12l6-6" />
      <path d="M60 12v6" />
      <circle cx="60" cy="30" r="12" />
      <circle cx="60" cy="30" r="2" />
      <path d="M48 30v38M72 30v28" />
      <rect x="38" y="68" width="20" height="18" rx="2" />
      <rect x="62" y="58" width="20" height="16" rx="2" />
    </Doodle>
    <Doodle name="projectile">
      <path d="M8 82h104" />
      <path d="M14 78Q61.5 6 108 78" strokeDasharray="4 5" />
      <path d="M14 78l16-13" />
      <circle cx="61.5" cy="42" r="4" />
    </Doodle>
    <Doodle name="incline">
      <path d="M12 82h94" />
      <path d="M12 82V36l94 46" />
      <rect x="42.7" y="43.8" width="22" height="15" rx="2" transform="rotate(26 53.7 51.3)" />
      <path d="M94 82A12 12 0 0 0 95.2 76.7" />
    </Doodle>
    <Doodle name="pendulum">
      <path d="M38 12h44" />
      <circle cx="60" cy="12" r="2" />
      <path d="M60 14l24 54" />
      <path d="M36 76A68.3 68.3 0 0 0 84 76" strokeDasharray="3 5" />
      <circle cx="84" cy="76" r="8" />
    </Doodle>
    <Doodle name="waves">
      <path d="M8 52h100" />
      <path d="M104 48l6 4-6 4" />
      <path d="M10 52Q22 26 34 52T58 52T82 52T106 52" />
    </Doodle>
    <Doodle name="circuit">
      <path d="M22 24h22l4-8 6 16 6-16 6 16 6-16 4 8h22v52H22V46" />
      <path d="M22 24v16M14 40h16M18 46h8" />
    </Doodle>
  </div>;
}
