# 🎮 Arena Shooter

A browser-based First-Person Shooter built with **Three.js** — no game engine, no physics library, pure JavaScript.

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** ≥ 18
- **npm** ≥ 9

### Install & Run

```bash
# 1. Install dependencies
npm install

# 2. Start dev server
npm run dev

# 3. Open browser
# → http://localhost:5173
```

### Build for Production

```bash
npm run build
# Output in /dist — serve with any static host
npm run preview  # preview production build locally
```

---

## 🕹️ Controls

| Key | Action |
|-----|--------|
| `W A S D` | Move |
| `Mouse` | Look around |
| `Left Click` | Shoot (full auto) |
| `Space` | Jump |
| `Shift` | Sprint |
| `R` | Reload |
| `ESC` | Pause |

---

## 🗂️ Project Structure

```
arena-shooter/
├── index.html              # Entry HTML, HUD elements
├── vite.config.js          # Vite bundler config
├── package.json
└── src/
    ├── main.js             # Game bootstrap, loop, state machine
    ├── systems/
    │   ├── InputManager.js # Keyboard + mouse + pointer lock
    │   ├── PhysicsWorld.js # Custom AABB physics (no libs)
    │   ├── WeaponSystem.js # Raycasting, projectile VFX, reload
    │   └── Level.js        # Arena map, lighting, collision meshes
    ├── entities/
    │   ├── Player.js       # FPS character controller, head bob, camera
    │   ├── Enemy.js        # Enemy AI (idle/chase/shoot FSM) + projectiles
    │   └── EnemyManager.js # Wave spawner, ray-hit detection
    └── ui/
        ├── HUD.js          # HP bar, ammo, kills, wave counter
        └── style.css       # All UI styles (Orbitron font, sci-fi theme)
```

---

## 🧩 System Breakdown

### 1. Character Controller (`Player.js`)
- **WASD movement** with directional velocity blending
- **Mouse look** via Pointer Lock API — yaw/pitch Euler with pitch clamp ±π/2.1
- **Jump** with physics gravity (`PhysicsWorld.gravity = -22`)
- **Sprint** (`Shift`) multiplies move speed 1.7×
- **Head bob** — sinusoidal offset applied to camera Y while grounded + moving
- **I-frames** — 0.3s invincibility window after each hit to prevent burst kill

### 2. Physics (`PhysicsWorld.js`)
Zero external dependencies. Uses:
- **Euler integration** per frame for dynamic bodies
- **AABB vs AABB** resolution — resolves on minimum-penetration axis (correct floor/wall priority)
- **Ray vs AABB** — slab method for raycasting against all static colliders
- Bodies register `halfExtents`, `velocity`, `position`, `onGround`, `friction`

### 3. Weapon System (`WeaponSystem.js`)
Dual detection modes:
- **Raycasting** (instant hit) — primary weapon. Fires from camera center, checks enemies first (EnemyManager), then world geometry
- **Projectile VFX** — visual bullet trail + muzzle flash + impact burst (ephemeral meshes, auto-disposed)
- **Reload** — 1.8s animation with gun lowering and `RELOADING...` HUD text
- **Auto-fire** at 10 rounds/second (configurable in `WEAPON_CONFIG`)
- **Spread** — small random jitter per shot for realism

### 4. Enemy AI (`Enemy.js`)
Finite State Machine with 3 states:
| State | Trigger | Behaviour |
|-------|---------|-----------|
| `idle` | Player > 35u away | Stand still, drift |
| `chase` | Player within 35u | Move toward player at full speed |
| `shoot` | Player within 22u | Strafe sideways + fire projectiles every ~1.4s |

- **Projectiles** have arc gravity (`vy -= 4 * dt`) for realism
- **Death**: ragdoll rotation, color change, body removed from physics, cleaned from scene after 3s

### 5. Wave System (`EnemyManager.js`)
- Waves start after all enemies dead + 5s grace period
- Enemy counts: `[3, 5, 7, 10, 14, 18, ...]` then +3/wave beyond wave 6
- Enemies stagger-spawn every 300ms from 8 arena edge spawn points

### 6. Level Design (`Level.js`)
Arena is 64×64 units with:
- **Walls** — 4 sides, 8u tall with emissive accent strips
- **4 corner pillars** with glowing caps
- **Central cross cover** + raised platform
- **Side bunkers** at compass positions
- **Diagonal barriers** for firefight cover
- **Elevated platforms** at edge midpoints (mini high-ground)
- **Grid floor lines** (emissive blue) for visual depth
- **Dynamic point lights** at corners (red/blue/green/orange) + ceiling

---

## ⚙️ Customization

### Tune Weapon Feel
Edit `WEAPON_CONFIG` in `src/systems/WeaponSystem.js`:
```js
const WEAPON_CONFIG = {
  damage:     25,     // HP per bullet
  fireRate:   0.1,    // seconds between shots (lower = faster)
  reloadTime: 1.8,    // reload duration
  magSize:    30,
  reserveMax: 90,
  spread:     0.015,  // bullet spread angle
  range:      120,    // max raycast distance
  auto:       true,   // true = hold to fire, false = click per shot
};
```

### Tune Enemy Difficulty
In `src/entities/Enemy.js`:
```js
const ENEMY_HP      = 60;    // hitpoints
const ENEMY_SPEED   = 5.5;   // chase speed (units/s)
const ENEMY_DAMAGE  = 10;    // damage per projectile
const SHOOT_RANGE   = 22;    // distance to start shooting
const SIGHT_RANGE   = 35;    // detection range
const SHOOT_CD      = 1.4;   // fire cooldown (s)
```

### Change Wave Counts
In `src/entities/EnemyManager.js`:
```js
const WAVE_COUNTS = [3, 5, 7, 10, 14, 18];
```

### Player Feel
In `src/entities/Player.js`:
```js
const MOVE_SPEED    = 10;
const SPRINT_MULT   = 1.7;
const JUMP_FORCE    = 9;
const MOUSE_SENS    = 0.0018;
```

---

## 🛠️ Extending the Game

### Add a New Weapon
1. Create a new config object in `WeaponSystem.js`
2. Build a new gun mesh in `_buildGunMesh()`
3. Add weapon switching logic tied to number keys

### Add Multiplayer
Replace `EnemyManager` with a `NetworkManager` using WebSockets:
- Send player position/rotation every frame
- Receive remote player states and render them as enemy-like meshes
- Use server-side raycasting validation

### Add Audio
```bash
npm install howler
```
Then add `Howl` instances in `WeaponSystem.js` for shoot/reload sounds and `Enemy.js` for hit/death sounds.

### Add Pickup Items
- Render as glowing spinning meshes in `Level.js`
- Check `player.position.distanceTo(pickup.position) < 1.5` in the game loop
- Apply effect (heal, ammo refill, speed boost)

---

## 📦 Dependencies

| Package | Purpose |
|---------|---------|
| `three` | 3D rendering, geometry, materials, raycasting |
| `vite` | Dev server + bundler (dev dependency only) |

No physics engine, no game framework — just Three.js.

---

## 🐛 Troubleshooting

**Pointer lock not working** — Must click the "ENTER ARENA" button (browser requires user gesture).

**Black screen** — Check browser console. Most likely a module import error. Ensure you ran `npm install`.

**Low FPS** — Reduce `renderer.setPixelRatio(1)` in `main.js` or lower shadow map size in `Level.js`.

**Enemies not spawning** — Wave timer starts after game is fully loaded. Wait 2 seconds after pressing start.
