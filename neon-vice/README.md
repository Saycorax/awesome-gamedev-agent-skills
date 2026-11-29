# NEON VICE

A browser-based 3D open-world crime sandbox in the spirit of *Grand Theft Auto* —
sunset skyline, palm-lined boulevards, carjacking, drive-bys, and a five-star
wanted system. Built with **three.js**, zero external art or audio assets:
every building, car, pedestrian, sound and song is generated in code.

```
npm install
npm run dev      # http://localhost:5173
```

or just open the built game:

```
npm run build && npm run serve   # static http://localhost:5173/dist
```

---

## What's in the box

| System | Details |
| --- | --- |
| **City** | 7×7 procedural blocks, ~115 buildings with window bands, neon strips, setbacks and rooftop pools, 2 boulevards of palms, beach, ocean, a gold landmark tower. Merged geometry keeps it to a handful of draw calls. |
| **Driving** | Arcade car physics with lateral slip, handbrake drifts, mass-based car-vs-car impulses, damage, explosions, 8 vehicle classes (sedan → supercar → police cruiser). |
| **Traffic & peds** | AI cars navigate the road grid, brake for obstacles and honk. ~30 pedestrians wander, dodge, and panic when you draw a gun. |
| **Combat** | Hitscan pistol with tracers, muzzle flash, sparks, wall occlusion. Peds take damage and civilians scatter. |
| **Wanted system** | 5 stars, rising per crime, police cruisers spawn off-screen and pursue, ramming as you flee. Lose them by breaking line of sight. Get cornered on foot and you're **BUSTED**; run out of health and you're **WASTED**. |
| **Missions** | Job marker on Ocean Drive with a 5-mission chain: car theft + delivery, timed run, demolition, survival, and a cash-stash collection. |
| **Atmosphere** | Custom GLSL sunset sky with a striped retro sun, stars, drifting clouds, silhouette islands, fog, ACES tone mapping, contact shadows. |
| **Audio** | 3 procedurally synthesized synthwave radio stations (bass, pads, arps, drums), engine note tied to speed, gunshots, sirens, crash, cash. |
| **HUD** | Circular live minimap (roads, buildings, cars, cops, mission markers), wanted stars, ticking cash counter, health bar, speedometer, mission tracker, notifications. |
| **Devices** | Mouse + keyboard with pointer lock, plus on-screen virtual stick and buttons on touch devices. Adaptive render resolution keeps the framerate up. |

---

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` | Move / drive |
| `Shift` | Sprint / nitro |
| `Space` | Handbrake (drift) |
| `F` | Enter / exit vehicle |
| `E` | Start a job / interact |
| Mouse | Look (click the canvas to lock the pointer) |
| Right mouse | Aim |
| Left mouse | Fire (press `Q` first to draw the weapon) |
| `Q` | Draw / holster weapon |
| `1` `2` `3` | Radio stations |
| `H` | Horn |
| `R` | Snap camera behind |
| `M` | Mute |
| `Esc` | Pause |

---

## How it is built

```
src/
  main.js              game loop, state machine, world assembly
  core/                utils (seeded RNG, damping, AABB), audio synth, input
  world/city.js        procedural city, colliders, geometry merging
  world/sky.js         shader sky dome, sun light, clouds, islands
  entities/vehicles.js car mesh builder (merged parts) + arcade physics + AI
  entities/player.js   character rig + on-foot movement/aiming
  entities/peds.js     pedestrians + crowd streaming
  systems/             traffic, police, combat, missions, camera rig
  ui/                  HUD + minimap, touch controls
tests/sim.test.mjs     headless gameplay simulation (no GPU needed)
```

Design notes:

- **One RNG for the whole city.** `makeRng(seed)` means the map is identical on
  every run, so you can learn the streets.
- **Merge, don't instance-spam.** Buildings, palms and street lamps are merged
  into one BufferGeometry per material; a car is 1 body mesh + 1 glass + 1
  chrome + 4 wheels.
- **Physics is arcade, not simulation.** Velocity is split into forward/lateral
  components each frame; lateral is damped by the tyre grip (much less with the
  handbrake), which is what gives the drift feel.
- **Everything is generated at load.** ~180 ms to build the world on a laptop,
  no asset downloads, no CORS surprises.

## Tests

```
node tests/sim.test.mjs
```

Runs 8 suites headlessly with stubbed DOM: world construction, 15 s of on-foot
walking, acceleration/drift/bounds, hitscan damage, police spawning, all five
missions, death/respawn, plus a 3000-frame soak that checks for NaNs and leaks.

## Known limitations (be honest)

- This is a *vertical slice*, not GTA 6. No story cutscenes, no interior
  buildings, no ragdolls, no water physics, no multiplayer.
- Character and prop modelling is low-poly box art on purpose — it keeps the
  download at zero and reads clearly at speed.
- The city is finite (about 1 km²) and the "AI" is scripted steering, not
  navmesh pathfinding.

## Credits

Built on [three.js](https://threejs.org) with [Vite](https://vitejs.dev).
No copyrighted assets from any game are used or referenced.
MIT licensed, same as the parent repository.
