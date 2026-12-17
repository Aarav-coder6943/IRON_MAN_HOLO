import { STATE } from '../core/state.js';
import { BUS } from '../core/bus.js';

// Gesture state machine
const GESTURE = {
  state: 'idle',
  prevPinch: false,
  prevGrab: false,
  pinchStartTime: 0,
  lastHandX: 0,
  lastHandY: 0,
  handCount: 0,
  twoHandDist: 0
};

export function initGestures() {
  BUS.on('hand:landmarks', processLandmarks);
}

function processLandmarks(data) {
  if (!data || !data.landmarks || data.landmarks.length === 0) {
    GESTURE.handCount = 0;
    STATE.gestureState = 'idle';
    return;
  }

  GESTURE.handCount = data.landmarks.length;
  const hand = data.landmarks[0];

  // Get key points
  const thumb = hand[4];
  const index = hand[8];
  const wrist = hand[0];
  const middle = hand[12];

  // Cursor position from index finger tip
  const cursorX = 1.0 - index.x; // mirror
  const cursorY = index.y;
  BUS.emit('hand:cursor', { x: cursorX, y: cursorY });

  // Pinch detection (thumb to index distance)
  const pinchDist = Math.hypot(thumb.x - index.x, thumb.y - index.y);
  const isPinching = pinchDist < 0.05;

  // Grab detection (all fingers close to palm)
  const palmCenter = { x: wrist.x, y: wrist.y };
  const fingers = [hand[8], hand[12], hand[16], hand[20]];
  const avgDist = fingers.reduce((sum, f) =>
    sum + Math.hypot(f.x - palmCenter.x, f.y - palmCenter.y), 0) / fingers.length;
  const isGrabbing = avgDist < 0.12;

  // Open hand detection (all fingers extended)
  const isOpen = avgDist > 0.18;

  // Two-hand zoom
  if (data.landmarks.length >= 2) {
    const hand2 = data.landmarks[1];
    const wrist2 = hand2[0];
    const dist = Math.hypot(wrist.x - wrist2.x, wrist.y - wrist2.y);
    if (GESTURE.twoHandDist > 0) {
      const delta = dist - GESTURE.twoHandDist;
      if (Math.abs(delta) > 0.005) {
        BUS.emit('scene:zoom', { delta: delta * 5 });
      }
    }
    GESTURE.twoHandDist = dist;
  } else {
    GESTURE.twoHandDist = 0;
  }

  // Gesture state transitions
  switch (GESTURE.state) {
    case 'idle':
      if (isPinching && !GESTURE.prevPinch) {
        GESTURE.state = 'pinch_start';
        GESTURE.pinchStartTime = Date.now();
      } else if (isGrabbing) {
        GESTURE.state = 'grab';
        GESTURE.lastHandX = cursorX;
        GESTURE.lastHandY = cursorY;
      } else if (isOpen) {
        GESTURE.state = 'open';
      }
      break;

    case 'pinch_start':
      if (!isPinching) {
        // Short pinch = select
        BUS.emit('hand:pinch');
        GESTURE.state = 'idle';
      } else if (Date.now() - GESTURE.pinchStartTime > 500) {
        // Long pinch = hold, could trigger radial menu
        GESTURE.state = 'hold';
      }
      break;

    case 'hold':
      if (!isPinching) {
        GESTURE.state = 'idle';
      }
      break;

    case 'grab':
      if (!isGrabbing) {
        GESTURE.state = 'idle';
      } else {
        const dx = cursorX - GESTURE.lastHandX;
        const dy = cursorY - GESTURE.lastHandY;
        if (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002) {
          BUS.emit('hand:grab', { dx: dx, dy: dy });
        }
        GESTURE.lastHandX = cursorX;
        GESTURE.lastHandY = cursorY;
      }
      break;

    case 'open':
      if (!isOpen) GESTURE.state = 'idle';
      break;
  }

  GESTURE.prevPinch = isPinching;
  GESTURE.prevGrab = isGrabbing;
  STATE.gestureState = GESTURE.state;
}
