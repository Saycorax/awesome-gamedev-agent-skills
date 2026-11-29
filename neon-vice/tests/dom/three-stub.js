// Test-only wrapper around three.js: everything is real except the GPU.
// The real renderer is replaced with a stub so the game's own code (game loop,
// HUD, UI events, systems) can run headless in jsdom.
export * from '../../node_modules/three/build/three.module.js';
import * as THREE from '../../node_modules/three/build/three.module.js';

export class WebGLRenderer {
  constructor(params = {}) {
    this.domElement = params.canvas || document.createElement('canvas');
    this.domElement.width = 1280;
    this.domElement.height = 720;
    this.shadowMap = { enabled: false, type: 0 };
    this.toneMapping = 0;
    this.toneMappingExposure = 1;
    this.outputColorSpace = THREE.SRGBColorSpace;
    this.info = { render: { calls: 0, triangles: 0, frame: 0 }, memory: { geometries: 0, textures: 0 }, autoReset: true };
    this.capabilities = { isWebGL2: true, maxTextureSize: 8192, getMaxAnisotropy: () => 8 };
    this.xr = { enabled: false, addEventListener() {} };
    this._pr = 1;
    this.renderCount = 0;
    globalThis.__rendererStub = this;
  }
  setPixelRatio(v) { this._pr = v; }
  getPixelRatio() { return this._pr; }
  setSize(w, h) { this._w = w; this._h = h; }
  getSize(t) { return t ? t.set(this._w, this._h) : { x: this._w, y: this._h }; }
  setClearColor() {}
  setAnimationLoop() {}
  compile() {}
  dispose() {}
  getContext() { return { getExtension: () => null }; }
  render() {
    this.renderCount++;
    // fake some plausible per-frame stats so HUD/debug code sees numbers
    this.info.render.calls = 42;
    this.info.render.triangles = 180000;
  }
}
