import { STATE } from '../core/state.js';
import { BUS } from '../core/bus.js';

export function initHUD() {
  const fpsEl = document.getElementById('hud-fps');
  let lastTime = performance.now();
  let frames = 0;

  function updateFPS(time) {
    frames++;
    if (time - lastTime >= 1000) {
      if (fpsEl) fpsEl.textContent = 'FPS: ' + frames;
      frames = 0;
      lastTime = time;
    }
    requestAnimationFrame(updateFPS);
  }
  requestAnimationFrame(updateFPS);

  // Update mode display
  BUS.on('mode:change', (mode) => {
    showToast('Mode: ' + mode.toUpperCase());
  });

  // Update color display
  BUS.on('color:change', (color) => {
    showToast('Color: ' + color.toUpperCase());
  });
}

export function showToast(text, duration) {
  const container = document.getElementById('toasts');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = text;
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, duration || 2000);
}

// Wire bus toast events
BUS.on('toast:show', (data) => {
  showToast(data.text, data.duration);
});
