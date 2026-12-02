/** Prosedürel dokular — tek HTML dosyasında da çalışsın diye görsel dosyası yok. */

import * as THREE from 'three';
import { makeRng } from '../core/mathx.js';

function canvas(w = 256, h = 256) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function finish(c, { repeat = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  return tex;
}

let cache = {};

export function wallpaper(seed = 1, base = '#5a4a3c', accent = '#6b5847') {
  const key = 'wp' + seed + base;
  if (cache[key]) return cache[key];
  const { c, ctx } = canvas(256, 256);
  const rng = makeRng(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  // Dikey çizgiler
  ctx.globalAlpha = 0.35;
  for (let x = 0; x < 256; x += 32) {
    ctx.fillStyle = accent;
    ctx.fillRect(x, 0, 14, 256);
  }
  // Küçük desenler
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 90; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    ctx.fillStyle = rng() > 0.5 ? '#2e241c' : '#8a7560';
    ctx.beginPath();
    ctx.arc(x, y, 1 + rng() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rutubet lekeleri
  ctx.globalAlpha = 0.12;
  for (let i = 0; i < 7; i++) {
    const g = ctx.createRadialGradient(rng() * 256, rng() * 256, 6, rng() * 256, rng() * 256, 40 + rng() * 60);
    g.addColorStop(0, '#1a120c');
    g.addColorStop(1, 'rgba(26,18,12,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  ctx.globalAlpha = 1;
  const t = finish(c, { repeat: 1 });
  cache[key] = t;
  return t;
}

export function woodFloor(seed = 2, tint = '#6b4a2f') {
  const key = 'wood' + seed + tint;
  if (cache[key]) return cache[key];
  const { c, ctx } = canvas(256, 256);
  const rng = makeRng(seed);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 256, 256);
  const plank = 32;
  for (let row = 0; row < 256 / plank; row++) {
    const y = row * plank;
    ctx.fillStyle = `rgba(0,0,0,${0.05 + rng() * 0.1})`;
    ctx.fillRect(0, y, 256, 2);
    for (let x = (row % 2) * 60; x < 256; x += 120) {
      ctx.fillStyle = `rgba(0,0,0,${0.12 + rng() * 0.08})`;
      ctx.fillRect(x, y, 2, plank);
    }
    // damar
    ctx.globalAlpha = 0.16;
    for (let k = 0; k < 8; k++) {
      ctx.strokeStyle = rng() > 0.5 ? '#2c1c10' : '#8a6440';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      const yy = y + 4 + rng() * (plank - 8);
      ctx.moveTo(0, yy);
      for (let x = 0; x < 256; x += 16) ctx.lineTo(x, yy + Math.sin((x + rng() * 20) * 0.05) * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  const t = finish(c, { repeat: 1 });
  cache[key] = t;
  return t;
}

export function tileFloor(seed = 3, tint = '#5d6660') {
  const key = 'tile' + seed + tint;
  if (cache[key]) return cache[key];
  const { c, ctx } = canvas(256, 256);
  const rng = makeRng(seed);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 256, 256);
  const s = 64;
  for (let y = 0; y < 256; y += s) {
    for (let x = 0; x < 256; x += s) {
      const g = 0.8 + rng() * 0.25;
      ctx.fillStyle = `rgba(${90 * g},${100 * g},${92 * g},1)`;
      ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
    }
  }
  ctx.strokeStyle = 'rgba(20,24,22,0.75)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += s) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  const t = finish(c, { repeat: 1 });
  cache[key] = t;
  return t;
}

export function stoneFloor(seed = 4) {
  const key = 'stone' + seed;
  if (cache[key]) return cache[key];
  const { c, ctx } = canvas(256, 256);
  const rng = makeRng(seed);
  ctx.fillStyle = '#4a4640';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) {
    const x = rng() * 256;
    const y = rng() * 256;
    const w = 22 + rng() * 40;
    const h = 16 + rng() * 30;
    ctx.fillStyle = `rgb(${64 + rng() * 26},${60 + rng() * 24},${54 + rng() * 20})`;
    ctx.beginPath();
    ctx.ellipse(x, y, w / 2, h / 2, rng() * 3.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(18,16,14,0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  const t = finish(c, { repeat: 1 });
  cache[key] = t;
  return t;
}

export function carpet(seed = 5, tint = '#6e3a3a') {
  const key = 'carpet' + seed + tint;
  if (cache[key]) return cache[key];
  const { c, ctx } = canvas(256, 256);
  const rng = makeRng(seed);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 256, 256);
  ctx.globalAlpha = 0.22;
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rng() > 0.5 ? '#2a1414' : '#8f5a4a';
    ctx.fillRect(rng() * 256, rng() * 256, 2, 1);
  }
  ctx.globalAlpha = 1;
  const t = finish(c, { repeat: 1 });
  cache[key] = t;
  return t;
}

export function woodGrain(seed = 6, tint = '#7d5a3a') {
  const key = 'wg' + seed + tint;
  if (cache[key]) return cache[key];
  const { c, ctx } = canvas(128, 128);
  const rng = makeRng(seed);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 128, 128);
  ctx.globalAlpha = 0.25;
  for (let i = 0; i < 24; i++) {
    ctx.strokeStyle = rng() > 0.5 ? '#3a2614' : '#b08a5a';
    ctx.lineWidth = 0.8 + rng() * 1.6;
    ctx.beginPath();
    const y = rng() * 128;
    ctx.moveTo(0, y);
    for (let x = 0; x < 128; x += 8) ctx.lineTo(x, y + Math.sin(x * 0.08 + i) * 2.5);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const t = finish(c);
  cache[key] = t;
  return t;
}

export function fabric(seed = 7, tint = '#4a525e') {
  const key = 'fab' + seed + tint;
  if (cache[key]) return cache[key];
  const { c, ctx } = canvas(128, 128);
  const rng = makeRng(seed);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, 128, 128);
  ctx.globalAlpha = 0.3;
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = rng() > 0.5 ? '#232830' : '#6a7482';
    ctx.fillRect(rng() * 128, rng() * 128, 1, 2);
  }
  ctx.globalAlpha = 1;
  const t = finish(c);
  cache[key] = t;
  return t;
}

export function portrait(seed = 8) {
  const key = 'port' + seed;
  if (cache[key]) return cache[key];
  const { c, ctx } = canvas(128, 160);
  const rng = makeRng(seed);
  const bg = ctx.createLinearGradient(0, 0, 0, 160);
  bg.addColorStop(0, '#2c2419');
  bg.addColorStop(1, '#15100a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 160);
  // soluk yüz
  ctx.fillStyle = 'rgba(150,135,110,0.55)';
  ctx.beginPath();
  ctx.ellipse(64, 62, 26, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  // gözler
  ctx.fillStyle = '#0a0806';
  ctx.beginPath(); ctx.ellipse(54, 58, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(74, 58, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  // ağız
  ctx.strokeStyle = 'rgba(30,18,12,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(54, 80); ctx.quadraticCurveTo(64, 74, 74, 80); ctx.stroke();
  // çerçeve çizikleri
  ctx.globalAlpha = 0.3;
  for (let i = 0; i < 14; i++) {
    ctx.strokeStyle = '#000';
    ctx.beginPath();
    ctx.moveTo(rng() * 128, 0); ctx.lineTo(rng() * 128, 160);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const t = finish(c);
  cache[key] = t;
  return t;
}

export function painting(seed = 9) {
  const key = 'paint' + seed;
  if (cache[key]) return cache[key];
  const { c, ctx } = canvas(192, 128);
  const rng = makeRng(seed);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#1a2428');
  g.addColorStop(0.55, '#27323a');
  g.addColorStop(1, '#10161a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 192, 128);
  // ay
  ctx.fillStyle = 'rgba(220,210,180,0.35)';
  ctx.beginPath(); ctx.arc(140, 30, 14, 0, Math.PI * 2); ctx.fill();
  // tepeler
  ctx.fillStyle = 'rgba(8,10,12,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, 128);
  for (let x = 0; x <= 192; x += 12) ctx.lineTo(x, 82 + Math.sin(x * 0.03 + seed) * 10 + rng() * 4);
  ctx.lineTo(192, 128);
  ctx.closePath();
  ctx.fill();
  // ağaç silüeti
  ctx.strokeStyle = 'rgba(4,5,6,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(46, 128); ctx.lineTo(46, 58);
  ctx.moveTo(46, 80); ctx.lineTo(30, 64);
  ctx.moveTo(46, 72); ctx.lineTo(62, 58);
  ctx.stroke();
  const t = finish(c);
  cache[key] = t;
  return t;
}

export function doorTexture(seed = 10) {
  const key = 'door' + seed;
  if (cache[key]) return cache[key];
  const { c, ctx } = canvas(128, 256);
  const rng = makeRng(seed);
  ctx.fillStyle = '#4a3320';
  ctx.fillRect(0, 0, 128, 256);
  ctx.globalAlpha = 0.3;
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = rng() > 0.5 ? '#2a1a0c' : '#7a5a36';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const x = rng() * 128;
    ctx.moveTo(x, 0);
    ctx.lineTo(x + Math.sin(i) * 6, 256);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // panel çerçeveleri
  ctx.strokeStyle = 'rgba(24,14,8,0.85)';
  ctx.lineWidth = 5;
  ctx.strokeRect(16, 18, 96, 88);
  ctx.strokeRect(16, 140, 96, 96);
  ctx.strokeStyle = 'rgba(120,90,55,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 24, 84, 76);
  ctx.strokeRect(22, 146, 84, 84);
  const t = finish(c);
  cache[key] = t;
  return t;
}

export function grannySkin() {
  const key = 'gs';
  if (cache[key]) return cache[key];
  const { c, ctx } = canvas(256, 256);
  ctx.fillStyle = '#8f8a72';
  ctx.fillRect(0, 0, 256, 256);
  const rng = makeRng(21);
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = i % 2 ? '#4a4436' : '#b6ad92';
    ctx.lineWidth = 1 + rng() * 2;
    ctx.beginPath();
    const x = rng() * 256, y = rng() * 256;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + rng() * 40, y + rng() * 30, x + rng() * 70, y + rng() * 50);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const t = finish(c);
  cache[key] = t;
  return t;
}

export function grannyDress() {
  const key = 'gd';
  if (cache[key]) return cache[key];
  const { c, ctx } = canvas(256, 256);
  const rng = makeRng(33);
  ctx.fillStyle = '#4a2f42';
  ctx.fillRect(0, 0, 256, 256);
  ctx.globalAlpha = 0.3;
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = rng() > 0.6 ? '#2c1a28' : '#6e4a62';
    ctx.beginPath();
    ctx.arc(rng() * 256, rng() * 256, 1 + rng() * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const t = finish(c);
  cache[key] = t;
  return t;
}

export function skyTexture() {
  const key = 'sky';
  if (cache[key]) return cache[key];
  const { c, ctx } = canvas(1024, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#05070f');
  g.addColorStop(0.45, '#0d1421');
  g.addColorStop(0.62, '#1a2233');
  g.addColorStop(0.75, '#2b2b3a');
  g.addColorStop(1, '#0a0b0e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);
  const rng = makeRng(99);
  ctx.fillStyle = '#cfd6e8';
  for (let i = 0; i < 260; i++) {
    const y = rng() * 300;
    ctx.globalAlpha = (1 - y / 330) * 0.9;
    ctx.fillRect(rng() * 1024, y, 1.2, 1.2);
  }
  ctx.globalAlpha = 1;
  // ay
  const mg = ctx.createRadialGradient(760, 120, 4, 760, 120, 80);
  mg.addColorStop(0, 'rgba(240,235,215,0.95)');
  mg.addColorStop(0.25, 'rgba(220,215,195,0.5)');
  mg.addColorStop(1, 'rgba(220,215,195,0)');
  ctx.fillStyle = mg;
  ctx.beginPath(); ctx.arc(760, 120, 80, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#efe9d6';
  ctx.beginPath(); ctx.arc(760, 120, 22, 0, Math.PI * 2); ctx.fill();
  const t = finish(c);
  cache[key] = t;
  return t;
}

export function disposeCache() {
  cache = {};
}
