export const WS_CLIENT = {
  ws: null,
  isConnected: false,
  _connectPromise: null,

  connect() {
    if (this._connectPromise) return this._connectPromise;
    this._connectPromise = new Promise((resolve) => {
      try {
        const proto = location.protocol === 'https:' ? 'wss' : 'ws';
        this.ws = new WebSocket(`${proto}://${location.host}/ws/1`);
        this.ws.onopen = () => {
          this.isConnected = true;
          console.log('WS connected');
          resolve(true);
        };
        this.ws.onmessage = (e) => {
          try {
            const msg = JSON.parse(e.data);
            this._onMessage(msg);
          } catch(err) {}
        };
        this.ws.onclose = () => {
          this.isConnected = false;
          console.log('WS disconnected');
        };
        this.ws.onerror = () => {
          this.isConnected = false;
          console.warn('WS error, proceeding without backend');
          resolve(false);
        };
      } catch(e) {
        console.warn('WS connection failed:', e);
        resolve(false);
      }
      setTimeout(() => resolve(this.isConnected), 3000);
    });
    return this._connectPromise;
  },

  _onMessage(msg) {
    if (msg.type === 'boot:status' && msg.data) {
      const data = msg.data;
      ['ai','vision','voice','3d','gesture','scene'].forEach(k => {
        const dot = document.getElementById('dot-' + k);
        const item = document.getElementById('item-' + k);
        if (dot && data[k]) {
          dot.classList.add('online');
          if (item) item.classList.add('online');
          const lbl = item ? item.querySelector('.label') : null;
          if (lbl) lbl.textContent = 'ONLINE';
        }
      });
    }
    if (msg.type === 'init' && msg.context) {
      const { STATE } = require_lazy();
      if (STATE) {
        STATE.activeModel = msg.context.active_model;
        STATE.selectedComponent = msg.context.selected;
        STATE.mode = msg.context.mode || 'normal';
        STATE.holoColor = msg.context.holo_color || 'cyan';
      }
    }
  },

  send(data) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }
};

function require_lazy() {
  try {
    return { STATE: window.__STARK_STATE };
  } catch(e) {
    return {};
  }
}
