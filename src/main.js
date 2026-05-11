import * as THREE from 'three';
import { InputManager } from './systems/InputManager.js';
import { Player } from './entities/Player.js';
import { EnemyManager } from './entities/EnemyManager.js';
import { Level } from './systems/Level.js';
import { HUD } from './ui/HUD.js';
import { WeaponSystem } from './systems/WeaponSystem.js';
import { PhysicsWorld } from './systems/PhysicsWorld.js';

// ── Renderer ──────────────────────────────────────────────
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;

// ── Scene & Camera ────────────────────────────────────────
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a0f);
scene.fog = new THREE.FogExp2(0x0a0a0f, 0.025);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 300);

// ── Core Systems ──────────────────────────────────────────
const input      = new InputManager();
const physics    = new PhysicsWorld();
const level      = new Level(scene, physics);
const hud        = new HUD();
const player     = new Player(scene, camera, physics, input, hud);
const weapon     = new WeaponSystem(scene, camera, player, hud);
const enemies    = new EnemyManager(scene, physics, player, hud, level);

// Cross-wire: weapon needs enemy manager for hit detection
weapon.enemyManager = enemies;

// ── Game State ────────────────────────────────────────────
let gameRunning  = false;
let paused       = false;
let animFrameId  = null;

const clock = new THREE.Clock();

// ── Resize ────────────────────────────────────────────────
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ── Game Loop ─────────────────────────────────────────────
function gameLoop() {
  animFrameId = requestAnimationFrame(gameLoop);
  if (!gameRunning || paused) return;

  const dt = Math.min(clock.getDelta(), 0.05);

  physics.update(dt);
  player.update(dt);
  weapon.update(dt, input);
  enemies.update(dt);
  hud.update();

  renderer.render(scene, camera);
}

// ── Start / Stop ──────────────────────────────────────────
function startGame() {
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('gameover').classList.add('hidden');
  document.getElementById('crosshair').classList.add('active');

  // reset
  physics.reset();
  level.build();
  player.reset();
  weapon.reset();
  enemies.reset();
  hud.reset();

  gameRunning = true;
  paused = false;
  clock.start();
  if (!animFrameId) gameLoop();
}

function gameOver() {
  gameRunning = false;
  document.getElementById('crosshair').classList.remove('active');
  document.getElementById('gameover').classList.remove('hidden');
  document.getElementById('final-score').textContent =
    `KILLS: ${hud.kills}  ·  WAVE: ${hud.wave}`;
  input.unlock();
}

function togglePause() {
  if (!gameRunning) return;
  paused = !paused;
  document.getElementById('pause-menu').classList.toggle('hidden', !paused);
  if (paused) { input.unlock(); clock.stop(); }
  else { input.lock(); clock.start(); }
}

// ── UI Events ─────────────────────────────────────────────
document.getElementById('start-btn').addEventListener('click', () => {
  input.lock();
  startGame();
});
document.getElementById('restart-btn').addEventListener('click', () => {
  input.lock();
  startGame();
});
document.getElementById('resume-btn').addEventListener('click', () => {
  togglePause();
  input.lock();
});
document.addEventListener('keydown', e => {
  if (e.code === 'Escape' && gameRunning) togglePause();
});

// Pointer lock lost → pause
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && gameRunning && !paused) togglePause();
});

// Expose gameOver for player
player.onDeath = gameOver;

// ── Initial render pass ───────────────────────────────────
renderer.render(scene, camera);
