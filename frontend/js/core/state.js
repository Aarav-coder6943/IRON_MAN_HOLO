export const STATE = {
  tick: 0,
  lastTimestamp: 0,
  cursorNorm: { x: 0.5, y: 0.5 },
  debug: false,
  gestureState: 'idle',
  handMarkers: null,
  lastAILatency: null,
  radialOpen: false,
  radialAnchor: null,
  renderLoopActive: false,
  activeModel: null,
  selectedComponent: null,
  hoveredComponent: null,
  mode: 'normal',
  holoColor: 'cyan',
  scene: null,
  camera: null,
  renderer: null,
  modelGroup: null,
  controls: null,
  handData: null,
  voiceActive: false,
  _listeners: {},
  init() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'F3') {
        e.preventDefault();
        this.debug = !this.debug;
      }
    });
  },
  on(key, cb) {
    if (!this._listeners[key]) this._listeners[key] = [];
    this._listeners[key].push(cb);
  },
  emit(key, val) {
    (this._listeners[key] || []).forEach(cb => {
      try { cb(val); } catch(e) { console.error('STATE emit error:', key, e); }
    });
  }
};
