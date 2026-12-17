import { STATE } from './state.js';
import { BUS } from './bus.js';
import { WS_CLIENT } from './ws.js';

export function wireInteraction() {
  // Mouse moves update cursor position
  document.addEventListener('mousemove', (e) => {
    STATE.cursorNorm.x = e.clientX / window.innerWidth;
    STATE.cursorNorm.y = e.clientY / window.innerHeight;
    STATE.emit('cursor:move', STATE.cursorNorm);
  });

  // Click to select component
  document.addEventListener('click', (e) => {
    if (e.target.closest('#mode-bar') || e.target.closest('#palette-bar') || e.target.closest('#command-input') || e.target.closest('#boot')) return;
    STATE.emit('scene:click', { x: e.clientX, y: e.clientY, norm: { ...STATE.cursorNorm } });
  });

  // Double-click to deselect
  document.addEventListener('dblclick', () => {
    STATE.selectedComponent = null;
    STATE.emit('selection:change', null);
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if (key === 'c') toggleCommandInput();
    if (key === 'r') sendCommand('rotate');
    if (key === 'e') sendCommand('explode');
    if (key === 'f') sendCommand('focus');
    if (key === 'h') sendCommand('hand-toggle');
    if (key === 'v') sendCommand('voice-toggle');
    if (key === 'm') sendCommand('mode-next');
    if (key === 'escape') {
      STATE.selectedComponent = null;
      STATE.radialOpen = false;
      STATE.emit('selection:change', null);
      STATE.emit('radial:close');
    }
    if (key === ' ') {
      e.preventDefault();
      sendCommand('reset');
    }
  });

  // Hand tracking cursor updates
  BUS.on('hand:cursor', (pos) => {
    STATE.cursorNorm.x = pos.x;
    STATE.cursorNorm.y = pos.y;
  });

  BUS.on('hand:pinch', () => {
    STATE.emit('scene:click', {
      x: STATE.cursorNorm.x * window.innerWidth,
      y: STATE.cursorNorm.y * window.innerHeight,
      norm: { ...STATE.cursorNorm }
    });
  });

  BUS.on('hand:grab', (data) => {
    BUS.emit('scene:rotate', { dx: data.dx || 0, dy: data.dy || 0 });
  });

  // Mode chips
  document.querySelectorAll('#mode-bar .mode-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const mode = chip.dataset.mode;
      STATE.mode = mode;
      document.querySelectorAll('#mode-bar .mode-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      STATE.emit('mode:change', mode);
    });
  });

  // Palette chips
  document.querySelectorAll('#palette-bar .palette-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const color = chip.dataset.color;
      STATE.holoColor = color;
      document.querySelectorAll('#palette-bar .palette-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      STATE.emit('color:change', color);
    });
  });
}

function toggleCommandInput() {
  const el = document.getElementById('command-input');
  const visible = el.style.display === 'block';
  el.style.display = visible ? 'none' : 'block';
  if (!visible) {
    document.getElementById('cmd-text').focus();
  }
}

function sendCommand(action) {
  if (action === 'voice-toggle') {
    BUS.emit('voice:toggle');
    return;
  }
  if (action === 'hand-toggle') {
    BUS.emit('hand:toggle');
    return;
  }
  if (action === 'mode-next') {
    const modes = ['normal','wireframe','xray','technical','blueprint','component'];
    const idx = modes.indexOf(STATE.mode);
    STATE.mode = modes[(idx + 1) % modes.length];
    STATE.emit('mode:change', STATE.mode);
    document.querySelectorAll('#mode-bar .mode-chip').forEach(c => {
      c.classList.toggle('active', c.dataset.mode === STATE.mode);
    });
    return;
  }
  if (action === 'reset') {
    STATE.mode = 'normal';
    STATE.selectedComponent = null;
    STATE.hoveredComponent = null;
    STATE.emit('mode:change', 'normal');
    STATE.emit('selection:change', null);
    document.querySelectorAll('#mode-bar .mode-chip').forEach(c => c.classList.toggle('active', c.dataset.mode === 'normal'));
    return;
  }
  BUS.emit('scene:action', action);
}
