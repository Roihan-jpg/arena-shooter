import * as THREE from 'three';
import { Enemy } from './Enemy.js';

const WAVE_COUNTS   = [3, 5, 7, 10, 14, 18]; // enemies per wave
const WAVE_INTERVAL = 5;   // seconds between waves

export class EnemyManager {
  constructor(scene, physics, player, hud, level) {
    this.scene   = scene;
    this.physics = physics;
    this.player  = player;
    this.hud     = hud;
    this.level   = level;

    this.enemies = [];
    this.wave    = 0;
    this._waveTimer = WAVE_INTERVAL;
    this._spawning  = false;

    // Give weapon a reference back (set after weapon is constructed in main)
    // We patch this in EnemyManager since it's simpler
  }

  reset() {
    // Clear existing enemies
    for (const e of this.enemies) {
      if (!e.isDead) {
        this.scene.remove(e._group);
        this.physics.removeBody(e.body);
      }
    }
    this.enemies = [];
    this.wave    = 0;
    this._waveTimer = 2;
    this.hud.setWave(1);
  }

  update(dt) {
    // Update all enemies
    for (const e of this.enemies) e.update(dt);

    // Remove fully cleaned up enemies
    // (Enemy cleans its own scene objects after 3s death, we just prune refs)
    const alive = this.enemies.filter(e => !e.isDead);

    // Wave management
    this._waveTimer -= dt;
    if (alive.length === 0 && !this._spawning) {
      if (this._waveTimer <= 0) {
        this._nextWave();
      }
    }
  }

  _nextWave() {
    this.wave++;
    this.hud.setWave(this.wave);
    this._waveTimer = WAVE_INTERVAL;

    const count   = WAVE_COUNTS[Math.min(this.wave - 1, WAVE_COUNTS.length - 1)]
                    + Math.max(0, this.wave - WAVE_COUNTS.length) * 3;
    const spawns  = this.level.getSpawnPoints();

    this._spawning = true;
    let spawned = 0;

    const spawnNext = () => {
      if (spawned >= count) { this._spawning = false; return; }
      const sp = spawns[spawned % spawns.length].clone();
      // slight random offset
      sp.x += (Math.random() - 0.5) * 4;
      sp.z += (Math.random() - 0.5) * 4;
      sp.y  = 1;

      const e = new Enemy(this.scene, this.physics, this.player, this.hud, sp);
      e.onKilled = () => {};
      this.enemies.push(e);
      spawned++;
      setTimeout(spawnNext, 300);
    };
    spawnNext();
  }

  // Called by WeaponSystem for raycasting hit detection
  checkRayHit(origin, direction, maxDist) {
    let best = null;
    let bestT = maxDist;

    for (const e of this.enemies) {
      if (e.isDead) continue;
      const aabb = e.aabb;
      const hit  = this._rayVsAABB(origin, direction, aabb);
      if (hit && hit.t < bestT) {
        bestT = hit.t;
        best  = { enemy: e, point: hit.point, t: hit.t };
      }
    }
    return best;
  }

  _rayVsAABB(o, d, box) {
    let tmin = 0, tmax = Infinity;
    const axes = ['x','y','z'];

    for (const a of axes) {
      if (Math.abs(d[a]) < 1e-8) {
        if (o[a] < box.min[a] || o[a] > box.max[a]) return null;
      } else {
        const t1 = (box.min[a] - o[a]) / d[a];
        const t2 = (box.max[a] - o[a]) / d[a];
        tmin = Math.max(tmin, Math.min(t1, t2));
        tmax = Math.min(tmax, Math.max(t1, t2));
        if (tmin > tmax) return null;
      }
    }
    if (tmin < 0) return null;
    const point = new THREE.Vector3().copy(o).addScaledVector(d, tmin);
    return { t: tmin, point };
  }
}
