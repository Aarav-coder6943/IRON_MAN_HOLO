import { BUS } from '../core/bus.js';

let audioCtx = null;

export function initAudio() {
  // Create audio context on first user interaction
  const resume = () => {
    if (!audioCtx) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch(e) {}
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    document.removeEventListener('click', resume);
    document.removeEventListener('keydown', resume);
  };
  document.addEventListener('click', resume);
  document.addEventListener('keydown', resume);

  // Play sounds on events
  BUS.on('model:loaded', () => playTone(880, 0.08, 'sine'));
  BUS.on('selection:change', (name) => {
    if (name) playTone(660, 0.05, 'sine');
    else playTone(440, 0.05, 'sine');
  });
  BUS.on('mode:change', () => playTone(1100, 0.04, 'sine'));
}

function playTone(freq, duration, type) {
  if (!audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.value = 0.05;
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch(e) {}
}

export function playClick() {
  playTone(1200, 0.02, 'square');
}

export function playSelect() {
  playTone(880, 0.06, 'sine');
  setTimeout(() => playTone(1100, 0.06, 'sine'), 60);
}

export function playHover() {
  playTone(600, 0.03, 'sine');
}
