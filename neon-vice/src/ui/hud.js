import { formatMoney, formatTime, clamp } from '../core/utils.js';

const el = (id) => document.getElementById(id);

export class HUD {
  constructor(game) {
    this.game = game;
    this.root = el('hud');
    this.moneyEl = el('money');
    this.healthFill = el('healthFill');
    this.wantedRow = el('wantedRow');
    this.minimap = el('minimap');
    this.mctx = this.minimap.getContext('2d');
    this.missionBox = el('missionBox');
    this.missionTitle = el('missionTitle');
    this.missionObjective = el('missionObjective');
    this.missionTimer = el('missionTimer');
    this.speedWrap = el('speedWrap');
    this.speedValue = el('speedValue');
    this.gear = el('gear');
    this.radioName = el('radioName');
    this.notifyStack = el('notifyStack');
    this.promptEl = el('prompt');
    this.crosshair = el('crosshair');
    this.areaName = el('areaName');
    this.bigMessage = el('bigMessage');
    this.damageFlash = el('damageFlash');
    this.interactHint = el('interactHint');

    this._moneyShown = 0;
    this._moneyTarget = 0;
    this._areaShown = '';
    this._bigTimeout = null;
    this._buildStars();
    this._mapCanvas = document.createElement('canvas');
    this._mapCanvas.width = 512;
    this._mapCanvas.height = 512;
    this._renderStaticMap();
  }

  show() {
    this.root.classList.remove('hidden');
  }

  hide() {
    this.root.classList.add('hidden');
  }

  _buildStars() {
    this.wantedRow.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const s = document.createElement('span');
      s.className = 'star';
      s.textContent = '★';
      this.wantedRow.appendChild(s);
    }
  }

  setWanted(stars, pulse = false) {
    const nodes = this.wantedRow.children;
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].classList.toggle('on', i < stars);
      if (pulse && i === stars - 1) {
        nodes[i].style.animation = 'none';
        void nodes[i].offsetWidth;
        nodes[i].style.animation = '';
      }
    }
    this.wantedRow.classList.toggle('empty', stars === 0);
  }

  setMoney(v, pop = false) {
    this._moneyTarget = v;
    if (pop) {
      this.moneyEl.classList.remove('pop');
      void this.moneyEl.offsetWidth;
      this.moneyEl.classList.add('pop');
    }
  }

  setHealth(v01, low) {
    this.healthFill.style.width = `${clamp(v01, 0, 1) * 100}%`;
    this.healthFill.classList.toggle('low', low);
  }

  setSpeed(kmh, gear) {
    this.speedValue.textContent = Math.round(kmh);
    if (gear !== undefined) this.gear.textContent = gear;
  }

  showSpeed(show) {
    this.speedWrap.classList.toggle('hidden', !show);
  }

  setRadio(name) {
    this.radioName.textContent = name;
  }

  showMission(title, objective) {
    this.missionBox.classList.remove('hidden');
    this.missionTitle.textContent = title;
    this.missionObjective.textContent = objective;
    this.missionTimer.textContent = '';
  }

  hideMission() {
    this.missionBox.classList.add('hidden');
  }

  setObjective(text) {
    this.missionObjective.textContent = text;
  }

  setTimer(sec) {
    this.missionTimer.textContent = '⏱ ' + formatTime(sec);
    this.missionTimer.style.color = '';
  }

  clearTimer() {
    this.missionTimer.textContent = '';
    this.missionTimer.style.color = '';
  }

  setTimerUrgent(on) {
    this.missionTimer.style.color = on ? '#ff5a7a' : '';
  }

  notify(text, kind = '') {
    const n = document.createElement('div');
    n.className = 'notify ' + kind;
    n.textContent = text;
    this.notifyStack.appendChild(n);
    setTimeout(() => n.remove(), 3000);
    // cap the stack
    while (this.notifyStack.children.length > 4) this.notifyStack.firstChild.remove();
  }

  showBigMessage(text, kind = '') {
    this.bigMessage.classList.remove('hidden', 'good', 'busted');
    if (kind) this.bigMessage.classList.add(kind);
    this.bigMessage.querySelector('span').textContent = text;
    requestAnimationFrame(() => this.bigMessage.classList.add('show'));
    if (this._bigTimeout) clearTimeout(this._bigTimeout);
    this._bigTimeout = setTimeout(() => {
      this.bigMessage.classList.remove('show');
      setTimeout(() => this.bigMessage.classList.add('hidden'), 500);
    }, 2200);
  }

  showPrompt(html) {
    this.promptEl.innerHTML = html;
    this.promptEl.classList.remove('hidden');
  }

  hidePrompt() {
    this.promptEl.classList.add('hidden');
  }

  setCrosshair(on) {
    this.crosshair.classList.toggle('show', on);
  }

  flashDamage(amount) {
    const a = clamp(amount / 45, 0.15, 0.85);
    this.damageFlash.style.opacity = String(a);
    clearTimeout(this._flashT);
    this._flashT = setTimeout(() => {
      this.damageFlash.style.opacity = '0';
    }, 60);
  }

  update(dt) {
    // money ticker
    if (this._moneyShown !== this._moneyTarget) {
      const diff = this._moneyTarget - this._moneyShown;
      const step = Math.sign(diff) * Math.max(1, Math.abs(diff) * dt * 6);
      this._moneyShown = Math.abs(step) >= Math.abs(diff) ? this._moneyTarget : this._moneyShown + step;
      this.moneyEl.textContent = formatMoney(this._moneyShown);
    }

    // area
    const area = this.game.city.areaAt(this.game.player.position.x, this.game.player.position.z);
    if (area !== this._areaShown) {
      this._areaShown = area;
      this.areaName.textContent = area;
    }

    this.drawMinimap();
  }

  _renderStaticMap() {
    // Draw the whole city once into a big canvas: roads, blocks, beach.
    const ctx = this._mapCanvas.getContext('2d');
    const W = this._mapCanvas.width;
    const S = W / 1400; // world span 1400m
    ctx.fillStyle = '#120c1e';
    ctx.fillRect(0, 0, W, W);

    const toPx = (x, z) => [(x + 700) * S, (z + 700) * S];

    // ocean
    const [, oy] = toPx(0, 640);
    const grd = ctx.createLinearGradient(0, oy, 0, W);
    grd.addColorStop(0, '#0d3b63');
    grd.addColorStop(1, '#08243d');
    ctx.fillStyle = grd;
    ctx.fillRect(0, oy, W, W - oy);

    // sand
    const [, sy] = toPx(0, 534);
    ctx.fillStyle = '#4a3a48';
    ctx.fillRect(0, sy, W, oy - sy);

    // city blocks
    const { GRID, CELL, BLOCK, CITY_HALF } = this.game.cityConst;
    for (let i = 0; i < GRID; i++) {
      for (let j = 0; j < GRID; j++) {
        const cx = -CITY_HALF + i * CELL + CELL / 2;
        const cz = -CITY_HALF + j * CELL + CELL / 2;
        const [px, pz] = toPx(cx - BLOCK / 2, cz - BLOCK / 2);
        ctx.fillStyle = '#241c36';
        ctx.fillRect(px, pz, BLOCK * S, BLOCK * S);
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.fillRect(px, pz, BLOCK * S, 1);
      }
    }

    // roads (already dark bg) + lane centre lines
    ctx.strokeStyle = 'rgba(255,220,150,0.16)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID; i++) {
      const p = -CITY_HALF + i * CELL;
      const [px] = toPx(p, 0);
      const [, p0] = toPx(0, -CITY_HALF);
      const [, p1] = toPx(0, CITY_HALF);
      ctx.beginPath();
      ctx.moveTo(px, p0);
      ctx.lineTo(px, p1);
      ctx.stroke();
      const [, pz] = toPx(0, p);
      const [x0] = toPx(-CITY_HALF, 0);
      const [x1] = toPx(CITY_HALF, 0);
      ctx.beginPath();
      ctx.moveTo(x0, pz);
      ctx.lineTo(x1, pz);
      ctx.stroke();
    }
    this._toPx = toPx;
    this._S = S;
  }

  drawMinimap() {
    const ctx = this.mctx;
    const size = this.minimap.width;
    const g = this.game;
    const p = g.player.position;
    const range = 150; // metres visible
    const scale = size / (range * 2);

    ctx.save();
    ctx.clearRect(0, 0, size, size);
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
    ctx.clip();

    // base
    ctx.fillStyle = '#0e0a18';
    ctx.fillRect(0, 0, size, size);

    // water / beach
    const worldToMap = (x, z) => [
      size / 2 + (x - p.x) * scale,
      size / 2 + (z - p.z) * scale,
    ];

    const [, oy] = worldToMap(0, 640);
    const og = ctx.createLinearGradient(0, oy - 60, 0, size);
    og.addColorStop(0, '#10456f');
    og.addColorStop(1, '#071c31');
    ctx.fillStyle = og;
    ctx.fillRect(0, oy, size, size - oy);
    const [, sy] = worldToMap(0, 534);
    ctx.fillStyle = '#37303c';
    ctx.fillRect(0, sy, size, oy - sy);

    // blocks
    const { colliders } = g.city;
    for (const c of colliders) {
      if (c.h < 3) continue;
      const [x0, y0] = worldToMap(c.minX, c.minZ);
      const [x1, y1] = worldToMap(c.maxX, c.maxZ);
      if (x1 < -40 || y1 < -40 || x0 > size + 40 || y0 > size + 40) continue;
      const hNorm = clamp(c.h / 150, 0, 1);
      ctx.fillStyle = c.palm ? '#2e7a4a' : `rgba(120,${100 + hNorm * 60},${190 + hNorm * 50},${0.42 + hNorm * 0.38})`;
      ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
    }

    // mission marker
    if (g.missions.marker.group.visible) {
      const m = g.missions.marker.position;
      const [mx, my] = worldToMap(m.x, m.z);
      const pulse = 5 + Math.sin(performance.now() / 220) * 1.6;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(clamp(mx, 6, size - 6), clamp(my, 6, size - 6), pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,209,102,.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(clamp(mx, 6, size - 6), clamp(my, 6, size - 6), pulse + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    // start marker (cyan)
    if (g.missions.startPoint.group.visible) {
      const m = g.missions.startPoint.position;
      const [mx, my] = worldToMap(m.x, m.z);
      ctx.fillStyle = '#22e6ff';
      ctx.beginPath();
      ctx.arc(clamp(mx, 6, size - 6), clamp(my, 6, size - 6), 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // traffic dots
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (const v of g.vehicles) {
      if (v.dead || v.driver === g.player) continue;
      const [vx, vy] = worldToMap(v.pos.x, v.pos.z);
      if (vx < 0 || vy < 0 || vx > size || vy > size) continue;
      ctx.fillRect(vx - 1.5, vy - 1.5, 3, 3);
    }

    // police
    for (const u of g.police.units) {
      const [ux, uy] = worldToMap(u.pos.x, u.pos.z);
      if (ux < 0 || uy < 0 || ux > size || uy > size) continue;
      const flash = Math.sin(performance.now() / 120) > 0;
      ctx.fillStyle = flash ? '#3f7bff' : '#ff3a3a';
      ctx.beginPath();
      ctx.arc(ux, uy, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // peds
    ctx.fillStyle = 'rgba(190,255,240,0.28)';
    for (const ped of g.crowd.peds) {
      if (ped.dead) continue;
      const [px, py] = worldToMap(ped.pos.x, ped.pos.z);
      if (px < 0 || py < 0 || px > size || py > size) continue;
      ctx.fillRect(px, py, 1.6, 1.6);
    }

    // player arrow
    ctx.save();
    ctx.translate(size / 2, size / 2);
    const heading = g.player.inVehicle ? g.player.inVehicle.yaw : g.player.yaw;
    ctx.rotate(-heading + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ff2d95';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // north marker
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.font = 'bold 10px Trebuchet MS';
    ctx.textAlign = 'center';
    ctx.fillText('N', size / 2, 16);
  }
}
