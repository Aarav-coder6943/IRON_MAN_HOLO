export const CONFIG = {
  apiBase: '',
  wsBase: '',
  init() {
    this.apiBase = location.origin;
    this.wsBase = location.origin;
  }
};
