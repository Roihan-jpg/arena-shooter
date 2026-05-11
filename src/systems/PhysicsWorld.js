import * as THREE from 'three';

/**
 * Simple AABB physics world.
 * No external lib — pure Three.js math.
 */
export class PhysicsWorld {
  constructor() {
    this.gravity   = -22;
    this.bodies    = [];    // dynamic bodies
    this.statics   = [];    // static AABB colliders
  }

  reset() {
    this.bodies  = [];
    this.statics = [];
  }

  addStatic(box3) {
    this.statics.push(box3);
  }

  addBody(body) {
    this.bodies.push(body);
    return body;
  }

  removeBody(body) {
    const i = this.bodies.indexOf(body);
    if (i !== -1) this.bodies.splice(i, 1);
  }

  update(dt) {
    for (const b of this.bodies) {
      if (b.isStatic) continue;
      this._integrate(b, dt);
      this._resolveStatics(b);
    }
  }

  _integrate(b, dt) {
    // gravity
    if (!b.onGround) b.velocity.y += this.gravity * dt;

    // damping (horizontal only)
    b.velocity.x *= Math.pow(b.friction ?? 0.85, dt * 60);
    b.velocity.z *= Math.pow(b.friction ?? 0.85, dt * 60);

    b.position.addScaledVector(b.velocity, dt);
    b.onGround = false;
  }

  _resolveStatics(b) {
    const bHalfX = b.halfExtents.x;
    const bHalfY = b.halfExtents.y;
    const bHalfZ = b.halfExtents.z;

    for (const box of this.statics) {
      // AABB overlap test
      const closestX = THREE.MathUtils.clamp(b.position.x, box.min.x, box.max.x);
      const closestY = THREE.MathUtils.clamp(b.position.y, box.min.y, box.max.y);
      const closestZ = THREE.MathUtils.clamp(b.position.z, box.min.z, box.max.z);

      const dx = b.position.x - closestX;
      const dy = b.position.y - closestY;
      const dz = b.position.z - closestZ;

      if (Math.abs(dx) < bHalfX && Math.abs(dy) < bHalfY && Math.abs(dz) < bHalfZ) {
        // penetration on each axis
        const penX = bHalfX - Math.abs(dx);
        const penY = bHalfY - Math.abs(dy);
        const penZ = bHalfZ - Math.abs(dz);

        // resolve along minimum penetration axis
        if (penY <= penX && penY <= penZ) {
          b.position.y += penY * Math.sign(dy || 1);
          if (b.velocity.y < 0 && dy > 0) {
            b.velocity.y = 0;
            b.onGround = true;
          } else if (b.velocity.y > 0 && dy < 0) {
            b.velocity.y = 0;
          }
        } else if (penX <= penZ) {
          b.position.x += penX * Math.sign(dx || 1);
          b.velocity.x = 0;
        } else {
          b.position.z += penZ * Math.sign(dz || 1);
          b.velocity.z = 0;
        }
      }
    }
  }

  // Simple ray vs static AABB — returns { hit, point, normal, t }
  raycast(origin, direction, maxDist = 100, excludeBody = null) {
    let best = { hit: false, t: maxDist };

    for (const box of this.statics) {
      const r = this._rayAABB(origin, direction, box);
      if (r && r.t < best.t) best = { hit: true, t: r.t, point: r.point, normal: r.normal };
    }
    return best;
  }

  _rayAABB(o, d, box) {
    let tmin = -Infinity, tmax = Infinity;
    const axes = ['x','y','z'];
    const normals = [
      new THREE.Vector3(1,0,0), new THREE.Vector3(0,1,0), new THREE.Vector3(0,0,1)
    ];
    let hitAxis = 0;

    for (let i = 0; i < 3; i++) {
      const a = axes[i];
      if (Math.abs(d[a]) < 1e-8) {
        if (o[a] < box.min[a] || o[a] > box.max[a]) return null;
      } else {
        const t1 = (box.min[a] - o[a]) / d[a];
        const t2 = (box.max[a] - o[a]) / d[a];
        const tA = Math.min(t1, t2);
        const tB = Math.max(t1, t2);
        if (tA > tmin) { tmin = tA; hitAxis = i; }
        tmax = Math.min(tmax, tB);
        if (tmin > tmax) return null;
      }
    }
    if (tmin < 0) return null;
    const point = new THREE.Vector3().copy(o).addScaledVector(d, tmin);
    const normal = normals[hitAxis].clone();
    if (d[axes[hitAxis]] > 0) normal.negate();
    return { t: tmin, point, normal };
  }
}
