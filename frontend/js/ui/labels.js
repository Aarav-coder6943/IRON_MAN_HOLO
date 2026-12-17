import * as THREE from 'three';
import { STATE } from '../core/state.js';

const labelContainer = () => document.getElementById('labels');

export function initLabels() {
  // Labels will be updated each frame
}

export function updateLabels() {
  const container = labelContainer();
  if (!container || !STATE.modelGroup || !STATE.camera) return;

  // Get or create label elements for each named child
  const components = [];
  STATE.modelGroup.traverse(child => {
    if (child.isGroup && child.name && child.children.length > 0) {
      components.push(child);
    }
  });

  // Ensure we have label elements
  while (container.children.length < components.length) {
    const el = document.createElement('div');
    el.style.cssText = `
      position:absolute;
      pointer-events:none;
      font-size:0.6rem;
      color:var(--accent-cyan);
      background:rgba(10,14,23,0.7);
      border:1px solid rgba(56,189,248,0.3);
      border-radius:3px;
      padding:1px 4px;
      white-space:nowrap;
      transition:opacity 0.2s;
      opacity:0;
    `;
    container.appendChild(el);
  }

  // Update positions
  const vec = new THREE.Vector3();
  for (let i = 0; i < components.length; i++) {
    const comp = components[i];
    const el = container.children[i];
    const isSelected = STATE.selectedComponent === comp.name;
    const isHovered = STATE.hoveredComponent === comp.name;

    // Get world position of component
    comp.getWorldPosition(vec);
    vec.y += 0.2;

    // Project to screen
    vec.project(STATE.camera);
    const x = (vec.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-vec.y * 0.5 + 0.5) * window.innerHeight;

    // Check if in front of camera
    if (vec.z > 1) {
      el.style.opacity = '0';
      continue;
    }

    const show = isSelected || isHovered;
    el.style.opacity = show ? '1' : '0.4';
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.style.transform = 'translate(-50%, -100%)';
    el.textContent = comp.name.replace(/_/g, ' ').toUpperCase();

    if (isSelected) {
      el.style.color = 'var(--accent-amber)';
      el.style.borderColor = 'var(--accent-amber)';
    } else if (isHovered) {
      el.style.color = 'var(--accent-cyan)';
      el.style.borderColor = 'var(--accent-cyan)';
    } else {
      el.style.color = 'var(--muted)';
      el.style.borderColor = 'rgba(56,189,248,0.2)';
    }
  }

  // Hide extra labels
  for (let i = components.length; i < container.children.length; i++) {
    container.children[i].style.opacity = '0';
  }
}
