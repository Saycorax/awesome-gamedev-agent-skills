import * as THREE from 'three';

// Sunset sky dome (procedural shader), striped retro sun, stars, distant islands.
export class Sky {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.uniforms = {
      uTime: { value: 0 },
      uTop: { value: new THREE.Color(0x120a2e) },
      uMid: { value: new THREE.Color(0x7a1f5c) },
      uHorizon: { value: new THREE.Color(0xff7a4d) },
      uSunColor: { value: new THREE.Color(0xfff0b0) },
      uSunDir: { value: new THREE.Vector3(-0.35, 0.10, 1).normalize() },
    };

    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main(){
          vDir = normalize(position);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec3 vDir;
        uniform float uTime;
        uniform vec3 uTop, uMid, uHorizon, uSunColor, uSunDir;

        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -0.15, 1.0);

          // base gradient bands
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.30, h));
          col = mix(col, uTop, smoothstep(0.22, 0.85, h));

          // sun glow
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          float glow = pow(sunDot, 18.0) * 0.55 + pow(sunDot, 4.0) * 0.16;
          col += uSunColor * glow;

          // sun disk with retro scanlines
          float disk = smoothstep(0.9975, 0.9990, sunDot - 0.0);
          float cosAng = sunDot;
          if (cosAng > 0.985) {
            // local coords across the sun for stripes
            vec3 right = normalize(cross(vec3(0.0,1.0,0.0), normalize(uSunDir)));
            float u = dot(d, right);
            float stripe = step(0.35, fract((d.y * 180.0) + uTime * 0.02));
            float stripeMask = smoothstep(0.985, 0.999, cosAng);
            disk *= max(stripe, 1.0 - stripeMask * 0.0);
            disk *= mix(1.0, stripe, smoothstep(0.985, 0.999, cosAng));
          }
          col = mix(col, uSunColor, clamp(disk, 0.0, 1.0) * 0.96);

          // stars in the upper sky
          float starMask = smoothstep(0.55, 0.95, h);
          vec2 sc = floor(d.xz * 420.0);
          float s = hash(sc);
          float twinkle = 0.6 + 0.4 * sin(uTime * 2.0 + s * 40.0);
          col += vec3(0.85, 0.9, 1.0) * step(0.9975, s) * starMask * twinkle * 0.9;

          // subtle horizontal haze lines (synthwave)
          float haze = sin(h * 120.0 + uTime * 0.4) * 0.5 + 0.5;
          col += vec3(0.35, 0.08, 0.25) * haze * 0.03 * (1.0 - smoothstep(0.0, 0.25, h));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 40, 24), skyMat);
    this.dome.frustumCulled = false;
    this.group.add(this.dome);

    this._buildIslands();
    this._buildClouds();
    this._buildStars2();
    this._buildLights();
  }

  _buildLights() {
    const sunDir = this.uniforms.uSunDir.value;

    // key light: warm low sun
    const sun = new THREE.DirectionalLight(0xffb27a, 2.4);
    sun.position.copy(sunDir).multiplyScalar(600);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const d = 190;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 1400;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.6;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sun = sun;

    // fill: cool sky bounce
    const hemi = new THREE.HemisphereLight(0x6f8bff, 0x3a1030, 0.85);
    this.scene.add(hemi);
    this.hemi = hemi;

    // subtle front rim light in magenta so silhouettes pop
    const rim = new THREE.DirectionalLight(0xff2d95, 0.55);
    rim.position.set(200, 120, -400);
    this.scene.add(rim);
  }

  _buildIslands() {
    // silhouetted keys on the horizon
    const mat = new THREE.MeshBasicMaterial({ color: 0x2a1038, fog: false });
    for (let i = 0; i < 7; i++) {
      const w = 300 + Math.random() * 520;
      const h = 26 + Math.random() * 52;
      const geo = new THREE.ConeGeometry(w, h, 4, 1);
      geo.scale(1, 1, 0.35);
      const m = new THREE.Mesh(geo, mat);
      const ang = -0.5 + Math.random() * 2.2;
      const r = 2600;
      m.position.set(Math.sin(ang) * r, h * 0.15 - 6, Math.cos(ang) * r * -1);
      m.rotation.y = Math.random() * Math.PI;
      this.group.add(m);
    }
    // far skyline silhouette across the bay
    const skyMat = new THREE.MeshBasicMaterial({ color: 0x1b0b26, fog: false });
    const geos = [];
    for (let i = 0; i < 40; i++) {
      const w = 30 + Math.random() * 70;
      const h = 40 + Math.random() * 220;
      const g = new THREE.BoxGeometry(w, h, 20);
      g.translate(-1400 + i * 70 + Math.random() * 30, h / 2 - 4, -2200);
      geos.push(g);
    }
    const merged = mergeSimple(geos);
    const skyline = new THREE.Mesh(merged, skyMat);
    this.group.add(skyline);
  }

  _buildClouds() {
    // stretched billboard clouds, tinted pink
    const tex = makeCloudTexture();
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      color: 0xffb0d0,
      fog: false,
      blending: THREE.AdditiveBlending,
    });
    this.clouds = new THREE.Group();
    for (let i = 0; i < 16; i++) {
      const s = 500 + Math.random() * 900;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.34), mat);
      const ang = Math.random() * Math.PI * 2;
      const r = 1500 + Math.random() * 1200;
      m.position.set(Math.cos(ang) * r, 260 + Math.random() * 480, Math.sin(ang) * r);
      m.lookAt(0, m.position.y, 0);
      m.userData.drift = 0.4 + Math.random();
      this.clouds.add(m);
    }
    this.group.add(this.clouds);
  }

  _buildStars2() {
    // a few bright stars with size (small points)
    const n = 400;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 0.9 + 0.12, Math.random() * 2 - 1).normalize().multiplyScalar(3400);
      pos[i * 3] = v.x;
      pos[i * 3 + 1] = v.y;
      pos[i * 3 + 2] = v.z;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ color: 0xbfd8ff, size: 6, sizeAttenuation: true, transparent: true, opacity: 0.7, depthWrite: false });
    this.starField = new THREE.Points(g, m);
    this.starField.frustumCulled = false;
    this.group.add(this.starField);
  }

  update(dt, camera, focus) {
    this.uniforms.uTime.value += dt;
    this.dome.position.copy(camera.position).setY(camera.position.y * 0.2);
    this.starField.position.copy(camera.position);
    if (this.clouds) {
      for (const c of this.clouds.children) {
        c.position.x += c.userData.drift * dt * 8;
        if (c.position.x > 3200) c.position.x = -3200;
      }
    }
    // keep the shadow frustum centred on the player
    if (this.sun && focus) {
      this.sun.position.set(focus.x + 300, 420, focus.z + 380);
      this.sun.target.position.set(focus.x, 0, focus.z);
      this.sun.target.updateMatrixWorld();
    }
  }
}

function mergeSimple(geos) {
  const merged = new THREE.BufferGeometry();
  let total = 0, idxTotal = 0;
  for (const g of geos) {
    total += g.attributes.position.count;
    idxTotal += g.index.count;
  }
  const pos = new Float32Array(total * 3);
  const idx = new Uint32Array(idxTotal);
  let vo = 0, io = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, vo * 3);
    const gi = g.index.array;
    for (let k = 0; k < gi.length; k++) idx[io + k] = gi[k] + vo;
    io += gi.length;
    vo += g.attributes.position.count;
    g.dispose();
  }
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setIndex(new THREE.BufferAttribute(idx, 1));
  merged.computeVertexNormals();
  return merged;
}

function makeCloudTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  for (let i = 0; i < 26; i++) {
    const x = 30 + Math.random() * 196;
    const y = 45 + Math.random() * 45;
    const r = 12 + Math.random() * 40;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.42)');
    g.addColorStop(0.55, 'rgba(255,190,230,0.18)');
    g.addColorStop(1, 'rgba(255,150,220,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
