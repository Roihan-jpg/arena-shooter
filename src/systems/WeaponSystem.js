import * as THREE from 'three';

const WEAPON_CONFIG = {
  damage:       25,
  fireRate:     0.1,       // seconds between shots
  reloadTime:   1.8,
  magSize:      30,
  reserveMax:   90,
  spread:       0.015,
  range:        120,
  auto:         true,
};

const MAT_BULLET_TRAIL = new THREE.MeshBasicMaterial({ color: 0xffee44, transparent: true, opacity: 0.7 });
const MAT_MUZZLE       = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true });
const MAT_IMPACT       = new THREE.MeshBasicMaterial({ color: 0xff8800, transparent: true });

export class WeaponSystem {
  constructor(scene, camera, player, hud) {
    this.scene   = scene;
    this.camera  = camera;
    this.player  = player;
    this.hud     = hud;

    this.ammo    = WEAPON_CONFIG.magSize;
    this.reserve = WEAPON_CONFIG.reserveMax;
    this.isReloading = false;
    this._fireCooldown = 0;
    this._reloadTimer  = 0;

    this._effects = [];   // active visual effects

    // Weapon mesh (simple box gun)
    this._buildGunMesh();

    // Raycaster
    this._ray    = new THREE.Raycaster();
    this._center = new THREE.Vector2(0, 0);

    // Enemy manager reference (set externally)
    this.enemyManager = null;
  }

  reset() {
    this.ammo    = WEAPON_CONFIG.magSize;
    this.reserve = WEAPON_CONFIG.reserveMax;
    this.isReloading = false;
    this._fireCooldown = 0;
    this._reloadTimer  = 0;
    this.hud.setAmmo(this.ammo, this.reserve);
    document.getElementById('reload-text').style.display = 'none';
  }

  _buildGunMesh() {
    // Gun body
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.08, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x222233, roughness: 0.3, metalness: 0.8 })
    );
    // Barrel
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.018, 0.25, 8),
      new THREE.MeshStandardMaterial({ color: 0x111122, roughness: 0.2, metalness: 1 })
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.01, -0.28);

    // Grip
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.12, 0.07),
      new THREE.MeshStandardMaterial({ color: 0x1a1a2e, roughness: 0.8 })
    );
    grip.position.set(0, -0.09, 0.06);

    this._gunGroup = new THREE.Group();
    this._gunGroup.add(body, barrel, grip);
    this._gunGroup.position.set(0.18, -0.14, -0.28);

    this._muzzlePoint = new THREE.Object3D();
    this._muzzlePoint.position.set(0, 0.01, -0.42);
    this._gunGroup.add(this._muzzlePoint);

    this.camera.add(this._gunGroup);
    this.scene.add(this.camera); // ensure camera is in scene graph
  }

  update(dt, input) {
    this._fireCooldown -= dt;
    this._updateEffects(dt);
    this._animateGun(dt);

    if (this.isReloading) {
      this._reloadTimer -= dt;
      if (this._reloadTimer <= 0) this._finishReload();
      return;
    }

    const shooting = WEAPON_CONFIG.auto ? input.mouse1 : input.consumeMouseDown();

    if (shooting && this._fireCooldown <= 0) {
      if (this.ammo > 0) this._fire();
      else if (this.reserve > 0) this._startReload();
    }

    if (input.isDown('KeyR') && !this.isReloading && this.ammo < WEAPON_CONFIG.magSize && this.reserve > 0) {
      this._startReload();
    }
  }

  _fire() {
    this.ammo--;
    this._fireCooldown = WEAPON_CONFIG.fireRate;
    this.hud.setAmmo(this.ammo, this.reserve);

    // Raycasting
    const spread = WEAPON_CONFIG.spread;
    const dir = new THREE.Vector3(
      (Math.random() - 0.5) * spread,
      (Math.random() - 0.5) * spread,
      -1
    ).normalize();
    dir.applyQuaternion(this.camera.quaternion);

    const origin = this.camera.position.clone();
    this._ray.set(origin, dir);

    // Check enemies first
    const hitEnemy = this.enemyManager?.checkRayHit(origin, dir, WEAPON_CONFIG.range);
    if (hitEnemy) {
      hitEnemy.enemy.takeDamage(WEAPON_CONFIG.damage);
      this._spawnImpact(hitEnemy.point, true);
      this._spawnTrail(this._getMuzzleWorldPos(), hitEnemy.point);
    } else {
      // world hit
      const worldHit = this.player.physics.raycast(origin, dir, WEAPON_CONFIG.range);
      const endPt = worldHit.hit
        ? worldHit.point.clone()
        : origin.clone().addScaledVector(dir, WEAPON_CONFIG.range);
      this._spawnImpact(endPt, false);
      this._spawnTrail(this._getMuzzleWorldPos(), endPt);
    }

    this._spawnMuzzleFlash();
    this._kickGun();
  }

  _getMuzzleWorldPos() {
    const v = new THREE.Vector3();
    this._muzzlePoint.getWorldPosition(v);
    return v;
  }

  _spawnTrail(from, to) {
    const dir = to.clone().sub(from);
    const len = dir.length();
    const mid = from.clone().addScaledVector(dir.clone().normalize(), len / 2);

    const geo  = new THREE.CylinderGeometry(0.008, 0.008, Math.min(len, 50), 4);
    const mesh = new THREE.Mesh(geo, MAT_BULLET_TRAIL.clone());
    mesh.position.copy(mid);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    this.scene.add(mesh);
    this._effects.push({ mesh, life: 0.05, maxLife: 0.05 });
  }

  _spawnMuzzleFlash() {
    const geo   = new THREE.SphereGeometry(0.06, 6, 6);
    const mat   = MAT_MUZZLE.clone();
    const flash = new THREE.Mesh(geo, mat);
    this._muzzlePoint.getWorldPosition(flash.position);
    this.scene.add(flash);
    this._effects.push({ mesh: flash, life: 0.04, maxLife: 0.04, isMuzzle: true });
  }

  _spawnImpact(pos, isEnemy) {
    const geo  = new THREE.SphereGeometry(isEnemy ? 0.12 : 0.07, 6, 6);
    const mat  = MAT_IMPACT.clone();
    mat.color.setHex(isEnemy ? 0xff2020 : 0xffaa00);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this._effects.push({ mesh, life: 0.12, maxLife: 0.12 });
  }

  _updateEffects(dt) {
    for (let i = this._effects.length - 1; i >= 0; i--) {
      const e = this._effects[i];
      e.life -= dt;
      const t = e.life / e.maxLife;
      if (e.mesh.material) e.mesh.material.opacity = t;
      if (e.life <= 0) {
        this.scene.remove(e.mesh);
        e.mesh.geometry.dispose();
        e.mesh.material.dispose();
        this._effects.splice(i, 1);
      }
    }
  }

  // Gun kick animation
  _kickAmount = 0;
  _kickGun() { this._kickAmount = 0.04; }

  _animateGun(dt) {
    this._kickAmount = THREE.MathUtils.lerp(this._kickAmount, 0, dt * 15);
    this._gunGroup.position.z = -0.28 + this._kickAmount;

    // Sway on reload
    if (this.isReloading) {
      const t = 1 - this._reloadTimer / WEAPON_CONFIG.reloadTime;
      this._gunGroup.position.y = -0.14 - Math.sin(t * Math.PI) * 0.08;
    } else {
      this._gunGroup.position.y = THREE.MathUtils.lerp(this._gunGroup.position.y, -0.14, dt * 8);
    }
  }

  _startReload() {
    this.isReloading = true;
    this._reloadTimer = WEAPON_CONFIG.reloadTime;
    document.getElementById('reload-text').style.display = 'block';
  }

  _finishReload() {
    const needed  = WEAPON_CONFIG.magSize - this.ammo;
    const loaded  = Math.min(needed, this.reserve);
    this.ammo    += loaded;
    this.reserve -= loaded;
    this.isReloading = false;
    document.getElementById('reload-text').style.display = 'none';
    this.hud.setAmmo(this.ammo, this.reserve);
  }
}
