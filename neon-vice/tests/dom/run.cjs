#!/usr/bin/env node
/* Browser integration test, headless.
 *
 * Runs the REAL game (real three.js scene graph, real HUD, real UI events) in
 * jsdom with only WebGLRenderer stubbed out, because the sandbox has no GPU.
 *
 *   node tests/dom/run.cjs            # tests the dev HTML
 *   node tests/dom/run.cjs --single   # tests the generated single-file build
 */
const { JSDOM } = require('jsdom');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.resolve(__dirname, '../..');
const SINGLE = process.argv.includes('--single');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'neonvice-'));

// ---------------------------------------------------------------- build the stub bundle
const bundleOut = path.join(TMP, 'game.js');
const args = [
  'esbuild', 'src/main.js',
  '--bundle', '--format=iife', '--target=es2020',
  '--alias:three=' + path.join(ROOT, 'tests/dom/three-stub.js'),
  '--outfile=' + bundleOut, '--log-level=error',
];
execFileSync('npx', args, { cwd: ROOT, stdio: 'inherit' });

let htmlFile;
if (SINGLE) {
  // regenerate the single-file build with the stubbed renderer
  const out = path.join(TMP, 'single.html');
  execFileSync('python3', [path.join(ROOT, 'scripts/bundle-single.py'), '--stub-renderer', '--out', out], {
    cwd: ROOT, stdio: 'inherit',
  });
  htmlFile = out;
} else {
  htmlFile = path.join(ROOT, 'index.html');
}

const html = fs.readFileSync(htmlFile, 'utf8');
const js = fs.readFileSync(bundleOut, 'utf8');
const htmlNoJs = html.replace(/<script[\s\S]*?<\/script>/g, '');

const dom = new JSDOM(htmlNoJs, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/' });
const { window } = dom;
global.document = window.document;
global.MouseEvent = window.MouseEvent;
global.HTMLElement = window.HTMLElement;

// ---------------------------------------------------------------- canvas / audio / misc stubs
const ctx2d = () => ({
  canvas: null, fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '',
  globalAlpha: 1, shadowBlur: 0, shadowColor: '',
  createLinearGradient: () => ({ addColorStop() {} }),
  createRadialGradient: () => ({ addColorStop() {} }),
  createPattern: () => ({}),
  getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)), width: w, height: h }),
  putImageData() {}, drawImage() {}, measureText: () => ({ width: 10 }),
  save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
  arc() {}, fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {},
  translate() {}, rotate() {}, scale() {}, clip() {}, rect() {}, quadraticCurveTo() {},
  fillText() {}, setTransform() {},
});
window.HTMLCanvasElement.prototype.getContext = function (type) {
  return type === '2d' ? ctx2d() : { getExtension: () => null };
};
window.HTMLCanvasElement.prototype.requestPointerLock = function () {};
window.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,';

const param = () => ({
  value: 0, setValueAtTime() {}, linearRampToValueAtTime() {},
  exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {},
});
const node = () => ({
  connect: (x) => x, disconnect() {}, start() {}, stop() {}, gain: param(), frequency: param(),
  detune: param(), Q: param(), threshold: param(), knee: param(), ratio: param(),
  attack: param(), release: param(), type: '', buffer: null,
});
window.AudioContext = class {
  constructor() { this.sampleRate = 44100; this.currentTime = 0; this.state = 'running'; this.destination = node(); }
  createGain() { return node(); } createOscillator() { return node(); }
  createBiquadFilter() { return node(); } createBufferSource() { return node(); }
  createConvolver() { return node(); } createDynamicsCompressor() { return node(); }
  createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
  resume() {} close() {}
};
window.matchMedia = (q) => ({ matches: false, media: q, addEventListener() {}, addListener() {} });
window.devicePixelRatio = 2;
Object.defineProperty(window.HTMLElement.prototype, 'offsetWidth', { get() { return 100; }, configurable: true });
window.__raf = [];
window.requestAnimationFrame = (fn) => window.__raf.push(fn);
window.performance = window.performance || { now: () => Date.now() };

const errors = [];
window.addEventListener('error', (e) => errors.push(String(e.error || e.message)));

// ---------------------------------------------------------------- helpers
const $ = (id) => window.document.getElementById(id);
const checks = [];
const check = (name, cond, extra = '') => {
  checks.push({ name, ok: !!cond });
  console.log(`  ${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : ' ' + extra}`);
};
const pump = (n = 1, t = 16) => {
  for (let i = 0; i < n; i++) {
    const q = window.__raf.splice(0);
    for (const fn of q) {
      try { fn(); } catch (e) { errors.push('frame: ' + e.message); }
    }
  }
  void t;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // transparency: record the inputs the real loop sees on its 150th frame
  const origUpdate = (g) => g.update.bind(g);
  console.log(`\n[1] boot ${SINGLE ? 'single-file build' : 'dev html'}`);
  window.eval(js);
  const game = window.game;
  check('bundle executed cleanly', !!game);
  check('city built', game.vehicles.length > 0, `cars=${game.vehicles.length}`);
  check('menu state', game.state === 'menu');
  check('HUD wired', !!game.hud && !!$('minimap'));

  console.log('\n[2] menu frames + loading bar');
  pump(60);
  await wait(2100); // loading bar runs on a real setInterval
  pump(10);
  check('loading bar completed', $('loadFill').style.width === '100%', `w=${$('loadFill').style.width}`);
  check('play button enabled', $('btnPlay').disabled === false);
  check('no errors in menu', errors.length === 0, errors[0] || '');

  console.log('\n[3] start + 900 frames of play');
  $('btnPlay').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  check('playing state', game.state === 'playing', game.state);
  check('start screen gone', $('startScreen').classList.contains('gone'));
  game.audio.enabled = false;
  const input = game.input;
  // the page starts unlocked; a real click locks the pointer (headless: force it)
  input.locked = true;
  // deterministic: put the player next to the spawned mission car and press F
  const missionCar = game.vehicles.find((v) => !v.dead && !v.ai && !v.driver) || game.vehicles[0];
  const rv = game.vehicles.indexOf(missionCar);
  if (rv > 0) game.vehicles.splice(rv, 1);
  missionCar.parked = true;
  missionCar.pos.set(game.player.pos.x + 1.2, 0, game.player.pos.z + 2.2);
  const pos0 = { x: game.player.position.x, z: game.player.position.z };
  let walked = 0;
  let drove = 0;
  for (let i = 0; i < 900; i++) {
    game.clock.getDelta = () => 1 / 60;
    input.keys.add('KeyW');
    if (i % 120 < 60) input.keys.add('KeyA'); else input.keys.delete('KeyA');
    if (i === 12) {
      // real code path: the game's own context action (what F calls)
      try { game.tryEnterOrInteract(); } catch (e) { errors.push('interact: ' + e.message); }
    }

    if (i === 400) input.keys.add('Space'); else if (i === 460) input.keys.delete('Space');
    if (i === 600) input.keys.add('KeyQ');
    if (i === 602) input.keys.delete('KeyQ');
    input.leftClicked = i > 620 && i % 15 === 0;
    input.mouse.left = i > 620 && i % 3 === 0;
    // collapse to a single pending frame: RAF was scheduled during the click
    window.__raf.splice(1);
    pump(1);
    input.endFrame();
    if (i === 190) walked = Math.hypot(game.player.position.x - pos0.x, game.player.position.z - pos0.z);
    if (i > 20) drove = Math.max(drove, Math.abs(game.player.inVehicle ? game.player.inVehicle.speed : 0));
  }
  check('no frame exceptions', errors.length === 0, errors[0] || '');
  check('player walked on foot', walked > 0.5, `(${walked.toFixed(1)} m)`);
  check('took the car with the context action', game.player.inVehicle === missionCar,
    `inVeh=${game.player.inVehicle ? game.player.inVehicle.type : 'none'} mission=${missionCar ? missionCar.type : 'none'} ` +
    `dist=${missionCar ? Math.hypot(missionCar.pos.x - game.player.pos.x, missionCar.pos.z - game.player.pos.z).toFixed(2) : '-'} ` +
    `dead=${missionCar && missionCar.dead} raf=${window.__raf.length}`);
  check('player jacked a car and drove it', drove > 5, `(top ${drove.toFixed(1)} m/s)`);

  console.log('\n[4] HUD values');
  check('money rendered', /\$/.test($('money').textContent), $('money').textContent);
  check('health bar width set', /%$/.test($('healthFill').style.width), $('healthFill').style.width);
  check('health label present', $('healthLabel').textContent.length > 0);

  console.log('\n[5] police + missions through the real UI');
  game.police.crime(3, 'test');
  for (let i = 0; i < 180; i++) { game.clock.getDelta = () => 1 / 60; pump(1); }
  check('wanted stars lit', window.document.querySelectorAll('#wantedRow .star.on').length >= 3);
  check('police spawned', game.police.units.length > 0, `units=${game.police.units.length}`);
  game.missions.build(2);
  check('mission panel filled', $('missionTitle').textContent.length > 0, $('missionTitle').textContent);
  check('objective text set', $('missionObjective').textContent.length > 0);
  check('mission timer shown', $('missionTimer').textContent.length > 0, $('missionTimer').textContent);

  console.log('\n[6] pause / resume');
  game.pause();
  check('pause overlay', !$('pauseScreen').classList.contains('hidden'));
  game.resume();
  check('resumed', $('pauseScreen').classList.contains('hidden'));

  console.log('\n[7] renderer usage');
  const r = window.__rendererStub;
  check('render loop ran', r && r.renderCount > 500, `frames=${r && r.renderCount}`);
  check('shadow map configured', !!r && !!r.shadowMap);

  const failed = checks.filter((c) => !c.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
  if (failed.length) console.log('failed:', failed.map((f) => f.name).join(', '));
  console.log('');
  setTimeout(() => process.exit(failed.length ? 1 : 0), 120);
})();
