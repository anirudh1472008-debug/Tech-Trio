import React, { useEffect, useRef } from 'react';
import './magnetic-cursor.css';

/** Spring-driven cursor. Decorative only; pointer events still reach native controls. */
export function MagneticCursor({ children, magneticFactor = 0.55, blendMode = 'difference', cursorSize = 38 }) {
  const blobRef = useRef(null);
  const dotRef = useRef(null);

  useEffect(() => {
    const pointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!pointer.matches || reduced.matches) return;
    const blob = blobRef.current;
    const dot = dotRef.current;
    const root = document.documentElement;
    root.classList.add('custom-cursor-enabled');
    let x = -100, y = -100, vx = 0, vy = 0, mouseX = -100, mouseY = -100;
    let visible = false, pressed = false, magnetic = null, frame = 0;
    const hide = () => { visible = false; blob.classList.remove('is-visible', 'is-magnetic'); dot.classList.remove('is-visible'); };
    const nearest = (px, py) => {
      const candidates = document.querySelectorAll('[data-magnetic]');
      let best = null, bestDistance = 58;
      for (const element of candidates) {
        if (element.matches(':disabled,[aria-disabled="true"]')) continue;
        const rect = element.getBoundingClientRect();
        const dx = Math.max(rect.left - px, 0, px - rect.right);
        const dy = Math.max(rect.top - py, 0, py - rect.bottom);
        const distance = Math.hypot(dx, dy);
        if (distance < bestDistance) { bestDistance = distance; best = element; }
      }
      return best;
    };
    const move = event => {
      mouseX = event.clientX; mouseY = event.clientY;
      if (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable="true"]')) {
        magnetic = null; hide(); return;
      }
      magnetic = nearest(mouseX, mouseY);
      if (!visible) { x = mouseX; y = mouseY; vx = 0; vy = 0; visible = true; blob.classList.add('is-visible'); dot.classList.add('is-visible'); }
      blob.classList.toggle('is-magnetic', Boolean(magnetic));
      dot.classList.toggle('is-magnetic', Boolean(magnetic));
    };
    const burst = event => {
      if (!visible) return;
      pressed = true;
      blob.classList.add('is-pressed');
      for (let i = 0; i < 9; i++) {
        const particle = document.createElement('span');
        const angle = i * Math.PI * 2 / 9;
        const reach = 22 + (i % 3) * 8;
        particle.className = 'cursor-particle';
        particle.style.left = `${event.clientX}px`;
        particle.style.top = `${event.clientY}px`;
        particle.style.setProperty('--dx', `${Math.cos(angle) * reach}px`);
        particle.style.setProperty('--dy', `${Math.sin(angle) * reach}px`);
        document.body.appendChild(particle);
        particle.addEventListener('animationend', () => particle.remove(), { once: true });
      }
    };
    const release = () => { pressed = false; blob.classList.remove('is-pressed'); };
    const animate = () => {
      let targetX = mouseX, targetY = mouseY;
      if (magnetic?.isConnected) {
        const rect = magnetic.getBoundingClientRect();
        targetX += (rect.left + rect.width / 2 - mouseX) * magneticFactor;
        targetY += (rect.top + rect.height / 2 - mouseY) * magneticFactor;
      }
      const stiffness = magnetic ? 0.13 : 0.22;
      const damping = magnetic ? 0.76 : 0.68;
      vx = (vx + (targetX - x) * stiffness) * damping;
      vy = (vy + (targetY - y) * stiffness) * damping;
      x += vx; y += vy;
      const speed = Math.hypot(vx, vy);
      const stretch = Math.min(speed / 24, magnetic ? 0.7 : 0.42);
      const base = magnetic ? 1.2 : 1;
      const squash = pressed ? 0.78 : 1;
      const angle = Math.atan2(vy, vx) * 180 / Math.PI;
      blob.style.transform = `translate3d(${x - cursorSize / 2}px,${y - cursorSize / 2}px,0) rotate(${angle}deg) scale(${base * (1 + stretch) * squash},${base * (1 - stretch * 0.55) * squash})`;
      dot.style.transform = `translate3d(${mouseX - 3}px,${mouseY - 3}px,0)`;
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', burst, { passive: true });
    window.addEventListener('pointerup', release, { passive: true });
    window.addEventListener('blur', hide);
    document.addEventListener('pointerleave', hide);
    return () => {
      cancelAnimationFrame(frame);
      root.classList.remove('custom-cursor-enabled');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', burst);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('blur', hide);
      document.removeEventListener('pointerleave', hide);
      document.querySelectorAll('.cursor-particle').forEach(particle => particle.remove());
    };
  }, [magneticFactor, cursorSize]);

  return <>
    {children}
    <span ref={blobRef} className="magnetic-cursor" style={{ width: cursorSize, height: cursorSize, mixBlendMode: blendMode }} aria-hidden="true" />
    <span ref={dotRef} className="magnetic-cursor-dot" aria-hidden="true" />
  </>;
}
