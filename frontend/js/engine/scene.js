import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STATE } from '../core/state.js';
import { BUS } from '../core/bus.js';

export function createScene() {
  const canvas = document.getElementById('glcanvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x0a0e17, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  STATE.renderer = renderer;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0a0e17, 0.035);
  STATE.scene = scene;

  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 1.5, 4);
  STATE.camera = camera;

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = true;
  controls.minDistance = 1.5;
  controls.maxDistance = 12;
  controls.target.set(0, 1, 0);
  controls.autoRotate = false;
  controls.autoRotateSpeed = 0.5;
  STATE.controls = controls;

  // Lighting
  const ambient = new THREE.AmbientLight(0x1a2a44, 0.6);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0x38bdf8, 0.8);
  keyLight.position.set(3, 5, 2);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x60a5fa, 0.3);
  fillLight.position.set(-2, 3, -1);
  scene.add(fillLight);

  const rimLight = new THREE.PointLight(0x38bdf8, 1.0, 10);
  rimLight.position.set(0, 2, -3);
  scene.add(rimLight);

  // Grid floor
  const gridHelper = new THREE.GridHelper(20, 40, 0x0f2a44, 0x0a1522);
  gridHelper.position.y = 0;
  scene.add(gridHelper);

  // Animated particles
  const particleCount = 300;
  const particleGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(particleCount * 3);
  const velocities = [];
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 10;
    positions[i * 3 + 1] = Math.random() * 5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 10;
    velocities.push({
      x: (Math.random() - 0.5) * 0.002,
      y: Math.random() * 0.005 + 0.002,
      z: (Math.random() - 0.5) * 0.002
    });
  }
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const particleMat = new THREE.PointsMaterial({
    color: 0x38bdf8,
    size: 0.03,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  particles._velocities = velocities;
  scene.add(particles);
  STATE.particles = particles;

  // Resize handler
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  return { scene, camera, renderer, controls, particles };
}

export function animateParticles() {
  const particles = STATE.particles;
  if (!particles) return;
  const pos = particles.geometry.attributes.position.array;
  const vel = particles._velocities;
  for (let i = 0; i < vel.length; i++) {
    pos[i * 3] += vel[i].x;
    pos[i * 3 + 1] += vel[i].y;
    pos[i * 3 + 2] += vel[i].z;
    if (pos[i * 3 + 1] > 5) {
      pos[i * 3] = (Math.random() - 0.5) * 10;
      pos[i * 3 + 1] = 0;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
    }
  }
  particles.geometry.attributes.position.needsUpdate = true;
}
