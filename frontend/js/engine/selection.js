import * as THREE from 'three';
import { STATE } from '../core/state.js';
import { BUS } from '../core/bus.js';

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

export function initSelection() {
  // Click to select
  STATE.on('scene:click', ({ x, y }) => {
    mouse.x = (x / window.innerWidth) * 2 - 1;
    mouse.y = -(y / window.innerHeight) * 2 + 1;

    if (!STATE.camera || !STATE.modelGroup) return;

    raycaster.setFromCamera(mouse, STATE.camera);
    const intersects = raycaster.intersectObjects(STATE.modelGroup.children, true);

    if (intersects.length > 0) {
      let hit = intersects[0].object;
      // Walk up to named group
      while (hit && !hit.userData.componentName && hit.parent !== STATE.modelGroup) {
        hit = hit.parent;
      }
      const name = hit?.userData?.componentName || hit?.name || null;
      if (name) {
        STATE.selectedComponent = name;
        STATE.emit('selection:change', name);
        BUS.emit('toast:show', { text: `Selected: ${name.toUpperCase()}`, duration: 2000 });
        // Send to backend
        BUS.emit('ws:send', { type: 'select', target: name });
      }
    } else {
      STATE.selectedComponent = null;
      STATE.emit('selection:change', null);
    }
  });

  // Hover detection
  document.addEventListener('mousemove', (e) => {
    if (!STATE.camera || !STATE.modelGroup) return;

    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, STATE.camera);
    const intersects = raycaster.intersectObjects(STATE.modelGroup.children, true);

    if (intersects.length > 0) {
      let hit = intersects[0].object;
      while (hit && !hit.userData.componentName && hit.parent !== STATE.modelGroup) {
        hit = hit.parent;
      }
      const name = hit?.userData?.componentName || hit?.name || null;
      if (name !== STATE.hoveredComponent) {
        STATE.hoveredComponent = name;
        STATE.emit('hover:change', name);
        document.body.style.cursor = name ? 'pointer' : 'default';
      }
    } else {
      if (STATE.hoveredComponent) {
        STATE.hoveredComponent = null;
        STATE.emit('hover:change', null);
        document.body.style.cursor = 'default';
      }
    }
  });
}
