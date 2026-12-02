/**
 * KARA EV — evin planı.
 *
 * Bu dosya SAF VERİ + küçük yardımcı fonksiyonlardan oluşur; three.js bilmez.
 * Böylece evi hem oyun sahnesi, hem çarpışma sistemi, hem de testler okuyabilir.
 *
 * Birim: metre.  x sağa (doğu), z aşağı (güney).
 * Ev: 26 x 20 m, duvar yüksekliği 3.0 m.
 */

export const WALL_H = 3.0;
export const WALL_T = 0.18;
export const DOOR_W = 1.12;
export const DOOR_H = 2.2;

export const BOUNDS = { x0: 0, z0: 0, x1: 26, z1: 20 };

/** Odalar: zemin, tavan ve isim için. */
export const ROOMS = [
  { id: 'bedroom', name: 'Yatak Odası', x0: 0, z0: 0, x1: 9, z1: 8, floor: 'wood' },
  { id: 'bathroom', name: 'Banyo', x0: 9, z0: 0, x1: 14, z1: 5, floor: 'tile' },
  { id: 'pantry', name: 'Kiler', x0: 14, z0: 0, x1: 18, z1: 5, floor: 'stone' },
  { id: 'study', name: 'Çalışma Odası', x0: 18, z0: 0, x1: 26, z1: 8, floor: 'wood' },
  { id: 'kitchen', name: 'Mutfak', x0: 0, z0: 8, x1: 9, z1: 15, floor: 'tile' },
  { id: 'hallway', name: 'Koridor', x0: 9, z0: 5, x1: 18, z1: 15, floor: 'wood' },
  { id: 'living', name: 'Oturma Odası', x0: 18, z0: 8, x1: 26, z1: 15, floor: 'carpet' },
  { id: 'storage', name: 'Depo', x0: 0, z0: 15, x1: 9, z1: 20, floor: 'stone' },
  { id: 'entrance', name: 'Giriş Salonu', x0: 9, z0: 15, x1: 18, z1: 20, floor: 'wood' },
  { id: 'library', name: 'Kütüphane', x0: 18, z0: 15, x1: 26, z1: 20, floor: 'wood' },
];

/**
 * Duvarlar.  a → b eksenlerden biri boyunca ilerler.
 * doors[].t = a'dan itibaren metre cinsinden kapı merkezi.
 * type: 'door' (menteşeli kanat) | 'open' (kapısız geçiş)
 */
export const WALLS = [
  // ---- dış duvarlar ----
  { id: 'outer_n', a: [0, 0], b: [26, 0], outer: true },
  { id: 'outer_s', a: [0, 20], b: [26, 20], outer: true,
    doors: [{ t: 13.5, w: 1.7, type: 'door', id: 'main_door', main: true }] },
  { id: 'outer_w', a: [0, 0], b: [0, 20], outer: true },
  { id: 'outer_e', a: [26, 0], b: [26, 20], outer: true },

  // ---- iç duvarlar ----
  { id: 'h_bath_pantry', a: [9, 5], b: [18, 5], doors: [
    { t: 2, w: 1.1, type: 'door', id: 'door_bath' },
    { t: 7, w: 1.1, type: 'door', id: 'door_pantry', locked: 'rusty_key' },
  ] },
  { id: 'h_bed_kitchen', a: [0, 8], b: [9, 8], doors: [
    { t: 6, w: 1.1, type: 'door', id: 'door_bed_kitchen' },
  ] },
  { id: 'h_study_living', a: [18, 8], b: [26, 8], doors: [
    { t: 4, w: 1.1, type: 'door', id: 'door_study_living' },
  ] },
  { id: 'h_kitchen_storage', a: [0, 15], b: [9, 15], doors: [
    { t: 4, w: 1.1, type: 'door', id: 'door_kitchen_storage' },
  ] },
  { id: 'h_hall_entrance', a: [9, 15], b: [18, 15], doors: [
    { t: 4.5, w: 2.0, type: 'open', id: 'arch_entrance' },
  ] },
  { id: 'h_living_library', a: [18, 15], b: [26, 15], doors: [
    { t: 4, w: 1.1, type: 'door', id: 'door_living_library' },
  ] },

  { id: 'v_bed_hall', a: [9, 0], b: [9, 8], doors: [
    { t: 6.5, w: 1.1, type: 'door', id: 'door_bedroom' },
  ] },
  { id: 'v_kitchen_hall', a: [9, 8], b: [9, 15], doors: [
    { t: 4.5, w: 1.1, type: 'door', id: 'door_kitchen' }, // z=12.5
  ] },
  { id: 'v_storage_entrance', a: [9, 15], b: [9, 20], doors: [
    { t: 2.5, w: 1.1, type: 'door', id: 'door_storage' },
  ] },
  { id: 'v_bath_pantry', a: [14, 0], b: [14, 5] },
  { id: 'v_pantry_study', a: [18, 0], b: [18, 5] },
  { id: 'v_hall_study', a: [18, 5], b: [18, 8], doors: [
    { t: 1.5, w: 1.1, type: 'door', id: 'door_study' }, // z=6.5
  ] },
  { id: 'v_hall_living', a: [18, 8], b: [18, 15], doors: [
    { t: 4.5, w: 1.1, type: 'door', id: 'door_living' }, // z=12.5
  ] },
  { id: 'v_entrance_library', a: [18, 15], b: [18, 20], doors: [
    { t: 2.5, w: 1.1, type: 'door', id: 'door_library' },
  ] },
];

/** Pencereler: duvardaki konum, genişlik, yükseklik, denizlik. */
export const WINDOWS = [
  { wall: 'outer_n', t: 3.0 }, { wall: 'outer_n', t: 7.5 }, { wall: 'outer_n', t: 16 },
  { wall: 'outer_n', t: 21.5 }, { wall: 'outer_n', t: 24.5 },
  { wall: 'outer_w', t: 3.5 }, { wall: 'outer_w', t: 11.5 }, { wall: 'outer_w', t: 17.5 },
  { wall: 'outer_e', t: 4 }, { wall: 'outer_e', t: 11 }, { wall: 'outer_e', t: 17.5 },
];

export const WINDOW = { w: 1.35, h: 1.5, sill: 0.95 };

/**
 * Mobilya.  x,z = merkez; rot = Y ekseni etrafında derece.
 * solid: çarpışma kutusu üretilsin mi.
 */
export const FURNITURE = [
  // ---------- Yatak Odası (0,0 → 9,8) ----------
  { type: 'bed', x: 2.4, z: 2.2, rot: 0, w: 2.0, d: 3.0, solid: true, hide: 'under_bed', hideName: 'Yatağın altı' },
  { type: 'nightstand', x: 4.3, z: 1.1, rot: 0, w: 0.6, d: 0.55, solid: true, item: 'batteries' },
  { type: 'wardrobe', x: 8.2, z: 3.1, rot: -90, w: 1.6, d: 0.75, solid: true, hide: 'wardrobe_bed', hideName: 'Gardırop' },
  { type: 'dresser', x: 1.0, z: 6.3, rot: 90, w: 1.4, d: 0.55, solid: true },
  { type: 'rug', x: 4.8, z: 5.0, rot: 0, w: 2.6, d: 2.0 },
  { type: 'lamp', x: 6.9, z: 1.0, rot: 0, w: 0.35, d: 0.35, light: true },

  // ---------- Banyo (9,0 → 14,5) ----------
  { type: 'bathtub', x: 10.1, z: 1.0, rot: 90, w: 1.7, d: 0.8, solid: true },
  { type: 'sink', x: 13.2, z: 1.2, rot: 0, w: 0.9, d: 0.55, solid: true },
  { type: 'toilet', x: 13.2, z: 3.9, rot: 180, w: 0.55, d: 0.7, solid: true },
  { type: 'mirror', x: 13.6, z: 2.3, rot: -90, w: 0.7, d: 0.05 },

  // ---------- Kiler (14,0 → 18,5) ----------
  { type: 'shelf', x: 14.6, z: 1.4, rot: 90, w: 2.4, d: 0.45, solid: true },
  { type: 'shelf', x: 16.8, z: 0.6, rot: 0, w: 2.4, d: 0.45, solid: true },
  { type: 'crates', x: 15.4, z: 4.1, rot: 12, w: 1.1, d: 1.0, solid: true },
  { type: 'table', x: 17.0, z: 3.4, rot: 0, w: 0.9, d: 0.9, solid: true, item: 'key_gold' },

  // ---------- Çalışma Odası (18,0 → 26,8) ----------
  { type: 'desk', x: 23.6, z: 2.1, rot: -90, w: 1.8, d: 0.8, solid: true, item: 'key_blue' },
  { type: 'chair', x: 22.4, z: 2.1, rot: 90, w: 0.55, d: 0.55 },
  { type: 'bookshelf', x: 19.0, z: 1.4, rot: 90, w: 2.6, d: 0.4, solid: true },
  { type: 'bookshelf', x: 25.5, z: 5.6, rot: 0, w: 2.2, d: 0.4, solid: true },
  { type: 'globus', x: 21.2, z: 6.4, rot: 0, w: 0.5, d: 0.5 },
  { type: 'rug2', x: 22.8, z: 4.6, rot: 0, w: 2.2, d: 1.8 },

  // ---------- Mutfak (0,8 → 9,15) ----------
  { type: 'counter', x: 0.55, z: 10.4, rot: 90, w: 3.6, d: 0.65, solid: true, item: 'key_red' },
  { type: 'counter', x: 0.55, z: 13.6, rot: 90, w: 2.4, d: 0.65, solid: true },
  { type: 'fridge', x: 4.0, z: 8.7, rot: 0, w: 0.85, d: 0.8, solid: true },
  { type: 'table', x: 5.4, z: 11.9, rot: 0, w: 1.6, d: 1.1, solid: true },
  { type: 'chair', x: 4.3, z: 11.4, rot: 90, w: 0.55, d: 0.55 },
  { type: 'chair', x: 6.5, z: 11.4, rot: -90, w: 0.55, d: 0.55 },
  { type: 'sink', x: 7.9, z: 13.9, rot: 180, w: 1.0, d: 0.6, solid: true },

  // ---------- Koridor (9,5 → 18,15) ----------
  { type: 'console', x: 10.1, z: 9.6, rot: 90, w: 1.3, d: 0.4, solid: true, item: 'note_1' },
  { type: 'painting', x: 13.5, z: 5.28, rot: 0, w: 1.1, d: 0.06 },
  { type: 'plant', x: 16.9, z: 14.2, rot: 0, w: 0.6, d: 0.6, solid: true },
  { type: 'rug2', x: 13.6, z: 10.4, rot: 90, w: 3.2, d: 2.0 },

  // ---------- Oturma Odası (18,8 → 26,15) ----------
  { type: 'sofa', x: 22.6, z: 9.3, rot: 0, w: 2.6, d: 0.95, solid: true },
  { type: 'tv', x: 22.6, z: 12.6, rot: 180, w: 1.5, d: 0.4, solid: true },
  { type: 'coffeeTable', x: 22.6, z: 11.2, rot: 0, w: 1.4, d: 0.8, solid: true, item: 'batteries' },
  { type: 'fireplace', x: 18.4, z: 9.4, rot: 90, w: 1.6, d: 0.5, solid: true, light: true },
  { type: 'bookshelf', x: 25.5, z: 13.8, rot: 0, w: 1.8, d: 0.4, solid: true },
  { type: 'rug', x: 22.4, z: 11.0, rot: 0, w: 3.2, d: 2.4 },

  // ---------- Depo (0,15 → 9,20) ----------
  { type: 'workbench', x: 2.6, z: 19.3, rot: 0, w: 2.4, d: 0.75, solid: true, item: 'rusty_key' },
  { type: 'shelf', x: 0.6, z: 17.4, rot: 90, w: 2.2, d: 0.45, solid: true },
  { type: 'crates', x: 5.6, z: 16.6, rot: -8, w: 1.3, d: 1.1, solid: true },
  { type: 'crates', x: 7.4, z: 18.7, rot: 20, w: 1.0, d: 1.0, solid: true, hide: 'crate_storage', hideName: 'Sandık' },
  { type: 'wardrobe', x: 8.1, z: 16.2, rot: -90, w: 1.5, d: 0.7, solid: true },

  // ---------- Giriş Salonu (9,15 → 18,20) ----------
  { type: 'shoeRack', x: 11.0, z: 19.5, rot: 0, w: 1.1, d: 0.4, solid: true, item: 'flashlight' },
  { type: 'coatRack', x: 16.9, z: 18.8, rot: 0, w: 0.5, d: 0.5, solid: true },
  { type: 'mirror', x: 17.7, z: 16.6, rot: -90, w: 0.8, d: 0.05 },
  { type: 'painting', x: 10.6, z: 15.22, rot: 0, w: 0.9, d: 0.06 },
  { type: 'rug2', x: 13.5, z: 17.6, rot: 0, w: 2.6, d: 1.8 },

  // ---------- Kütüphane (18,15 → 26,20) ----------
  { type: 'bookshelf', x: 19.0, z: 17.6, rot: 90, w: 3.2, d: 0.4, solid: true },
  { type: 'bookshelf', x: 23.5, z: 19.5, rot: 0, w: 2.6, d: 0.4, solid: true },
  { type: 'bookshelf', x: 25.5, z: 17.2, rot: -90, w: 2.2, d: 0.4, solid: true, hide: 'shelf_library', hideName: 'Kitaplığın arkası' },
  { type: 'table', x: 22.0, z: 17.4, rot: 0, w: 1.4, d: 1.0, solid: true, item: 'note_2' },
  { type: 'chair', x: 22.0, z: 16.4, rot: 180, w: 0.55, d: 0.55 },
  { type: 'lamp', x: 19.4, z: 19.4, rot: 0, w: 0.4, d: 0.4, light: true },
];

/** Yerde/raf üzerinde duran eşyalar (anahtarlar, pil, notlar). */
export const ITEMS = {
  key_red:    { name: 'Kırmızı Anahtar',  kind: 'key', color: 0xd63b3b, icon: '🔑', desc: 'Ana kapının kırmızı kilidi için.' },
  key_blue:   { name: 'Mavi Anahtar',     kind: 'key', color: 0x3b6fd6, icon: '🔑', desc: 'Ana kapının mavi kilidi için.' },
  key_gold:   { name: 'Sarı Anahtar',     kind: 'key', color: 0xd9b23a, icon: '🔑', desc: 'Ana kapının sarı kilidi için.' },
  rusty_key:  { name: 'Paslı Anahtar',    kind: 'smallkey', color: 0x8a6a3d, icon: '🗝️', desc: 'Kiler kapısını açar.' },
  flashlight: { name: 'El Feneri',        kind: 'tool', color: 0xf0d060, icon: '🔦', desc: 'F kriteri (mobilde düğme) ile aç/kapa.' },
  batteries:  { name: 'Pil',              kind: 'battery', color: 0x6fd66f, icon: '🔋', desc: 'El fenerine 40 saniye güç ekler.' },
  note_1:     { name: 'Not',              kind: 'note', icon: '📄', text: '"Beni içeri kilitlediler. Kilerde bir şey var. Anahtarı depoda sakladım."' },
  note_2:     { name: 'Not',              kind: 'note', icon: '📄', text: '"Üç kilit, üç anahtar. Biri kilerde, biri çalışma odasında, biri mutfakta. Dua et o uyanmasın."' },
};

/** Ana kapının kilitleri. */
export const LOCKS = [
  { id: 'lock_red', key: 'key_red', color: 0xd63b3b },
  { id: 'lock_blue', key: 'key_blue', color: 0x3b6fd6 },
  { id: 'lock_gold', key: 'key_gold', color: 0xd9b23a },
];

/** Karanlıkta görünen zayıf ışıklar (konum, renk, güç). */
export const LIGHTS = [
  { x: 6.9, z: 1.0, y: 2.7, color: 0xffc58a, intensity: 16, distance: 11 },   // yatak odası lambası
  { x: 22.6, z: 9.3, y: 2.2, color: 0xff7a3a, intensity: 12, distance: 8 },    // şömine
  { x: 19.4, z: 19.4, y: 2.5, color: 0xffc58a, intensity: 14, distance: 10 },  // kütüphane lambası
  { x: 13.5, z: 17.8, y: 2.75, color: 0xffe2b8, intensity: 16, distance: 11 }, // giriş avizesi
  { x: 13.5, z: 10.0, y: 2.75, color: 0x9fb8ff, intensity: 10, distance: 9 },  // koridor gece ışığı
  { x: 23.6, z: 2.1, y: 1.4, color: 0xffc070, intensity: 8, distance: 6 },     // çalışma masası lambası
  { x: 4.6, z: 11.8, y: 2.6, color: 0xffd8a0, intensity: 11, distance: 9 },    // mutfak
  { x: 16.2, z: 2.6, y: 2.55, color: 0xd8e0c0, intensity: 7, distance: 6 },    // kiler
  { x: 11.5, z: 2.4, y: 2.5, color: 0xc8d8e8, intensity: 9, distance: 7 },     // banyo
  { x: 4.5, z: 17.6, y: 2.55, color: 0xffcc90, intensity: 9, distance: 8 },    // depo
];

/** Devriye noktaları (granny). */
export const PATROL_NODES = [
  { id: 'p_hall', x: 13.5, z: 10.2 },
  { id: 'p_hall_s', x: 13.5, z: 14.0 },
  { id: 'p_kitchen', x: 4.6, z: 11.8 },
  { id: 'p_storage', x: 4.6, z: 17.4 },
  { id: 'p_entrance', x: 13.4, z: 17.6 },
  { id: 'p_living', x: 22.2, z: 11.4 },
  { id: 'p_library', x: 22.0, z: 17.6 },
  { id: 'p_study', x: 22.0, z: 4.4 },
  { id: 'p_bedroom', x: 4.8, z: 5.4 },
  { id: 'p_bath', x: 11.6, z: 2.6 },
  { id: 'p_pantry', x: 16.0, z: 2.6 },
];

/** Devriye turu sırası — evin her yerinden geçer. */
export const PATROL_ROUTE = [
  'p_hall', 'p_bath', 'p_bedroom', 'p_kitchen', 'p_storage', 'p_entrance',
  'p_library', 'p_living', 'p_study', 'p_pantry', 'p_hall',
];

export const PLAYER_SPAWN = { x: 13.5, z: 18.2, yaw: 0 }; // sırtı ana kapıya dönük, koridora bakar
export const GRANNY_SPAWN = { x: 22.0, z: 4.4, node: 'p_study' };

/** Granny'nin devriye sırasında kapı açma ihtimali. */
export const DIFFICULTY = {
  kolay: {
    label: 'KOLAY', lives: 3, grannySpeed: 1.55, chaseSpeed: 2.55, sightRange: 11,
    hearing: 0.8, searchTime: 4, patrolPause: 2.2, doorOpenChance: 0.35,
  },
  normal: {
    label: 'NORMAL', lives: 2, grannySpeed: 1.8, chaseSpeed: 3.05, sightRange: 14,
    hearing: 1.0, searchTime: 6, patrolPause: 1.5, doorOpenChance: 0.55,
  },
  korku: {
    label: 'KORKU', lives: 1, grannySpeed: 2.0, chaseSpeed: 3.35, sightRange: 17,
    hearing: 1.25, searchTime: 9, patrolPause: 0.9, doorOpenChance: 0.75,
  },
};

/* ------------------------------------------------------------------ */
/*  Geometri yardımcıları                                             */
/* ------------------------------------------------------------------ */

export function wallLength(w) {
  return Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
}

/**
 * Bir duvarı kapı boşluklarına göre parçalara ayırır.
 * Dönen: [{ x, z, len, horizontal }] — her parça duvarın merkez çizgisi üzerinde.
 * Ayrıca `openings`: [{ x, z, w, horizontal, def }]
 */
export function splitWall(w) {
  const len = wallLength(w);
  const horizontal = Math.abs(w.b[1] - w.a[1]) < 1e-6;
  const dirX = (w.b[0] - w.a[0]) / len;
  const dirZ = (w.b[1] - w.a[1]) / len;
  // Kapılar mesafeye göre sıralanır: duvarın başlangıcına yakın olan önce.
  const doors = [...(w.doors || [])]
    .map((d) => ({ ...d, t: horizontal ? d.t : d.t }))
    .sort((a, b) => a.t - b.t);

  const pieces = [];
  const openings = [];
  let cursor = 0;

  for (const d of doors) {
    const half = d.w / 2;
    const start = d.t - half;
    const end = d.t + half;
    if (start > cursor + 1e-4) {
      pieces.push({
        start: cursor, end: start,
        x: w.a[0] + dirX * (cursor + (start - cursor) / 2),
        z: w.a[1] + dirZ * (cursor + (start - cursor) / 2),
        len: start - cursor, horizontal,
      });
    }
    openings.push({
      x: w.a[0] + dirX * d.t,
      z: w.a[1] + dirZ * d.t,
      w: d.w, horizontal, def: d, wallId: w.id,
    });
    cursor = Math.max(cursor, end);
  }
  if (cursor < len - 1e-4) {
    pieces.push({
      start: cursor, end: len,
      x: w.a[0] + dirX * (cursor + (len - cursor) / 2),
      z: w.a[1] + dirZ * (cursor + (len - cursor) / 2),
      len: len - cursor, horizontal,
    });
  }
  return { pieces, openings, horizontal, dirX, dirZ, len };
}

/** Duvarlardan statik çarpışma kutuları üretir (kapı boşlukları hariç). */
export function wallColliders() {
  const boxes = [];
  for (const w of WALLS) {
    const { pieces } = splitWall(w);
    for (const p of pieces) {
      if (p.len < 0.02) continue;
      boxes.push({
        x0: p.x - (p.horizontal ? p.len / 2 : WALL_T / 2),
        x1: p.x + (p.horizontal ? p.len / 2 : WALL_T / 2),
        z0: p.z - (p.horizontal ? WALL_T / 2 : p.len / 2),
        z1: p.z + (p.horizontal ? WALL_T / 2 : p.len / 2),
        wall: w.id,
      });
    }
  }
  return boxes;
}

/** Mobilya çarpışma kutuları. */
export function furnitureColliders() {
  const boxes = [];
  for (const f of FURNITURE) {
    if (!f.solid) continue;
    const horizontal = Math.abs(Math.sin((f.rot * Math.PI) / 180)) < 0.5;
    const w = horizontal ? f.w : f.d;
    const d = horizontal ? f.d : f.w;
    boxes.push({ x0: f.x - w / 2, x1: f.x + w / 2, z0: f.z - d / 2, z1: f.z + d / 2, furniture: f.type });
  }
  return boxes;
}

/** İtemlerin mobilya/oda içindeki dünya konumları. */
export function itemWorldPositions() {
  const map = {};
  for (const f of FURNITURE) {
    if (f.item) {
      map[f.item] = { x: f.x, z: f.z, y: itemHeight(f.type), furniture: f.type, rot: f.rot, w: f.w, d: f.d };
    }
  }
  return map;
}

function itemHeight(type) {
  switch (type) {
    case 'desk': return 0.82;
    case 'counter': return 0.94;
    case 'table': return 0.78;
    case 'nightstand': return 0.62;
    case 'console': return 0.84;
    case 'workbench': return 0.92;
    case 'coffeeTable': return 0.48;
    case 'shoeRack': return 0.55;
    default: return 0.7;
  }
}

export function roomAt(x, z) {
  for (const r of ROOMS) {
    if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r;
  }
  return null;
}

export function distanceToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 === 0 ? 0 : ((px - ax) * dx + (pz - az) * dz) / l2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  return Math.hypot(px - cx, pz - cz);
}
