import { STATE } from './core/state.js';
import { BUS } from './core/bus.js';
import { WS_CLIENT } from './core/ws.js';
import { CONFIG } from './core/config.js';
import { createScene, animateParticles } from './engine/scene.js';
import { loadModel, animateModel } from './engine/modelManager.js';
import { initModes } from './engine/modes.js';
import { initEffects, applyEffects } from './engine/effects.js';
import { initSelection } from './engine/selection.js';
import { initCursor } from './ui/cursor.js';
import { initHUD, showToast } from './ui/hud.js';
import { initRadial } from './ui/radial.js';
import { initAudio } from './ui/audio.js';
import { initLabels, updateLabels } from './ui/labels.js';
import { initVoice } from './voice/speech.js';
import { initGestures } from './vision/gestures.js';
import { initHandTracker } from './vision/handTracker.js';
import { wireInteraction } from './core/interaction.js';

window.__STARK_STATE = STATE;

CONFIG.init();
STATE.init();
BUS.init();

function bootSetStatus(msg) {
  var el = document.getElementById('boot-status');
  if (el) el.textContent = msg;
}

function bootSetOnline(key) {
  var dot = document.getElementById('dot-' + key);
  var item = document.getElementById('item-' + key);
  if (dot) dot.classList.add('online');
  if (item) item.classList.add('online');
  var lbl = item ? item.querySelector('.label') : null;
  if (lbl) lbl.textContent = 'ONLINE';
}

async function boot() {
  var bootEl = document.getElementById('boot');
  function delay(ms) { return new Promise(function(r) { setTimeout(r, ms); }); }

  bootSetStatus('Loading 3D engine...');
  await delay(100);

  // Stage 1: 3D Scene
  try {
    createScene();
    bootSetOnline('3d');
    bootSetStatus('3D engine ready');
    await delay(200);
  } catch(e) {
    console.error('Scene init failed:', e);
    bootSetStatus('3D engine FAILED: ' + e.message);
    await delay(1000);
  }

  // Stage 2: Model
  bootSetStatus('Building armor model...');
  await delay(50);
  try {
    loadModel('cyan');
    bootSetOnline('scene');
    bootSetStatus('Model loaded');
    await delay(200);
  } catch(e) {
    console.error('Model load failed:', e);
    bootSetStatus('Model FAILED: ' + e.message);
    await delay(1000);
  }

  // Stage 3: Engine modules
  bootSetStatus('Initializing engine...');
  await delay(50);
  try {
    initModes();
    initEffects();
    initSelection();
    bootSetStatus('Engine ready');
    await delay(150);
  } catch(e) {
    console.error('Engine init failed:', e);
    bootSetStatus('Engine FAILED: ' + e.message);
    await delay(1000);
  }

  // Stage 4: UI
  bootSetStatus('Loading UI...');
  await delay(50);
  try {
    initCursor();
    initHUD();
    initRadial();
    initAudio();
    initLabels();
    bootSetOnline('ai');
    bootSetStatus('UI ready');
    await delay(150);
  } catch(e) {
    console.error('UI init failed:', e);
    bootSetStatus('UI FAILED: ' + e.message);
    await delay(1000);
  }

  // Stage 5: Voice
  bootSetStatus('Initializing voice...');
  await delay(50);
  try {
    initVoice();
    bootSetOnline('voice');
    bootSetStatus('Voice ready');
    await delay(100);
  } catch(e) {
    console.warn('Voice init failed:', e);
    bootSetOnline('voice');
    bootSetStatus('Voice skipped');
  }

  // Stage 6: Hand tracking
  bootSetStatus('Loading hand tracking...');
  await delay(50);
  try {
    await initHandTracker();
    bootSetOnline('gesture');
    bootSetOnline('vision');
    bootSetStatus('Hand tracking ready');
    await delay(100);
  } catch(e) {
    console.warn('Hand tracking init failed:', e);
    bootSetOnline('gesture');
    bootSetOnline('vision');
    bootSetStatus('Hand tracking skipped');
  }

  // Stage 7: Backend
  bootSetStatus('Connecting to backend...');
  await delay(50);
  try {
    await WS_CLIENT.connect();
    bootSetStatus('Connected');
    await delay(100);
  } catch(e) {
    console.warn('Backend connection failed:', e);
    bootSetStatus('Backend offline, continuing...');
  }

  // Wire interaction
  wireInteraction();
  BUS.on('command:execute', executeCommand);
  BUS.on('scene:action', handleAction);
  BUS.on('ws:send', function(msg) { WS_CLIENT.send(msg); });

  // Boot complete — hide boot screen
  bootSetStatus('System ready');
  await delay(300);
  if (bootEl) bootEl.classList.add('hidden');
  showToast('STARK-HOLO ready', 3000);

  // Start render loop
  STATE.renderLoopActive = true;
  requestAnimationFrame(renderLoop);
}

function renderLoop(timestamp) {
  if (!STATE.renderLoopActive) return;
  requestAnimationFrame(renderLoop);
  STATE.tick++;

  if (STATE.controls) STATE.controls.update();
  animateModel(timestamp);
  animateParticles();
  applyEffects(timestamp);
  updateLabels();

  if (STATE.renderer && STATE.scene && STATE.camera) {
    STATE.renderer.render(STATE.scene, STATE.camera);
  }

  var dbg = document.getElementById('debug');
  if (dbg) {
    if (STATE.debug) {
      dbg.style.display = 'block';
      dbg.textContent = [
        'FPS: ' + Math.round(1000 / (timestamp - (STATE.lastTimestamp || timestamp))),
        'Mode: ' + STATE.mode,
        'Selected: ' + (STATE.selectedComponent || 'none'),
        'Hovered: ' + (STATE.hoveredComponent || 'none'),
        'Gesture: ' + STATE.gestureState,
        'Color: ' + STATE.holoColor,
        'WS: ' + (WS_CLIENT.isConnected ? 'connected' : 'disconnected'),
      ].join('\n');
    } else {
      dbg.style.display = 'none';
    }
  }
  STATE.lastTimestamp = timestamp;
}

function executeCommand(cmd) {
  if (!cmd) return;
  var action = cmd.action || cmd.type;
  var params = cmd.params || {};

  switch (action) {
    case 'ROTATE': handleAction('rotate'); break;
    case 'EXPLODE': handleAction('explode'); break;
    case 'ZOOM': handleAction('zoom'); break;
    case 'SELECT':
      STATE.selectedComponent = params.target || null;
      STATE.emit('selection:change', STATE.selectedComponent);
      break;
    case 'SET_MODE':
      STATE.mode = params.mode || 'normal';
      STATE.emit('mode:change', STATE.mode);
      document.querySelectorAll('#mode-bar .mode-chip').forEach(function(c) {
        c.classList.toggle('active', c.dataset.mode === STATE.mode);
      });
      break;
    case 'CHANGE_HOLOGRAM':
      STATE.holoColor = params.color || 'cyan';
      STATE.emit('color:change', STATE.holoColor);
      document.querySelectorAll('#palette-bar .palette-chip').forEach(function(c) {
        c.classList.toggle('active', c.dataset.color === STATE.holoColor);
      });
      break;
    case 'RESET_VIEW': handleAction('reset'); break;
    case 'SAY': showToast('AI: ' + (params.text || '')); break;
    case 'EXPLAIN': handleAction('explain'); break;
  }
}

function handleAction(action) {
  switch (action) {
    case 'rotate':
      if (STATE.controls) {
        STATE.controls.autoRotate = !STATE.controls.autoRotate;
        showToast(STATE.controls.autoRotate ? 'Auto-rotate ON' : 'Auto-rotate OFF');
      }
      break;
    case 'explode':
      if (STATE.modelGroup) {
        var exploding = STATE._exploded;
        STATE.modelGroup.traverse(function(child) {
          if (child.isMesh) {
            if (!child._origPos) child._origPos = child.position.clone();
            if (exploding) {
              child.position.copy(child._origPos);
            } else {
              child.position.x += (child.position.x) * 0.3;
              child.position.y += (child.position.y - 1.0) * 0.15;
              child.position.z += (child.position.z) * 0.3;
            }
          }
        });
        STATE._exploded = !exploding;
        showToast(STATE._exploded ? 'Exploded' : 'Assembled');
      }
      break;
    case 'focus':
      if (STATE.controls && STATE.camera) {
        STATE.controls.target.set(0, 1, 0);
        STATE.camera.position.set(0, 1.5, 3);
        showToast('Focus reset');
      }
      break;
    case 'wireframe':
      STATE.mode = STATE.mode === 'wireframe' ? 'normal' : 'wireframe';
      STATE.emit('mode:change', STATE.mode);
      document.querySelectorAll('#mode-bar .mode-chip').forEach(function(c) {
        c.classList.toggle('active', c.dataset.mode === STATE.mode);
      });
      break;
    case 'xray':
      STATE.mode = STATE.mode === 'xray' ? 'normal' : 'xray';
      STATE.emit('mode:change', STATE.mode);
      document.querySelectorAll('#mode-bar .mode-chip').forEach(function(c) {
        c.classList.toggle('active', c.dataset.mode === STATE.mode);
      });
      break;
    case 'reset':
      STATE.mode = 'normal';
      STATE.selectedComponent = null;
      STATE.hoveredComponent = null;
      STATE._exploded = false;
      STATE.emit('mode:change', 'normal');
      STATE.emit('selection:change', null);
      document.querySelectorAll('#mode-bar .mode-chip').forEach(function(c) {
        c.classList.toggle('active', c.dataset.mode === 'normal');
      });
      showToast('View reset');
      break;
    case 'explain':
      fetch('/api/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target_component: STATE.selectedComponent })
      }).then(function(r) { return r.json(); }).then(function(data) {
        if (data.spec) showToast('AI explanation loaded');
      }).catch(function() {});
      break;
  }
}

// Command input
var cmdInput = document.getElementById('cmd-text');
if (cmdInput) {
  cmdInput.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
      var text = cmdInput.value.trim();
      if (!text) return;
      cmdInput.value = '';
      document.getElementById('command-input').style.display = 'none';
      fetch('/api/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text })
      }).then(function(r) { return r.json(); }).then(function(data) {
        if (data.say) showToast('AI: ' + data.say);
        if (data.commands) data.commands.forEach(function(cmd) { executeCommand(cmd); });
      }).catch(function() { showToast('Command failed'); });
    }
    if (e.key === 'Escape') {
      document.getElementById('command-input').style.display = 'none';
    }
  });
}

// Start
boot().catch(function(err) {
  console.error('Boot failed:', err);
  bootSetStatus('Boot FAILED: ' + err.message);
});
