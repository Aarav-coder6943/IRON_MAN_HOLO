import * as THREE from 'three';
import { STATE } from '../core/state.js';
import { BUS } from '../core/bus.js';

const COLOR_MAP = {
  cyan: 0x38bdf8,
  blue: 0x60a5fa,
  white: 0xf8fafc,
  amber: 0xfbbf24,
  red: 0xf87171
};

function holoMaterial(color, opacity = 0.7) {
  return new THREE.MeshPhongMaterial({
    color: color,
    emissive: color,
    emissiveIntensity: 0.3,
    transparent: true,
    opacity: opacity,
    wireframe: false,
    side: THREE.DoubleSide,
    shininess: 80,
    specular: 0x4488aa
  });
}

function glowRing(radius, tube, color) {
  const geo = new THREE.TorusGeometry(radius, tube, 16, 48);
  const mat = new THREE.MeshBasicMaterial({
    color: color,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  return new THREE.Mesh(geo, mat);
}

function buildHead(color) {
  const group = new THREE.Group();
  group.name = 'head';

  // Main helmet
  const helmet = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.32, 0.30),
    holoMaterial(color)
  );
  helmet.position.y = 1.85;
  group.add(helmet);

  // Visor slit
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.06, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x88ddff, transparent: true, opacity: 0.9 })
  );
  visor.position.set(0, 1.87, 0.15);
  group.add(visor);

  // Faceplate lines
  const lineGeo = new THREE.BoxGeometry(0.27, 0.01, 0.01);
  const lineMat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.4 });
  for (let i = -1; i <= 1; i++) {
    const line = new THREE.Mesh(lineGeo, lineMat);
    line.position.set(0, 1.82 + i * 0.05, 0.151);
    group.add(line);
  }

  return group;
}

function buildTorso(color) {
  const group = new THREE.Group();
  group.name = 'torso';

  // Upper torso
  const upper = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.35, 0.30),
    holoMaterial(color)
  );
  upper.position.y = 1.52;
  group.add(upper);

  // Lower torso
  const lower = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.25, 0.28),
    holoMaterial(color)
  );
  lower.position.y = 1.22;
  group.add(lower);

  // Arc reactor
  const reactorOuter = new THREE.Mesh(
    new THREE.TorusGeometry(0.06, 0.012, 16, 32),
    new THREE.MeshBasicMaterial({
      color: 0x88ddff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  reactorOuter.position.set(0, 1.52, 0.155);
  reactorOuter.rotation.x = Math.PI / 2;
  group.add(reactorOuter);

  const reactorCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 16, 16),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  reactorCore.position.set(0, 1.52, 0.155);
  group.add(reactorCore);
  group._reactorCore = reactorCore;
  group._reactorOuter = reactorOuter;

  // Chest lines
  const chestLineGeo = new THREE.BoxGeometry(0.01, 0.3, 0.01);
  const chestLineMat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.3 });
  [-0.12, 0.12].forEach(xOff => {
    const ln = new THREE.Mesh(chestLineGeo, chestLineMat);
    ln.position.set(xOff, 1.52, 0.155);
    group.add(ln);
  });

  // Shoulder connections
  [-1, 1].forEach(side => {
    const joint = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 12, 12),
      holoMaterial(color, 0.5)
    );
    joint.position.set(side * 0.33, 1.65, 0);
    group.add(joint);
  });

  return group;
}

function buildArm(color, side) {
  const group = new THREE.Group();
  group.name = side === 1 ? 'arm_right' : 'arm_left';
  const sx = side;

  // Upper arm
  const upper = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.28, 0.12),
    holoMaterial(color)
  );
  upper.position.set(sx * 0.42, 1.45, 0);
  group.add(upper);

  // Elbow joint
  const elbow = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 12, 12),
    holoMaterial(color, 0.5)
  );
  elbow.position.set(sx * 0.42, 1.28, 0);
  group.add(elbow);

  // Forearm
  const forearm = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.26, 0.11),
    holoMaterial(color)
  );
  forearm.position.set(sx * 0.42, 1.12, 0);
  group.add(forearm);

  // Hand
  const hand = new THREE.Mesh(
    new THREE.BoxGeometry(0.10, 0.10, 0.12),
    holoMaterial(color)
  );
  hand.position.set(sx * 0.42, 0.96, 0);
  group.add(hand);

  // Repulsor glow on palm
  const repulsor = new THREE.Mesh(
    new THREE.SphereGeometry(0.025, 12, 12),
    new THREE.MeshBasicMaterial({
      color: 0x88ddff,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  repulsor.position.set(sx * 0.42, 0.96, 0.06);
  group.add(repulsor);
  if (side === 1) group._repulsorR = repulsor;
  else group._repulsorL = repulsor;

  return group;
}

function buildLeg(color, side) {
  const group = new THREE.Group();
  group.name = side === 1 ? 'leg_right' : 'leg_left';
  const sx = side;

  // Upper leg
  const upper = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.32, 0.14),
    holoMaterial(color)
  );
  upper.position.set(sx * 0.14, 0.85, 0);
  group.add(upper);

  // Knee joint
  const knee = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 12, 12),
    holoMaterial(color, 0.5)
  );
  knee.position.set(sx * 0.14, 0.66, 0);
  group.add(knee);

  // Lower leg
  const lower = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.30, 0.13),
    holoMaterial(color)
  );
  lower.position.set(sx * 0.14, 0.48, 0);
  group.add(lower);

  // Foot
  const foot = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.06, 0.20),
    holoMaterial(color)
  );
  foot.position.set(sx * 0.14, 0.30, 0.03);
  group.add(foot);

  return group;
}

export function buildArmorModel(colorHex) {
  const color = colorHex || COLOR_MAP[STATE.holoColor] || COLOR_MAP.cyan;
  const group = new THREE.Group();
  group.name = 'armor_model';

  group.add(buildHead(color));
  group.add(buildTorso(color));
  group.add(buildArm(color, 1));
  group.add(buildArm(color, -1));
  group.add(buildLeg(color, 1));
  group.add(buildLeg(color, -1));

  // Holographic ring base
  const baseRing = glowRing(0.6, 0.008, color);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.28;
  group.add(baseRing);
  group._baseRing = baseRing;

  // Second ring
  const ring2 = glowRing(0.45, 0.006, color);
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = 0.26;
  group.add(ring2);
  group._ring2 = ring2;

  // Vertical ring
  const ringV = glowRing(0.8, 0.006, color);
  ringV.position.y = 1.0;
  group.add(ringV);
  group._ringV = ringV;

  // Center the model
  group.position.y = -0.5;

  return group;
}

export function loadModel(colorKey) {
  const state = STATE;
  if (state.modelGroup) {
    state.scene.remove(state.modelGroup);
    disposeGroup(state.modelGroup);
  }

  const colorHex = COLOR_MAP[colorKey] || COLOR_MAP.cyan;
  const model = buildArmorModel(colorHex);
  state.scene.add(model);
  state.modelGroup = model;
  state.activeModel = { name: 'MARK 50', color: colorKey || 'cyan' };

  // Animate rings
  model._spinSpeed = 0.3;

  BUS.emit('model:loaded', { name: 'MARK 50', group: model });

  // Add component names for selection
  model.traverse(child => {
    if (child.name) child.userData.componentName = child.name;
  });

  return model;
}

function disposeGroup(group) {
  group.traverse(child => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
      else child.material.dispose();
    }
  });
}

export function updateModelColor(colorKey) {
  const colorHex = COLOR_MAP[colorKey] || COLOR_MAP.cyan;
  STATE.holoColor = colorKey;
  if (STATE.modelGroup) {
    STATE.modelGroup.traverse(child => {
      if (child.isMesh && child.material && !child.material.blending) {
        child.material.color.setHex(colorHex);
        child.material.emissive.setHex(colorHex);
      }
    });
  }
}

export function animateModel(time) {
  const model = STATE.modelGroup;
  if (!model) return;

  const t = time * 0.001;

  // Spin rings
  if (model._baseRing) model._baseRing.rotation.z = t * 0.3;
  if (model._ring2) model._ring2.rotation.z = -t * 0.5;
  if (model._ringV) model._ringV.rotation.y = t * 0.2;

  // Pulse reactor
  model.traverse(child => {
    if (child.name === 'torso') {
      if (child._reactorCore) {
        const pulse = 0.7 + Math.sin(t * 2) * 0.3;
        child._reactorCore.material.opacity = pulse;
        child._reactorCore.scale.setScalar(0.9 + Math.sin(t * 3) * 0.1);
      }
      if (child._reactorOuter) {
        child._reactorOuter.rotation.z = t * 0.5;
      }
    }
    // Pulse repulsors
    if (child._repulsorR) child._repulsorR.material.opacity = 0.5 + Math.sin(t * 2.5) * 0.3;
    if (child._repulsorL) child._repulsorL.material.opacity = 0.5 + Math.sin(t * 2.5 + 1) * 0.3;
  });

  // Gentle float
  model.position.y = -0.5 + Math.sin(t * 0.8) * 0.03;
}
