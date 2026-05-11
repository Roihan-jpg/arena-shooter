import * as THREE from 'three';

const MAT_FLOOR = () => {
  const m = new THREE.MeshStandardMaterial({ color: 0x1a1a2e, roughness: 0.9, metalness: 0.05 });
  return m;
};
const MAT_WALL = () => new THREE.MeshStandardMaterial({ color: 0x16213e, roughness: 0.8, metalness: 0.1 });
const MAT_COVER = () => new THREE.MeshStandardMaterial({ color: 0x0f3460, roughness: 0.7, metalness: 0.3 });
const MAT_PILLAR = () => new THREE.MeshStandardMaterial({ color: 0x533483, roughness: 0.6, metalness: 0.4 });
const MAT_ACCENT = () => new THREE.MeshStandardMaterial({
  color: 0xff3030, emissive: 0xff1010, emissiveIntensity: 0.6, roughness: 0.5
});
const MAT_ACCENT2 = () => new THREE.MeshStandardMaterial({
  color: 0x00ff88, emissive: 0x00ff44, emissiveIntensity: 0.5, roughness: 0.5
});

export class Level {
  constructor(scene, physics) {
    this.scene   = scene;
    this.physics = physics;
    this.meshes  = [];
  }

  _add(mesh, aabb) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.meshes.push(mesh);
    if (aabb) this.physics.addStatic(aabb);
  }

  _box(w, h, d, x, y, z, mat) {
    const geo  = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat());
    mesh.position.set(x, y, z);
    const aabb = new THREE.Box3().setFromObject(mesh);
    this._add(mesh, aabb);
    return mesh;
  }

  build() {
    // clear old
    for (const m of this.meshes) this.scene.remove(m);
    this.meshes = [];
    this.physics.statics = [];

    this._buildLights();
    this._buildArena();
    this._buildCover();
    this._buildDecor();
  }

  _buildLights() {
    // ambient
    const ambient = new THREE.AmbientLight(0x050515, 0.8);
    this.scene.add(ambient);
    this.meshes.push(ambient);

    // directional (moon-like)
    const dir = new THREE.DirectionalLight(0x8888cc, 0.5);
    dir.position.set(20, 40, 20);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.near = 0.5;
    dir.shadow.camera.far  = 200;
    dir.shadow.camera.left = dir.shadow.camera.bottom = -60;
    dir.shadow.camera.right = dir.shadow.camera.top = 60;
    this.scene.add(dir);
    this.meshes.push(dir);

    // arena point lights (corners)
    const colors = [0xff2020, 0x2020ff, 0x20ff80, 0xff8020];
    const corners = [[-28,4,-28],[ 28,4,-28],[ 28,4, 28],[-28,4, 28]];
    colors.forEach((c, i) => {
      const pl = new THREE.PointLight(c, 3, 35, 2);
      pl.position.set(...corners[i]);
      this.scene.add(pl);
      this.meshes.push(pl);
    });

    // center ceiling light
    const center = new THREE.PointLight(0xffffff, 2, 20, 2);
    center.position.set(0, 8, 0);
    this.scene.add(center);
    this.meshes.push(center);
  }

  _buildArena() {
    const HALF = 32, WALL_H = 8, WALL_T = 1;

    // floor (grid texture via vertex colors approx)
    this._box(HALF*2, 0.4, HALF*2, 0, -0.2, 0, MAT_FLOOR);

    // ceiling (subtle)
    const ceilMat = () => new THREE.MeshStandardMaterial({ color: 0x08080f, roughness: 1, side: THREE.BackSide });
    this._box(HALF*2, 0.4, HALF*2, 0, WALL_H + 0.2, 0, ceilMat);

    // walls
    this._box(HALF*2 + WALL_T*2, WALL_H, WALL_T, 0, WALL_H/2, -HALF, MAT_WALL);
    this._box(HALF*2 + WALL_T*2, WALL_H, WALL_T, 0, WALL_H/2,  HALF, MAT_WALL);
    this._box(WALL_T, WALL_H, HALF*2, -HALF, WALL_H/2, 0, MAT_WALL);
    this._box(WALL_T, WALL_H, HALF*2,  HALF, WALL_H/2, 0, MAT_WALL);

    // wall accent strips (emissive glow lines)
    for (let z = -28; z <= 28; z += 14) {
      this._box(0.2, WALL_H, 0.2,  HALF - 0.5, WALL_H/2, z, MAT_ACCENT);
      this._box(0.2, WALL_H, 0.2, -HALF + 0.5, WALL_H/2, z, MAT_ACCENT2);
    }
    for (let x = -28; x <= 28; x += 14) {
      this._box(0.2, WALL_H, 0.2, x, WALL_H/2,  HALF - 0.5, MAT_ACCENT);
      this._box(0.2, WALL_H, 0.2, x, WALL_H/2, -HALF + 0.5, MAT_ACCENT2);
    }
  }

  _buildCover() {
    // Pillars in corners
    const pillarPos = [
      [-18, 0, -18], [ 18, 0, -18],
      [-18, 0,  18], [ 18, 0,  18],
    ];
    for (const [px, , pz] of pillarPos) {
      this._box(2, 7, 2, px, 3.5, pz, MAT_PILLAR);
      // glow cap
      this._box(2.4, 0.3, 2.4, px, 7.1, pz, MAT_ACCENT);
    }

    // Central cover structures (+ shape)
    this._box(10, 1.5,  2,  0, 0.75,  0, MAT_COVER);
    this._box( 2, 1.5, 10,  0, 0.75,  0, MAT_COVER);
    // Raised platform
    this._box(6, 0.5, 6, 0, 0.25, 0, MAT_ACCENT);

    // Side bunkers
    const bunkers = [
      [-24, 0, 0], [24, 0, 0],
      [0, 0, -24], [0, 0,  24],
    ];
    for (const [bx, , bz] of bunkers) {
      this._box(4, 1.2, 4, bx, 0.6, bz, MAT_COVER);
    }

    // Diagonal barriers
    const barriers = [
      [-10, 0, -8],  [10, 0, -8],
      [-10, 0,  8],  [10, 0,  8],
    ];
    for (const [bx, , bz] of barriers) {
      this._box(5, 1.3, 0.8, bx, 0.65, bz, MAT_WALL);
    }

    // Ramps / elevated platforms
    this._box(8, 0.3, 4, -20, 1.2, 0, MAT_COVER);
    this._box(8, 0.3, 4,  20, 1.2, 0, MAT_COVER);
    this._box(4, 0.3, 8,  0, 1.2, -20, MAT_COVER);
    this._box(4, 0.3, 8,  0, 1.2,  20, MAT_COVER);
  }

  _buildDecor() {
    // Floor grid lines (thin emissive strips)
    const gridMat = () => new THREE.MeshStandardMaterial({
      color: 0x0040ff, emissive: 0x0020ff, emissiveIntensity: 0.3
    });
    for (let i = -3; i <= 3; i++) {
      this._box(64, 0.02, 0.05, 0, 0.02, i * 9, gridMat);
      this._box(0.05, 0.02, 64, i * 9, 0.02, 0, gridMat);
    }

    // Spawn pads
    const spawnMat = () => new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: 0x00ff88, emissiveIntensity: 0.5, roughness: 0.3
    });
    const spawns = [[0,0,0], [-25,0,-25], [25,0,-25], [-25,0,25], [25,0,25]];
    for (const [sx,,sz] of spawns) {
      this._box(2.5, 0.05, 2.5, sx, 0.05, sz, spawnMat);
    }
  }

  // Enemy spawn positions (away from player start)
  getSpawnPoints() {
    return [
      new THREE.Vector3(-25, 1, -25),
      new THREE.Vector3( 25, 1, -25),
      new THREE.Vector3(-25, 1,  25),
      new THREE.Vector3( 25, 1,  25),
      new THREE.Vector3(  0, 1, -28),
      new THREE.Vector3(  0, 1,  28),
      new THREE.Vector3(-28, 1,   0),
      new THREE.Vector3( 28, 1,   0),
    ];
  }
}
