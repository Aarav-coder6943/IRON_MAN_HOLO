export const BUS = {
  _events: {},
  init() {},
  on(event, cb) {
    if (!this._events[event]) this._events[event] = [];
    this._events[event].push(cb);
  },
  off(event, cb) {
    if (!this._events[event]) return;
    this._events[event] = this._events[event].filter(f => f !== cb);
  },
  emit(event, data) {
    (this._events[event] || []).forEach(cb => {
      try { cb(data); } catch(e) { console.error('BUS emit error:', event, e); }
    });
  }
};
