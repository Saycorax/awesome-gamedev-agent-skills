// Small deterministic helpers shared by every module.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const dist2 = (ax, az, bx, bz) => {
  const dx = ax - bx, dz = az - bz;
  return dx * dx + dz * dz;
};

// mulberry32 – tiny seeded RNG so the city is the same every run
export function makeRng(seed = 1337) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function angleLerp(a, b, t) {
  let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return a + d * t;
}

export function shortestAngle(a, b) {
  return ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
}

// 2D AABB vs circle push-out. Returns corrected position or null.
export function resolveCircleAABB(x, z, r, box) {
  const cx = clamp(x, box.minX, box.maxX);
  const cz = clamp(z, box.minZ, box.maxZ);
  const dx = x - cx, dz = z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 > r * r) return null;
  if (d2 > 1e-6) {
    const d = Math.sqrt(d2);
    return { x: cx + (dx / d) * r, z: cz + (dz / d) * r };
  }
  // centre is inside the box: push out on the nearest face
  const left = x - box.minX, right = box.maxX - x;
  const down = z - box.minZ, up = box.maxZ - z;
  const m = Math.min(left, right, down, up);
  if (m === left) return { x: box.minX - r, z };
  if (m === right) return { x: box.maxX + r, z };
  if (m === down) return { x, z: box.minZ - r };
  return { x, z: box.maxZ + r };
}

export function formatMoney(v) {
  return '$' + Math.max(0, Math.round(v)).toLocaleString('en-US');
}

export function formatTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
