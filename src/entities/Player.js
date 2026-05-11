import * as THREE from 'three';

const PLAYER_HEIGHT   = 1.75;
const PLAYER_RADIUS   = 0.4;
const MOVE_SPEED      = 10;
const SPRINT_MULT     = 1.7;
const JUMP_FORCE      = 9;
const MOUSE_SENS      = 0.0018;
const MAX_HP          = 100;
const HEAD_BOB_SPEED  = 10;
const HEAD_BOB_AMP    = 0.04;

export class Player {
  constructor(scene, camera, physics, input, hud) {
    this.scene   = scene;
    this.camera  = camera;
    this.physics = physics;
    this.input   = input;
    this.hud     = hud;
    this.onDeath = null;

    // Camera euler
    this.yaw   = 0;
    this.pitch = 0;

    // Head bob
    this._bobTimer = 0;
    this._bobOffset = new THREE.Vector3();

    // Physics body
    this.body = {
      position: new THREE.Vector3(0, PLAYER_HEIGHT / 2, 0),
      velocity: new THREE.Vector3(),
      halfExtents: new THREE.Vector3(PLAYER_RADIUS, PLAYER_HEIGHT / 2, PLAYER_RADIUS),
      onGround: false,
      friction: 0.82,
    };
    physics.addBody(this.body);

    // Move dir helper
    this._forward = new THREE.Vector3();
    this._right   = new THREE.Vector3();
    this._wishVel = new THREE.Vector3();

    this.hp = MAX_HP;
    this.isDead = false;

    // invincibility after hit
    this._iFrames = 0;
  }

  reset() {
    this.body.position.set(0, PLAYER_HEIGHT / 2 + 0.1, 0);
    this.body.velocity.set(0, 0, 0);
    this.body.onGround = false;
    this.yaw   = 0;
    this.pitch = 0;
    this.hp    = MAX_HP;
    this.isDead = false;
    this._iFrames = 0;
    this._bobTimer = 0;
    this.hud.setHP(MAX_HP, MAX_HP);
  }

  update(dt) {
    if (this.isDead) return;

    this._handleMouse();
    this._handleMovement(dt);
    this._applyCamera(dt);

    if (this._iFrames > 0) this._iFrames -= dt;
  }

  _handleMouse() {
    const { dx, dy } = this.input.consumeMouseDelta();
    this.yaw   -= dx * MOUSE_SENS;
    this.pitch  = THREE.MathUtils.clamp(this.pitch - dy * MOUSE_SENS, -Math.PI / 2.1, Math.PI / 2.1);
  }

  _handleMovement(dt) {
    const b = this.body;
    const sprint = this.input.isDown('ShiftLeft') || this.input.isDown('ShiftRight');
    const speed  = MOVE_SPEED * (sprint ? SPRINT_MULT : 1);

    // World forward (yaw only)
    this._forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    this._wishVel.set(0, 0, 0);

    if (this.input.isDown('KeyW') || this.input.isDown('ArrowUp'))    this._wishVel.addScaledVector(this._forward,  1);
    if (this.input.isDown('KeyS') || this.input.isDown('ArrowDown'))  this._wishVel.addScaledVector(this._forward, -1);
    if (this.input.isDown('KeyA') || this.input.isDown('ArrowLeft'))  this._wishVel.addScaledVector(this._right,   -1);
    if (this.input.isDown('KeyD') || this.input.isDown('ArrowRight')) this._wishVel.addScaledVector(this._right,    1);

    if (this._wishVel.lengthSq() > 0) {
      this._wishVel.normalize().multiplyScalar(speed);
      b.velocity.x = THREE.MathUtils.lerp(b.velocity.x, this._wishVel.x, 0.25);
      b.velocity.z = THREE.MathUtils.lerp(b.velocity.z, this._wishVel.z, 0.25);
    }

    // Jump
    if ((this.input.isDown('Space')) && b.onGround) {
      b.velocity.y = JUMP_FORCE;
      b.onGround   = false;
    }

    // Head bob
    const moving = this._wishVel.lengthSq() > 0 && b.onGround;
    if (moving) {
      this._bobTimer += dt * HEAD_BOB_SPEED * (sprint ? 1.3 : 1);
      this._bobOffset.set(
        Math.sin(this._bobTimer * 0.5) * HEAD_BOB_AMP * 0.5,
        Math.abs(Math.sin(this._bobTimer)) * HEAD_BOB_AMP,
        0
      );
    } else {
      this._bobTimer = 0;
      this._bobOffset.lerp(new THREE.Vector3(), 0.1);
    }
  }

  _applyCamera(dt) {
    const eyeY = this.body.position.y + PLAYER_HEIGHT * 0.45;
    this.camera.position.set(
      this.body.position.x + this._bobOffset.x,
      eyeY + this._bobOffset.y,
      this.body.position.z + this._bobOffset.z
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  takeDamage(amount) {
    if (this.isDead || this._iFrames > 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.hud.setHP(this.hp, MAX_HP);
    this.hud.flashDamage();
    this._iFrames = 0.3;

    if (this.hp <= 0) {
      this.isDead = true;
      setTimeout(() => this.onDeath?.(), 800);
    }
  }

  get position() { return this.body.position; }
}
