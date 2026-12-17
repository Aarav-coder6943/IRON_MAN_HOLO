import { STATE } from '../core/state.js';
import { BUS } from '../core/bus.js';

const MENU_ITEMS = [
  { label: 'Rotate', icon: 'R', action: 'rotate' },
  { label: 'Explode', icon: 'E', action: 'explode' },
  { label: 'Wireframe', icon: 'W', action: 'wireframe' },
  { label: 'X-Ray', icon: 'X', action: 'xray' },
  { label: 'Focus', icon: 'F', action: 'focus' },
  { label: 'Reset', icon: 'Z', action: 'reset' },
];

export function initRadial() {
  const root = document.getElementById('radial-root');
  if (!root) return;

  // Build radial menu DOM
  root.innerHTML = '';
  const cx = 0, cy = 0, radius = 70;
  MENU_ITEMS.forEach((item, i) => {
    const angle = (i / MENU_ITEMS.length) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;

    const btn = document.createElement('div');
    btn.style.cssText = `
      position:absolute;
      left:${x}px;top:${y}px;
      width:40px;height:40px;
      margin-left:-20px;margin-top:-20px;
      border-radius:50%;
      background:rgba(10,14,23,0.85);
      border:1px solid var(--border);
      display:flex;align-items:center;justify-content:center;
      font-size:0.7rem;color:var(--muted);
      cursor:pointer;pointer-events:auto;
      transition:background 0.2s;
    `;
    btn.textContent = item.icon;
    btn.title = item.label;
    btn.addEventListener('mouseenter', () => {
      btn.style.background = 'rgba(56,189,248,0.3)';
      btn.style.color = 'var(--accent-cyan)';
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.background = 'rgba(10,14,23,0.85)';
      btn.style.color = 'var(--muted)';
    });
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      BUS.emit('scene:action', item.action);
      closeRadial();
    });
    root.appendChild(btn);
  });

  // Close on click outside
  document.addEventListener('click', () => closeRadial());

  // Toggle with right-click or long-press
  document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (STATE.radialOpen) {
      closeRadial();
    } else {
      openRadial(e.clientX, e.clientY);
    }
  });

  BUS.on('radial:close', closeRadial);
}

function openRadial(x, y) {
  const root = document.getElementById('radial-root');
  if (!root) return;
  root.style.display = 'block';
  root.style.left = x + 'px';
  root.style.top = y + 'px';
  STATE.radialOpen = true;
}

function closeRadial() {
  const root = document.getElementById('radial-root');
  if (root) root.style.display = 'none';
  STATE.radialOpen = false;
}
