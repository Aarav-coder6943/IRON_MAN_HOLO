import { STATE } from '../core/state.js';

export function initCursor() {
  const node = document.getElementById('cursor-node');
  const reticle = document.getElementById('cursor-reticle');
  if (!node || !reticle) return;

  let cursorVisible = false;

  STATE.on('cursor:move', (pos) => {
    const x = pos.x * window.innerWidth;
    const y = pos.y * window.innerHeight;
    node.style.left = x + 'px';
    node.style.top = y + 'px';
    reticle.style.left = x + 'px';
    reticle.style.top = y + 'px';
    if (!cursorVisible) {
      node.style.opacity = '1';
      reticle.style.opacity = '0.6';
      cursorVisible = true;
    }
  });

  STATE.on('hover:change', (name) => {
    if (name) {
      reticle.style.borderColor = 'var(--accent-amber)';
      node.style.background = 'var(--accent-amber)';
      node.style.boxShadow = '0 0 16px var(--accent-amber)';
      reticle.style.transform = 'translate(-50%,-50%) scale(1.3)';
    } else {
      reticle.style.borderColor = 'var(--accent-cyan)';
      node.style.background = 'var(--accent-cyan)';
      node.style.boxShadow = '0 0 12px var(--accent-cyan)';
      reticle.style.transform = 'translate(-50%,-50%) scale(1)';
    }
  });
}
