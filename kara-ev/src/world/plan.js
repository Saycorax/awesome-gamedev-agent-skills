/**
 * KARA EV — 3 katlı malikane planı, eşyalar ve 5 kaçış yolu.
 * SAF VERİ: three.js bilmez; dünya, çarpışma, HUD ve testler aynı veriyi okur.
 *
 * Birim metre.  x → doğu, z → güney.  Kat yüksekliği 3.4 m.
 */

export const FLOOR_H = 3.4;
export const WALL_T = 0.2;
export const DOOR_W = 1.15;
export const DOOR_H = 2.25;

export const HOUSE = { x0: 0, z0: 0, x1: 36, z1: 28 };

/* ------------------------------------------------------------------ */
/*  KATLAR ve ODALAR                                                  */
/* ------------------------------------------------------------------ */

const R = (id, name, type, x0, z0, x1, z1) => ({ id, name, type, x0, z0, x1, z1 });

export const FLOORS = [
  {
    level: 0, y: 0, name: 'ZEMİN',
    rooms: [
      R('storage', 'Depo', 'storage', 0, 0, 14, 6),
      R('laundry', 'Çamaşır Odası', 'laundry', 14, 0, 24, 6),
      R('garage', 'Garaj', 'garage', 24, 0, 36, 12),
      R('kitchen', 'Mutfak', 'kitchen', 0, 6, 14, 14),
      R('stairs0', 'Merdiven Boşluğu', 'stairs', 14, 6, 24, 10),
      R('hall', 'Koridor', 'hall', 14, 10, 24, 14),
      R('living', 'Oturma Odası', 'living', 0, 14, 14, 28),
      R('pantry', 'Kiler', 'pantry', 14, 14, 24, 20),
      R('entrance', 'Giriş Salonu', 'entrance', 14, 20, 24, 28),
      R('library', 'Kütüphane', 'library', 24, 12, 36, 20),
      R('dining', 'Yemek Odası', 'dining', 24, 20, 36, 28),
    ],
  },
  {
    level: 1, y: FLOOR_H, name: '1. KAT',
    rooms: [
      R('child', 'Çocuk Odası', 'nursery', 0, 0, 14, 12),
      R('guest', 'Misafir Odası', 'bedroom', 0, 12, 14, 22),
      R('bath1', 'Banyo', 'bathroom', 0, 22, 14, 28),
      R('atticStore', 'Eşya Odası', 'storage', 14, 0, 24, 6),
      R('stairs1', 'Merdiven Boşluğu', 'stairs', 14, 6, 24, 10),
      R('hall2', 'Üst Koridor', 'hall', 14, 10, 24, 20),
      R('bath2', 'Duş Odası', 'bathroom', 14, 20, 24, 28),
      R('master', 'Ebeveyn Yatak Odası', 'bedroom', 24, 0, 36, 16),
      R('closet', 'Giyinme Odası', 'closet', 24, 16, 36, 22),
      R('office', 'Çalışma Odası', 'office', 24, 22, 36, 28),
    ],
  },
  {
    level: 2, y: FLOOR_H * 2, name: 'ÇATI KATI',
    rooms: [
      R('attic', 'Tavan Arası', 'attic', 0, 0, 14, 16),
      R('atticHall', 'Çatı Koridoru', 'hall', 0, 16, 14, 24),
      R('atticStore2', 'Eski Sandıklar', 'storage', 0, 24, 14, 28),
      R('oldRoom', 'Eski Oda', 'oldroom', 14, 0, 24, 6),
      R('stairs2', 'Merdiven Boşluğu', 'stairs', 14, 6, 24, 10),
      R('hall3', 'Çatı Geçidi', 'hall', 14, 10, 24, 20),
      R('roofRoom', 'Çatı Kapısı Odası', 'roofroom', 14, 20, 24, 28),
      R('lab', 'Atölye', 'lab', 24, 0, 36, 14),
      R('ritual', 'Mihrap Odası', 'ritual', 24, 14, 36, 28),
    ],
  },
];

/** Merdiven boşluğu: iki şerit. Batı şeridi 0↔1, doğu şeridi 1↔2. */
/** Kat geçiş tetikleyicileri: merdivenler E ile kullanılır (güvenilir geçiş). */
export const STAIR_TRIGGERS = [
  { id: 'up01', floor: 0, x: 16.2, z: 10.9, to: { floor: 1, x: 18.2, z: 11.7 }, label: '⬆ 1. KATA ÇIK', sfx: 'up' },
  { id: 'down10', floor: 1, x: 18.6, z: 11.0, to: { floor: 0, x: 16.2, z: 11.9 }, label: '⬇ ZEMİNE İN', sfx: 'down' },
  { id: 'up12', floor: 1, x: 21.8, z: 10.9, to: { floor: 2, x: 21.8, z: 11.7 }, label: '⬆ ÇATI KATINA ÇIK', sfx: 'up' },
  { id: 'down21', floor: 2, x: 21.8, z: 10.9, to: { floor: 1, x: 19.8, z: 11.7 }, label: '⬇ 1. KATA İN', sfx: 'down' },
];

/** Yol bulma için merdiven düğümü (katlar arası tek geçiş noktası). */
export const NAV_STAIR = { x: 18.5, z: 11.6 };

export const STAIRS = {
  x0: 14, z0: 6, x1: 24, z1: 10,
  lanes: [
    { id: 'west', x0: 14, x1: 19, low: 0, high: 1 },
    { id: 'east', x0: 19, x1: 24, low: 1, high: 2 },
  ],
  /** Alt giriş z=10'da (koridor), üst çıkış z=6'da. */
  bottomZ: 10,
  topZ: 6,
};

/**
 * Kapılar / geçişler.  floor = kapının bulunduğu kat.
 * type: 'door' (kanat) | 'open' (boşluk)
 * lock: anahtar kimliği | 'pin' (şifre) | null
 */
export const DOORS = [
  // --- zemin kat ---
  { id: 'd_storage', floor: 0, x: 7, z: 6, w: 1.2, axis: 'x', type: 'door' },
  { id: 'd_laundry', floor: 0, x: 19, z: 6, w: 1.2, axis: 'x', type: 'door', lock: 'key_laundry' },
  { id: 'd_garage', floor: 0, x: 24, z: 6.5, w: 1.4, axis: 'z', type: 'door', lock: 'key_garage' },
  { id: 'd_kitchen', floor: 0, x: 7, z: 14, w: 1.3, axis: 'x', type: 'open' },
  { id: 'd_hall', floor: 0, x: 19, z: 14, w: 1.6, axis: 'x', type: 'open' },
  { id: 'd_living', floor: 0, x: 14, z: 21, w: 1.6, axis: 'z', type: 'open' },
  { id: 'd_pantry', floor: 0, x: 19, z: 20, w: 1.3, axis: 'x', type: 'door', lock: 'key_pantry' },
  { id: 'd_entrance_lib', floor: 0, x: 24, z: 24, w: 1.6, axis: 'z', type: 'open' },
  { id: 'd_kitchen_living', floor: 0, x: 14, z: 10, w: 1.2, axis: 'z', type: 'door' },
  { id: 'd_library', floor: 0, x: 30, z: 20, w: 1.4, axis: 'x', type: 'door', lock: 'key_library' },
  // merdiven ağzı
  { id: 's0_west', floor: 0, x: 16.5, z: 10, w: 2.0, axis: 'x', type: 'open' },

  // --- 1. kat ---
  { id: 'd_child', floor: 1, x: 7, z: 12, w: 1.2, axis: 'x', type: 'door' },
  { id: 'd_guest', floor: 1, x: 7, z: 22, w: 1.2, axis: 'x', type: 'door' },
  { id: 'd_bath1', floor: 1, x: 14, z: 25, w: 1.2, axis: 'z', type: 'door' },
  { id: 'd_atticstore', floor: 1, x: 19, z: 6, w: 1.3, axis: 'x', type: 'door', lock: 'key_attic' },
  { id: 'd_hall2', floor: 1, x: 19, z: 20, w: 1.6, axis: 'x', type: 'open' },
  { id: 'd_bath2', floor: 1, x: 14, z: 24, w: 1.2, axis: 'z', type: 'door' },
  { id: 'd_master', floor: 1, x: 24, z: 8, w: 1.4, axis: 'z', type: 'door', lock: 'key_master' },
  { id: 'd_closet', floor: 1, x: 30, z: 16, w: 1.4, axis: 'x', type: 'door' },
  { id: 'd_office', floor: 1, x: 30, z: 22, w: 1.4, axis: 'x', type: 'door', lock: 'key_office' },
  { id: 's1_west', floor: 1, x: 16.5, z: 10, w: 2.0, axis: 'x', type: 'open' },
  { id: 's1_east', floor: 1, x: 21.5, z: 10, w: 2.0, axis: 'x', type: 'open' },

  // --- çatı katı ---
  { id: 'd_attic', floor: 2, x: 7, z: 16, w: 1.4, axis: 'x', type: 'door' },
  { id: 'd_atticstore2', floor: 2, x: 7, z: 24, w: 1.2, axis: 'x', type: 'door' },
  { id: 'd_oldroom', floor: 2, x: 19, z: 6, w: 1.3, axis: 'x', type: 'door' },
  { id: 'd_hall3', floor: 2, x: 19, z: 20, w: 1.6, axis: 'x', type: 'open' },
  { id: 'd_roofroom', floor: 2, x: 14, z: 24, w: 1.4, axis: 'z', type: 'door' },
  { id: 'd_lab', floor: 2, x: 30, z: 14, w: 1.4, axis: 'x', type: 'door' },
  { id: 'd_labhall', floor: 2, x: 24, z: 12, w: 1.4, axis: 'z', type: 'door' },
  { id: 'd_ritualhall', floor: 2, x: 24, z: 17, w: 1.4, axis: 'z', type: 'door' },
  // 2. kat batı kanadı koridora bağlanmalı
  { id: 'd_atticwest', floor: 2, x: 14, z: 18, w: 1.3, axis: 'z', type: 'door' },
  { id: 's2_east', floor: 2, x: 21.5, z: 10, w: 2.0, axis: 'x', type: 'open' },
];

/** Ana kapı (kaçış 1) — giriş salonunun güney duvarında. */
export const MAIN_DOOR = { floor: 0, x: 19, z: 28, w: 1.8 };

/** Pencereler: dış duvarlarda, duvar kimliği yerine kat + kenar. */
export const WINDOWS = [
  { floor: 0, side: 's', t: 4 }, { floor: 0, side: 's', t: 10 }, { floor: 0, side: 's', t: 30 },
  { floor: 0, side: 'n', t: 6 }, { floor: 0, side: 'n', t: 18 }, { floor: 0, side: 'n', t: 30 },
  { floor: 0, side: 'w', t: 8 }, { floor: 0, side: 'w', t: 20 },
  { floor: 0, side: 'e', t: 18 }, { floor: 0, side: 'e', t: 24 },
  { floor: 1, side: 's', t: 6 }, { floor: 1, side: 's', t: 17 }, { floor: 1, side: 's', t: 28 },
  { floor: 1, side: 'n', t: 5 }, { floor: 1, side: 'n', t: 20 }, { floor: 1, side: 'n', t: 31 },
  { floor: 1, side: 'w', t: 6 }, { floor: 1, side: 'w', t: 18 },
  { floor: 1, side: 'e', t: 6 }, { floor: 1, side: 'e', t: 20 },
  { floor: 2, side: 's', t: 8 }, { floor: 2, side: 's', t: 26 },
  { floor: 2, side: 'n', t: 10 }, { floor: 2, side: 'n', t: 28 },
];
export const WINDOW = { w: 1.3, h: 1.5, sill: 0.95 };

/* ------------------------------------------------------------------ */
/*  EŞYALAR                                                           */
/* ------------------------------------------------------------------ */

export const ITEMS = {
  // --- temel ---
  flashlight: { name: 'El Feneri', kind: 'tool', icon: '🔦', color: 0xf0d060, desc: 'F ile aç/kapa.' },
  batteries:  { name: 'Pil', kind: 'battery', icon: '🔋', color: 0x6fd66f, desc: 'Fenere 60 sn güç.' },

  // --- kaçış 1: ana kapı ---
  bolt_cutter:{ name: 'Demir Makası', kind: 'tool', icon: '✂️', color: 0xc84a3a, desc: 'Zinciri keser. Garajdaki kelepçe için de gerekir.' },
  crowbar:    { name: 'Levye', kind: 'tool', icon: '🪝', color: 0x9a8a6a, desc: 'Çivili tahtaları söker.' },

  // --- kaçış 2: araba ---
  car_key:    { name: 'Araba Anahtarı', kind: 'key', icon: '🔑', color: 0x9fd0ff, desc: 'Garajdaki araba için.' },

  // --- kaçış 3: bot ---
  boat_key:   { name: 'Bot Anahtarı', kind: 'key', icon: '🗝️', color: 0x7fd0c0, desc: 'İskeledeki botun kontağı.' },
  fuel_can:   { name: 'Yakıt Bidonu', kind: 'part', icon: '⛽', color: 0xd0a040, desc: 'Botun deposunu doldurur.' },

  // --- kaçış 4: helikopter ---
  heli_key:   { name: 'Helikopter Anahtarı', kind: 'key', icon: '🔑', color: 0xffd070, desc: 'Çatıdaki helikopter.' },
  rotor_pin:  { name: 'Rotor Pimi', kind: 'part', icon: '🔧', color: 0xb0b0c0, desc: 'Helikopterin rotor kilidi.' },
  roof_key:   { name: 'Çatı Kapısı Anahtarı', kind: 'key', icon: '🗝️', color: 0xc0a0ff , desc: 'Çatı kapısını açar.' },

  // --- kaçış 5: rögar ---
  wrench:     { name: 'İngiliz Anahtarı', kind: 'tool', icon: '🔧', color: 0xa0b0c0, desc: 'Rögar kapağını ve vanayı söker.' },
  fuse:       { name: 'Sigorta', kind: 'part', icon: '🔌', color: 0xe0d060, desc: 'Bodrum pompasının elektriği.' },
  valve:      { name: 'Vana Çarkı', kind: 'part', icon: '⚙️', color: 0x90a090, desc: 'Su tahliye vanası.' },

  // --- silah ---
  gun_key:    { name: 'Silah Dolabı Anahtarı', kind: 'key', icon: '🔑', color: 0xd04a4a, desc: 'Oturma odasındaki dolabı açar.' },
  shotgun:    { name: 'Pompalı Tüfek', kind: 'weapon', icon: '🔫', color: 0x8a7a5a, desc: 'Granny\'i yere serer. Boşaltmak için R.' },
  shells:     { name: 'Fişek', kind: 'ammo', icon: '🟥', color: 0xc03a2a, desc: 'Pompalı fişeği.' },

  // --- kilit anahtarları ---
  key_laundry:{ name: 'Çamaşır Anahtarı', kind: 'smallkey', icon: '🔑', color: 0x8fa0b0, desc: 'Çamaşır odası.' },
  key_pantry: { name: 'Kiler Anahtarı', kind: 'smallkey', icon: '🔑', color: 0x8fa0b0, desc: 'Kiler kapısı.' },
  key_garage: { name: 'Garaj Anahtarı', kind: 'smallkey', icon: '🔑', color: 0x8fa0b0, desc: 'Garaj kapısı.' },
  key_library:{ name: 'Kütüphane Anahtarı', kind: 'smallkey', icon: '🔑', color: 0x8fa0b0, desc: 'Kütüphane kapısı.' },
  key_attic:  { name: 'Eşya Odası Anahtarı', kind: 'smallkey', icon: '🔑', color: 0x8fa0b0, desc: '1. kat eşya odası.' },
  key_master: { name: 'Yatak Odası Anahtarı', kind: 'smallkey', icon: '🔑', color: 0x8fa0b0, desc: 'Ebeveyn yatak odası.' },
  key_office: { name: 'Çalışma Odası Anahtarı', kind: 'smallkey', icon: '🔑', color: 0x8fa0b0, desc: '1. kat çalışma odası.' },
  key_roof:   { name: 'Çatı Anahtarı', kind: 'smallkey', icon: '🔑', color: 0xc0a0ff, desc: 'Çatı kapısı odası.' },
};

/** Notlar: şifre parçaları ve ipuçları. */
export const NOTES = {
  note_pin1: { title: 'Yırtık Not', text: 'Ana kapının şifresi üç parçaya bölündü.\n\nBirinci parça: 7 3...\n\nDiğer ikisi evin üst katlarında.' },
  note_pin2: { title: 'Kanlı Not', text: 'İkinci parça: ...9 1...\n\nSon parçayı çatı katındaki sandıkta sakladım.' },
  note_pin3: { title: 'Yanmış Not', text: 'Son parça: ...4 6\n\nTam şifre: 739146\n\nBeni içeri kilitlediler. O aşağıda bir yerde.' },
  note_garage: { title: 'Garaj Notu', text: 'Garaj kodu 2 8 4 6.\n\nAraba anahtarı yatak odasında, kelepçeyi kesmek için demir makası gerek.' },
  note_warning: { title: 'Uyarı', text: 'Onu vurursan sadece yere serilir.\nUzun süre kalkmaz ama ölmez.\n\nFişeklerini boşa harcama.' },
  note_heli: { title: 'Pilot Notu', text: 'Helikopterin rotor pimi takılı değil.\nAtölyede bir tane var.\n\nAnahtarı çalışma odasında bıraktım.' },
};

/* ------------------------------------------------------------------ */
/*  EŞYA KONUMLARI (kat, x, z)                                        */
/* ------------------------------------------------------------------ */

export const ITEM_SPOTS = {
  flashlight:   { floor: 0, x: 15.6, z: 26.2 },
  batteries:    { floor: 0, x: 5.2, z: 17.0 },
  key_laundry:  { floor: 0, x: 7.0, z: 4.2 },
  key_pantry:   { floor: 0, x: 11.0, z: 21.5 },
  key_garage:   { floor: 0, x: 5.0, z: 10.0 },
  key_library:  { floor: 0, x: 27.0, z: 22.4 },
  key_attic:    { floor: 1, x: 20.0, z: 11.2 },
  key_master:   { floor: 1, x: 20.5, z: 15.5 },
  key_office:   { floor: 1, x: 27.0, z: 17.0 },
  key_roof:     { floor: 2, x: 26.0, z: 18.0 },
  bolt_cutter:  { floor: 0, x: 28.0, z: 3.0 },
  crowbar:      { floor: 0, x: 4.0, z: 2.6 },
  car_key:      { floor: 1, x: 30.0, z: 10.0 },
  boat_key:     { floor: 0, x: 33.0, z: 16.0 },
  fuel_can:     { floor: 0, x: 31.0, z: 8.0 },
  heli_key:     { floor: 1, x: 27.0, z: 26.2 },
  roof_key:     { floor: 1, x: 33.0, z: 20.0 },
  rotor_pin:    { floor: 2, x: 30.0, z: 4.0 },
  wrench:       { floor: 2, x: 6.0, z: 8.0 },
  fuse:         { floor: 0, x: 15.0, z: 2.0 },
  valve:        { floor: 2, x: 9.0, z: 26.0 },
  gun_key:      { floor: 0, x: 8.0, z: 8.0 },
  shells:       { floor: 0, x: 12.0, z: 26.0 },
};

/** Not konumları. */
export const NOTE_SPOTS = {
  note_pin1: { floor: 0, x: 16.0, z: 16.0 },
  note_pin2: { floor: 1, x: 19.0, z: 24.0 },
  note_pin3: { floor: 2, x: 6.0, z: 20.0 },
  note_garage: { floor: 0, x: 30.0, z: 10.0 },
  note_warning: { floor: 0, x: 10.0, z: 25.5 },
  note_heli: { floor: 1, x: 32.0, z: 24.0 },
};

/* ------------------------------------------------------------------ */
/*  KAÇIŞ YOLLARI                                                     */
/* ------------------------------------------------------------------ */

/**
 * Her adım: { id, label, item? (gerekli eşya), code? (gerekli şifre), station? (konum) }
 * Sıra önemli değil; tüm adımlar tamamlanınca kaçış açılır.
 */
export const ESCAPES = [
  {
    id: 'door', name: 'Ana Kapı', icon: '🚪', color: 0xd0a040,
    at: { floor: 0, x: 19, z: 27.4 },
    hint: 'Zincir, çiviler ve şifre.',
    steps: [
      { id: 'chain', label: 'Zinciri kes', item: 'bolt_cutter' },
      { id: 'planks', label: 'Tahtaları sök', item: 'crowbar' },
      { id: 'pin', label: 'Şifreyi gir', code: '739146' },
    ],
  },
  {
    id: 'car', name: 'Garaj / Araba', icon: '🚗', color: 0x8fb8d0,
    at: { floor: 0, x: 30, z: 5.5 },
    hint: 'Kelepçe, anahtar ve garaj kodu.',
    steps: [
      { id: 'clamp', label: 'Teker kelepçesini kes', item: 'bolt_cutter' },
      { id: 'key', label: 'Kontağa anahtarı tak', item: 'car_key' },
      { id: 'pin', label: 'Garaj kapısı kodu', code: '2846' },
    ],
  },
  {
    id: 'boat', name: 'İskele / Bot', icon: '⛵', color: 0x6fc0b0,
    at: { floor: 0, x: 36.6, z: 15 },
    hint: 'Yakıt, anahtar ve halat.',
    steps: [
      { id: 'fuel', label: 'Depoyu doldur', item: 'fuel_can' },
      { id: 'key', label: 'Botu çalıştır', item: 'boat_key' },
      { id: 'rope', label: 'Halatı çöz', item: 'bolt_cutter' },
    ],
  },
  {
    id: 'heli', name: 'Çatı / Helikopter', icon: '🚁', color: 0xd0b0ff,
    at: { floor: 2, x: 19, z: 26.8 },
    hint: 'Çatı kapısı, rotor pimi ve anahtar.',
    steps: [
      { id: 'roof', label: 'Çatı kapısını aç', item: 'roof_key' },
      { id: 'rotor', label: 'Rotor pimini tak', item: 'rotor_pin' },
      { id: 'key', label: 'Helikopteri çalıştır', item: 'heli_key' },
    ],
  },
  {
    id: 'sewer', name: 'Rögar / Kanal', icon: '🕳️', color: 0x8fa070,
    at: { floor: 0, x: 6, z: 0.6 },
    hint: 'Kapak, vana ve sigorta.',
    steps: [
      { id: 'cover', label: 'Rögar kapağını sök', item: 'wrench' },
      { id: 'valve', label: 'Vana çarkını tak', item: 'valve' },
      { id: 'power', label: 'Sigortayı tak, pompayı çalıştır', item: 'fuse' },
    ],
  },
];

/** Kaçış istasyonlarının dünya konumları (etkileşim noktaları). */
export const ESCAPE_STATIONS = {
  door_chain:  { floor: 0, x: 17.9, z: 27.3, escape: 'door', step: 'chain', label: 'Demir zincir' },
  door_planks: { floor: 0, x: 19.0, z: 27.3, escape: 'door', step: 'planks', label: 'Çivili tahtalar' },
  door_pin:    { floor: 0, x: 20.6, z: 27.2, escape: 'door', step: 'pin', label: 'Şifre paneli' },
  car_clamp:   { floor: 0, x: 28.0, z: 6.6, escape: 'car', step: 'clamp', label: 'Teker kelepçesi' },
  car_ignition:{ floor: 0, x: 30.0, z: 6.6, escape: 'car', step: 'key', label: 'Araba kontağı' },
  car_pin:     { floor: 0, x: 33.4, z: 9.6, escape: 'car', step: 'pin', label: 'Garaj kapısı paneli' },
  boat_fuel:   { floor: 0, x: 35.4, z: 13.0, escape: 'boat', step: 'fuel', label: 'Bot deposu' },
  boat_key:    { floor: 0, x: 35.4, z: 15.0, escape: 'boat', step: 'key', label: 'Bot kontağı' },
  boat_rope:   { floor: 0, x: 35.4, z: 17.0, escape: 'boat', step: 'rope', label: 'İskele halatı' },
  heli_roof:   { floor: 2, x: 16.5, z: 26.4, escape: 'heli', step: 'roof', label: 'Çatı kapısı' },
  heli_rotor:  { floor: 2, x: 19.0, z: 26.8, escape: 'heli', step: 'rotor', label: 'Rotor yuvası' },
  heli_key:    { floor: 2, x: 21.5, z: 26.4, escape: 'heli', step: 'key', label: 'Helikopter kontağı' },
  sewer_cover: { floor: 0, x: 5.0, z: 2.2, escape: 'sewer', step: 'cover', label: 'Rögar kapağı' },
  sewer_valve: { floor: 0, x: 7.0, z: 2.2, escape: 'sewer', step: 'valve', label: 'Vana' },
  sewer_power: { floor: 0, x: 9.0, z: 2.2, escape: 'sewer', step: 'power', label: 'Pompa panosu' },
};

/* ------------------------------------------------------------------ */
/*  CANAVAR                                                           */
/* ------------------------------------------------------------------ */

export const PLAYER_SPAWN = { floor: 0, x: 19, z: 25.5, yaw: 0 };
export const GRANNY_SPAWN = { floor: 2, x: 30, z: 20 };

export const PATROL = [
  // zemin
  { floor: 0, x: 19, z: 12 },
  { floor: 0, x: 7, z: 10 },
  { floor: 0, x: 6, z: 21 },
  { floor: 0, x: 19, z: 24 },
  { floor: 0, x: 30, z: 24 },
  { floor: 0, x: 30, z: 15 },
  { floor: 0, x: 30, z: 4 },
  { floor: 0, x: 19, z: 3 },
  // 1. kat
  { floor: 1, x: 30, z: 6 },
  { floor: 1, x: 30, z: 24 },
  { floor: 1, x: 19, z: 15 },
  { floor: 1, x: 7, z: 17 },
  { floor: 1, x: 7, z: 4 },
  // 2. kat
  { floor: 2, x: 30, z: 20 },
  { floor: 2, x: 19, z: 24 },
  { floor: 2, x: 7, z: 20 },
  { floor: 2, x: 7, z: 6 },
];

export const DIFFICULTY = {
  kolay: {
    label: 'KOLAY', lives: 2, speed: 1.75, chaseSpeed: 2.95, sightRange: 13,
    hearing: 0.85, searchTime: 7, patrolPause: 1.6, doorOpenChance: 0.4,
    stunTime: 26, detectTime: 0.55, codeHint: true,
  },
  normal: {
    label: 'NORMAL', lives: 1, speed: 1.95, chaseSpeed: 3.3, sightRange: 16,
    hearing: 1.0, searchTime: 10, patrolPause: 1.0, doorOpenChance: 0.65,
    stunTime: 18, detectTime: 0.4, codeHint: false,
  },
  korku: {
    label: 'KORKU', lives: 1, speed: 2.15, chaseSpeed: 3.6, sightRange: 19,
    hearing: 1.3, searchTime: 14, patrolPause: 0.5, doorOpenChance: 0.85,
    stunTime: 12, detectTime: 0.28, codeHint: false,
  },
};

/* ------------------------------------------------------------------ */
/*  YARDIMCILAR                                                       */
/* ------------------------------------------------------------------ */

export function floorAt(level) {
  return FLOORS.find((f) => f.level === level) ?? FLOORS[0];
}

export function roomAt(floor, x, z) {
  for (const r of floor.rooms) {
    if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r;
  }
  return null;
}

export function roomById(level, id) {
  return floorAt(level).rooms.find((r) => r.id === id) ?? null;
}

/** Oyuncunun bulunduğu kat ve oda (dünya y'sinden). */
export function levelFromY(y) {
  const l = Math.floor((y + 0.2) / FLOOR_H);
  return Math.max(0, Math.min(2, l));
}

export function itemSpot(id) {
  return ITEM_SPOTS[id] ?? null;
}

/** Bir kaçışın tamamlanmış adım sayısı. */
export function escapeProgress(esc, done) {
  const n = esc.steps.filter((s) => done.has(`${esc.id}:${s.id}`)).length;
  return { done: n, total: esc.steps.length };
}
