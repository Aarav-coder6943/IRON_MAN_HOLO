import { STATE } from '../core/state.js';
import { BUS } from '../core/bus.js';

let scanLine = null;

export function initEffects() {
  // Create holographic scan line
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 4;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 4);
  grad.addColorStop(0, 'rgba(56,189,248,0)');
  grad.addColorStop(0.5, 'rgba(56,189,248,0.15)');
  grad.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1, 4);
  scanLine = canvas;
}

export function applyEffects(time) {
  const model = STATE.modelGroup;
  if (!model) return;

  const t = time * 0.001;

  // Subtle model breathing
  const breathe = 1.0 + Math.sin(t * 0.5) * 0.005;
  model.scale.set(breathe, breathe, breathe);

  // Highlight selected component with pulsing
  if (STATE.selectedComponent) {
    model.traverse(child => {
      if (child.isMesh && child.name === STATE.selectedComponent && child.material && child.material.emissiveIntensity !== undefined) {
        child.material.emissiveIntensity = 0.8 + Math.sin(t * 3) * 0.2;
      }
    });
  }

  // Hovered component outline glow
  if (STATE.hoveredComponent && STATE.hoveredComponent !== STATE.selectedComponent) {
    model.traverse(child => {
      if (child.isMesh && child.name === STATE.hoveredComponent && child.material && child.material.emissiveIntensity !== undefined) {
        child.material.emissiveIntensity = 0.6 + Math.sin(t * 4) * 0.1;
      }
    });
  }
}

export function colorToThree(colorName) {
  const map = {
    cyan: 0x38bdf8,
    blue: 0x60a5fa,
    white: 0xf8fafc,
    amber: 0xfbbf24,
    red: 0xf87171
  };
  return map[colorName] || 0x38bdf8;
}
