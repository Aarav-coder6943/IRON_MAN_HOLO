import * as THREE from 'three';
import { STATE } from '../core/state.js';
import { BUS } from '../core/bus.js';

const MODES = {
  normal: { wireframe: false, opacity: 0.7, emissive: 0.3, fog: true },
  wireframe: { wireframe: true, opacity: 0.8, emissive: 0.5, fog: true },
  xray: { wireframe: false, opacity: 0.2, emissive: 0.8, fog: false },
  technical: { wireframe: false, opacity: 0.6, emissive: 0.4, fog: true, grid: true },
  blueprint: { wireframe: false, opacity: 0.5, emissive: 0.6, fog: false, grid: true },
  component: { wireframe: false, opacity: 0.7, emissive: 0.3, fog: true, highlight: true }
};

let blueprintGrid = null;

export function initModes() {
  BUS.on('mode:change', applyMode);
  applyMode(STATE.mode);
}

function applyMode(mode) {
  const cfg = MODES[mode] || MODES.normal;
  const model = STATE.modelGroup;
  if (!model) return;

  // Apply to all meshes
  model.traverse(child => {
    if (!child.isMesh) return;
    if (!child.material) return;
    // Skip special effects materials
    if (child.material.blending === THREE.AdditiveBlending) return;

    child.material.wireframe = cfg.wireframe;
    if (child.material.transparent) {
      child.material.opacity = cfg.opacity;
    }
    if (child.material.emissiveIntensity !== undefined) {
      child.material.emissiveIntensity = cfg.emissive;
    }
  });

  // Blueprint grid overlay
  if (cfg.grid && !blueprintGrid) {
    const gridHelper = new THREE.GridHelper(4, 20, 0x38bdf8, 0x1a3a5f);
    gridHelper.position.y = -0.5;
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = 0.3;
    gridHelper.name = 'blueprint_grid';
    STATE.scene.add(gridHelper);
    blueprintGrid = gridHelper;
  } else if (!cfg.grid && blueprintGrid) {
    STATE.scene.remove(blueprintGrid);
    blueprintGrid = null;
  }

  // Component mode highlights selected
  if (cfg.highlight && STATE.selectedComponent) {
    highlightComponent(STATE.selectedComponent, true);
  }

  STATE.emit('mode:applied', mode);
}

function highlightComponent(name, on) {
  const model = STATE.modelGroup;
  if (!model) return;
  model.traverse(child => {
    if (child.isMesh && child.name === name) {
      if (child.material && child.material.emissiveIntensity !== undefined) {
        child.material.emissiveIntensity = on ? 1.0 : MODES[STATE.mode].emissive;
      }
    }
  });
}

BUS.on('selection:change', (name) => {
  if (STATE.mode === 'component') {
    STATE.modelGroup && STATE.modelGroup.traverse(child => {
      if (child.isMesh && child.material && child.material.emissiveIntensity !== undefined && child.material.blending !== THREE.AdditiveBlending) {
        child.material.emissiveIntensity = MODES.component.emissive;
      }
    });
    if (name) highlightComponent(name, true);
  }
});
