import { BUS } from '../core/bus.js';
import { STATE } from '../core/state.js';

let hands = null;
let camera = null;
let active = false;
let videoEl = null;
let animFrameId = null;

export async function initHandTracker() {
  const gestureHud = document.getElementById('hud-vision');

  try {
    // Dynamically load MediaPipe with a timeout so we don't block boot
    const loadPromise = import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14');
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('MediaPipe load timeout')), 5000)
    );
    const vision = await Promise.race([loadPromise, timeoutPromise]);
    const { HandLandmarker, FilesetResolver } = vision;

    const filesetResolver = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
    );

    hands = await HandLandmarker.createFromOptions(filesetResolver, {
      baseOptions: {
        modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
        delegate: 'GPU'
      },
      runningMode: 'VIDEO',
      numHands: 2
    });

    if (gestureHud) {
      gestureHud.textContent = 'VISION ONLINE';
      gestureHud.className = 'online';
    }

    console.log('Hand tracker initialized');
  } catch(e) {
    console.warn('MediaPipe hand tracking not available:', e.message);
    if (gestureHud) {
      gestureHud.textContent = 'VISION FALLBACK';
      gestureHud.className = 'offline';
    }
  }

  BUS.on('hand:toggle', () => {
    setHandTracking(!active);
  });
}

async function setHandTracking(enabled) {
  if (enabled && hands) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' }
      });

      videoEl = document.getElementById('vid-preview');
      if (videoEl) {
        videoEl.srcObject = stream;
        document.getElementById('video-preview').style.display = 'block';
      }

      active = true;
      detectLoop();
    } catch(e) {
      console.warn('Camera access denied:', e.message);
      BUS.emit('toast:show', { text: 'Camera access denied' });
    }
  } else {
    active = false;
    if (videoEl && videoEl.srcObject) {
      videoEl.srcObject.getTracks().forEach(t => t.stop());
      videoEl.srcObject = null;
    }
    document.getElementById('video-preview').style.display = 'none';
    if (animFrameId) cancelAnimationFrame(animFrameId);
  }
}

function detectLoop() {
  if (!active || !hands) return;

  if (videoEl && videoEl.readyState >= 2) {
    try {
      const results = hands.detectForVideo(videoEl, performance.now());
      if (results && results.landmarks && results.landmarks.length > 0) {
        BUS.emit('hand:landmarks', { landmarks: results.landmarks });
      }
    } catch(e) {}
  }

  animFrameId = requestAnimationFrame(detectLoop);
}
