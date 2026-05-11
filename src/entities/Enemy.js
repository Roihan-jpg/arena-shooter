import * as THREE from 'three';

const ENEMY_HEIGHT  = 1.6;
const ENEMY_RADIUS  = 0.4;
const ENEMY_HP      = 60;
const ENEMY_SPEED   = 5.5;
const ENEMY_DAMAGE  = 10;
const SHOOT_RANGE   = 22;
const SIGHT_RANGE   = 35;
const SHOOT_CD      = 1.4;
const STRAFE_CD     = 2.0;

const MAT_BODY   = new THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.7 });
const MAT_HEAD   = new THREE.MeshStandardMaterial({ color: 0xdd3333, roughness: 0.5 });
const MAT_EYE    = new THREE.MeshBasicMaterial({ color: 0xff0000 });
const MAT_ALERT  = new THREE.MeshBasicMaterial({ color: 0xff8800, transparent: true });
const MAT_DEAD   = new THREE.MeshStandardMaterial({ color: 0x330a0a, roughness: 1 });
const MAT_PROJ   = new THREE.MeshBasicMaterial({ color: 0xff4400 });

export class Enemy {
  constructor(scene, physics, player, hud, spawnPos) {
    this.scene   = scene;
    this.physics = physics;
    this.player  = player;
    this.hud     = hud;

    this.hp      = ENEMY_HP;
    this.isDead  = false;
    this.onKilled = null;

    this._shootCd   = Math.random() * SHOOT_CD;
    this._strafeCd  = 0;
    this._strafeDir = 1;
    this._alertTimer = 0;
    this._state = 'idle';   // idle | chase | shoot | dead

    this._projectiles = [];

    // Physics body
    this.body = {
      position: spawnPos.clone(),
      velocity: new THREE.Vector3(),
      halfExtents: new THREE.Vector3(ENEMY_RADIUS, ENEMY_HEIGHT / 2, ENEMY_RADIUS),
      onGround: false,
      friction: 0.78,
    };
    physics.addBody(this.body);

    this._buildMesh();
  }

  _buildMesh() {
    this._group = new THREE.Group();

    // Torso
    this._torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.85, 0.35), MAT_BODY.clone());
    this._torso.position.y = 0.3;
    this._torso.castShadow = true;

    // Head
    this._head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), MAT_HEAD.clone());
    this._head.position.y = 0.98;
    this._head.castShadow = true;

    // Eyes
    const eyeGeo = new THREE.SphereGeometry(0.07, 6, 6);
    const eyeL   = new THREE.Mesh(eyeGeo, MAT_EYE);
    const eyeR   = new THREE.Mesh(eyeGeo, MAT_EYE);
    eyeL.position.set(-0.12, 0.98, 0.22);
    eyeR.position.set( 0.12, 0.98, 0.22);

    // Alert indicator (floating sphere)
    this._alertMesh = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), MAT_ALERT.clone());
    this._alertMesh.position.y = 1.6;
    this._alertMesh.visible = false;

    // Legs
    const legGeo = new THREE.BoxGeometry(0.22, 0.6, 0.22);
    this._legL = new THREE.Mesh(legGeo, MAT_BODY.clone());
    this._legR = new THREE.Mesh(legGeo, MAT_BODY.clone());
    this._legL.position.set(-0.2, -0.22, 0);
    this._legR.position.set( 0.2, -0.22, 0);
    this._legL.castShadow = true;
    this._legR.castShadow = true;

    this._group.add(this._torso, this._head, eyeL, eyeR, this._legL, this._legR, this._alertMesh);
    this.scene.add(this._group);
  }

  update(dt) {
    if (this.isDead) {
      this._updateProjectiles(dt);
      return;
    }

    this._syncMesh();
    this._updateAI(dt);
    this._updateProjectiles(dt);
    this._animateLegs(dt);
  }

  _syncMesh() {
    this._group.position.copy(this.body.position);
    this._group.position.y -= ENEMY_HEIGHT / 2;
  }

  _updateAI(dt) {
    const playerPos = this.player.position;
    const dist      = this.body.position.distanceTo(playerPos);

    // State transitions
    if (dist < SIGHT_RANGE) {
      this._state = dist < SHOOT_RANGE ? 'shoot' : 'chase';
      if (this._alertTimer <= 0) {
        this._alertMesh.visible = true;
        this._alertMesh.material.color.setHex(dist < SHOOT_RANGE ? 0xff2200 : 0xff8800);
      }
    } else {
      this._state = 'idle';
      this._alertMesh.visible = false;
    }

    const toPlayer = new THREE.Vector3().subVectors(playerPos, this.body.position).normalize();

    // Face player
    if (this._state !== 'idle') {
      const targetAngle = Math.atan2(toPlayer.x, toPlayer.z);
      this._group.rotation.y = THREE.MathUtils.lerp(
        this._group.rotation.y, targetAngle, dt * 6
      );
    }

    // Movement
    if (this._state === 'chase') {
      this.body.velocity.x = toPlayer.x * ENEMY_SPEED;
      this.body.velocity.z = toPlayer.z * ENEMY_SPEED;
    } else if (this._state === 'shoot') {
      // Strafe while shooting
      this._strafeCd -= dt;
      if (this._strafeCd <= 0) {
        this._strafeDir *= -1;
        this._strafeCd = STRAFE_CD + Math.random();
      }
      const right = new THREE.Vector3(-toPlayer.z, 0, toPlayer.x);
      this.body.velocity.x = right.x * ENEMY_SPEED * 0.6 * this._strafeDir;
      this.body.velocity.z = right.z * ENEMY_SPEED * 0.6 * this._strafeDir;

      // Shoot
      this._shootCd -= dt;
      if (this._shootCd <= 0) {
        this._fireAt(playerPos);
        this._shootCd = SHOOT_CD + Math.random() * 0.5;
      }
    } else {
      // Idle drift
      this.body.velocity.x *= 0.9;
      this.body.velocity.z *= 0.9;
    }

    // Boundary clamp
    const ARENA = 30;
    this.body.position.x = THREE.MathUtils.clamp(this.body.position.x, -ARENA, ARENA);
    this.body.position.z = THREE.MathUtils.clamp(this.body.position.z, -ARENA, ARENA);
  }

  _fireAt(target) {
    const origin = this.body.position.clone();
    origin.y += 0.8;
    const dir = new THREE.Vector3().subVectors(target, origin);
    // add inaccuracy
    dir.x += (Math.random() - 0.5) * 0.5;
    dir.y += (Math.random() - 0.5) * 0.3;
    dir.normalize();

    const proj = {
      mesh: new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), MAT_PROJ.clone()),
      velocity: dir.multiplyScalar(18),
      position: origin.clone(),
      life: 3,
    };
    proj.mesh.position.copy(origin);
    this.scene.add(proj.mesh);
    this._projectiles.push(proj);
  }

  _updateProjectiles(dt) {
    const pp = this.player.position;
    for (let i = this._projectiles.length - 1; i >= 0; i--) {
      const p = this._projectiles[i];
      p.life -= dt;
      p.velocity.y -= 4 * dt;  // gravity on projectile
      p.position.addScaledVector(p.velocity, dt);
      p.mesh.position.copy(p.position);

      // Hit player
      if (!this.player.isDead && p.position.distanceTo(pp) < 0.5) {
        this.player.takeDamage(ENEMY_DAMAGE);
        this._removeProjectile(i);
        continue;
      }
      // Expire
      if (p.life <= 0 || p.position.y < -5) {
        this._removeProjectile(i);
      }
    }
  }

  _removeProjectile(i) {
    this.scene.remove(this._projectiles[i].mesh);
    this._projectiles[i].mesh.geometry.dispose();
    this._projectiles[i].mesh.material.dispose();
    this._projectiles.splice(i, 1);
  }

  _walkTimer = 0;
  _animateLegs(dt) {
    const moving = this.body.velocity.lengthSq() > 0.5;
    if (moving) this._walkTimer += dt * 8;
    const swing = Math.sin(this._walkTimer) * 0.3;
    this._legL.rotation.x =  swing;
    this._legR.rotation.x = -swing;
  }

  takeDamage(amount) {
    if (this.isDead) return;
    this.hp -= amount;
    // flash red
    this._torso.material.color.setHex(0xffffff);
    setTimeout(() => { if (!this.isDead) this._torso.material.color.setHex(0xcc2222); }, 80);

    if (this.hp <= 0) this._die();
  }

  _die() {
    this.isDead = true;
    this.body.velocity.set(0, 0, 0);

    // Death pose
    this._group.rotation.z = Math.PI / 2;
    this._torso.material = MAT_DEAD.clone();
    this._head.material  = MAT_DEAD.clone();
    this._alertMesh.visible = false;

    this.physics.removeBody(this.body);
    this.hud.addKill();
    this.onKilled?.();

    // Remove from scene after delay
    setTimeout(() => {
      this.scene.remove(this._group);
      // clean projectiles
      for (const p of this._projectiles) {
        this.scene.remove(p.mesh);
      }
    }, 3000);
  }

  // AABB for raycasting hit detection
  get aabb() {
    return new THREE.Box3(
      new THREE.Vector3(
        this.body.position.x - ENEMY_RADIUS,
        this.body.position.y - ENEMY_HEIGHT / 2,
        this.body.position.z - ENEMY_RADIUS
      ),
      new THREE.Vector3(
        this.body.position.x + ENEMY_RADIUS,
        this.body.position.y + ENEMY_HEIGHT / 2,
        this.body.position.z + ENEMY_RADIUS
      )
    );
  }
}
