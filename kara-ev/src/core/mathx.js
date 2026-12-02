/** Küçük matematik yardımcıları + tekrarlanabilir rastgele sayı. */

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

/** 0..1 arası yumuşak yaklaşma (açı için kısa yol). */
export function dampAngle(a, b, lambda, dt) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-lambda * dt));
}

/** Deterministik RNG (mulberry32) — testlerde ve üretimde aynı sonuç. */
export function makeRng(seed = 1337) {
  let s = seed >>> 0;
  return function rng() {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 2B segment ile eksen hizalı kutu kesişimi (LOS için). */
export function segmentHitsBox(ax, az, bx, bz, box) {
  const dx = bx - ax;
  const dz = bz - az;
  let tmin = 0;
  let tmax = 1;
  const p = [-dx, dx, -dz, dz];
  const q = [ax - box.x0, box.x1 - ax, az - box.z0, box.z1 - az];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-9) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) tmin = Math.max(tmin, t);
      else tmax = Math.min(tmax, t);
      if (tmin > tmax) return false;
    }
  }
  return true;
}

/** Daire ile kutu çarpışmasını çözer, düzeltilmiş konum döndürür. */
export function resolveCircleBox(x, z, r, box) {
  const cx = clamp(x, box.x0, box.x1);
  const cz = clamp(z, box.z0, box.z1);
  let dx = x - cx;
  let dz = z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return null;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    const push = r - d;
    return { x: x + (dx / d) * push, z: z + (dz / d) * push };
  }
  // Merkez kutunun içinde: en yakın yüzeye it.
  const left = x - box.x0;
  const right = box.x1 - x;
  const top = z - box.z0;
  const bottom = box.z1 - z;
  const m = Math.min(left, right, top, bottom);
  if (m === left) return { x: box.x0 - r, z };
  if (m === right) return { x: box.x1 + r, z };
  if (m === top) return { x, z: box.z0 - r };
  return { x, z: box.z1 + r };
}
