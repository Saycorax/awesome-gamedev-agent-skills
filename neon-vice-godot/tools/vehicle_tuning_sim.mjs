// Tuning simulator for the car — mirrors scripts/vehicles/car.gd, 60 Hz.
// -------------------------------------------------------------------------
// Plain JavaScript, no dependencies, runs on any Node 18+:
//
//     node tools/vehicle_tuning_sim.mjs
//
// It steps exactly the equations the game steps (throttle/brake/reverse,
// bicycle-model heading, grip-limited slip alignment, drag, rolling drag,
// cornering scrub) and prints the numbers documented in README.md. Change a
// constant here first, see what it does, then copy it into the .tres file.
//
// Godot conventions: forward = -Z, right = +X, +yaw turns the nose left.

const P = {
  mass: 1200,
  wheelbase: 2.7,
  engine: 10000,            // N
  brake: 12500,             // N
  reverseRatio: 0.30,
  topSpeed: 46,             // m/s
  drag: 0.80,               // F = drag * v²
  rolling: 120,             // N
  engineBrake: 35,          // N per (m/s)
  engineBrakeMax: 160,      // N
  steerMax: (30 * Math.PI) / 180,
  steerFalloff: 0.60,
  steerRate: 3.2,           // rad/s at the wheels
  mu: 1.05,                 // lateral grip in g
  handbrakeGrip: 0.25,
  handbrakeYawBoost: 1.25,
  corneringScrub: 0.10,
};

const dt = 1 / 60;
const sub = 4;              // physics sub-steps per frame (car.gd uses 2; 4 is
                            // smoother in a headless sim and the numbers match)

function makeCar() {
  return { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, steer: 0, slip: 0 };
}

function step(c, throttle, steerInput, handbrake) {
  const h = dt / sub;

  for (let s = 0; s < sub; s++) {
    const speed = Math.hypot(c.vx, c.vz);
    const ratio = Math.min(speed / P.topSpeed, 1);

    // 1. steering wheel: rate limited, lock shrinks with speed
    const lock = P.steerMax * (1 - P.steerFalloff * ratio);
    const target = -Math.max(-1, Math.min(1, steerInput)) * lock;
    const d = Math.abs(target - c.steer);
    c.steer += Math.sign(target - c.steer) * Math.min(d, P.steerRate * h);

    // 2. heading: bicycle model, capped by the grip the tyres actually have
    const vLong0 = -c.vx * Math.sin(c.yaw) - c.vz * Math.cos(c.yaw);
    let yawRate = (vLong0 / P.wheelbase) * Math.tan(c.steer);
    const gripYaw = (P.mu * 9.81) / Math.max(Math.abs(vLong0), 2.5);
    yawRate = Math.max(-gripYaw, Math.min(gripYaw, yawRate));
    if (handbrake) yawRate *= P.handbrakeYawBoost;
    c.yaw += yawRate * h;

    // 3. decompose in the new frame: the heading change is now sideways slip
    const sinY = Math.sin(c.yaw);
    const cosY = Math.cos(c.yaw);
    let vLong = -c.vx * sinY - c.vz * cosY;
    let vLat = c.vx * cosY - c.vz * sinY;
    c.slip = Math.atan2(vLat, Math.max(Math.abs(vLong), 0.4));

    // 4. engine / brake / reverse / coasting
    if (throttle > 0.01) {
      vLong += ((P.engine * throttle * (1 - ratio)) / P.mass) * h;
    } else if (throttle < -0.01) {
      if (vLong > 0.6) {
        vLong = Math.max(vLong - (P.brake * Math.abs(throttle) * h) / P.mass, 0);
      } else {
        const fade = Math.max(0, 1 - speed / (P.topSpeed * 0.25));
        vLong += ((P.engine * P.reverseRatio * throttle * fade) / P.mass) * h;
      }
    } else {
      const eb = Math.min(Math.abs(vLong) * P.engineBrake, P.engineBrakeMax) / P.mass * h;
      vLong -= Math.sign(vLong) * Math.min(Math.abs(vLong), eb);
    }
    if (handbrake) {
      const hb = (P.brake * 0.30 * h) / P.mass;
      vLong -= Math.sign(vLong) * Math.min(Math.abs(vLong), hb);
    }
    const drag = (P.drag * vLong * Math.abs(vLong) * h) / P.mass;
    vLong -= Math.sign(vLong) * Math.min(Math.abs(vLong), Math.abs(drag));
    vLong -= Math.sign(vLong) * Math.min(Math.abs(vLong), (P.rolling * h) / P.mass);
    vLong -= vLong * Math.abs(yawRate) * P.corneringScrub * h;

    // 5. lateral grip: pull the velocity vector toward the heading, max mu*g
    const grip = handbrake ? P.handbrakeGrip : 1.0;
    const localSpeed = Math.hypot(vLong, vLat);
    const maxAlign = ((P.mu * 9.81 * grip) / Math.max(localSpeed, 3.0)) * h;
    const align = Math.min(Math.abs(c.slip), maxAlign);
    const newSlip = c.slip - Math.sign(c.slip) * align;
    const sign = vLong >= 0 ? 1 : -1;
    vLong = sign * localSpeed * Math.cos(newSlip);
    vLat = sign * localSpeed * Math.sin(newSlip);

    // 6. back to world space and move
    c.vx = -sinY * vLong + cosY * vLat;
    c.vz = -cosY * vLong - sinY * vLat;
    c.x += c.vx * h;
    c.z += c.vz * h;
  }
}

const kmh = (c) => Math.hypot(c.vx, c.vz) * 3.6;
const run = (throttle, steer, handbrake, seconds, car = makeCar()) => {
  for (let i = 0; i < seconds * 60; i++) step(car, throttle, steer, handbrake);
  return car;
};

// ---------------------------------------------------------------- scenarios
let c = makeCar();
let t100 = null;
let top = 0;
for (let i = 0; i < 40 * 60; i++) {
  step(c, 1, 0, false);
  top = Math.max(top, kmh(c));
  if (t100 === null && kmh(c) >= 100) t100 = (i + 1) / 60;
}
console.log(`0-100 km/h : ${t100.toFixed(2)} s`);
console.log(`top speed  : ${top.toFixed(0)} km/h`);

const launch = run(1, 0, false, 2);
console.log(`2 s launch : ${Math.hypot(launch.x, launch.z).toFixed(1)} m (${kmh(launch).toFixed(0)} km/h)`);

let b = makeCar();
b.vz = -100 / 3.6;
let dist = 0;
let bt = 0;
while (kmh(b) > 0.5 && bt < 20) {
  const z0 = b.z;
  step(b, -1, 0, false);
  dist += Math.abs(b.z - z0);
  bt += dt;
}
console.log(`100-0 km/h : ${dist.toFixed(1)} m in ${bt.toFixed(1)} s`);

// speed differential over one frame = total acceleration, so this also gives
// the lateral g the tyres are actually holding
const turnCar = (() => { const s = makeCar(); s.vz = -60 / 3.6; return s; })();
let peakG = 0;
for (let i = 0; i < 6 * 60; i++) {
  const vx0 = turnCar.vx;
  const vz0 = turnCar.vz;
  step(turnCar, 0.7, 1, false);
  const accel = Math.hypot(turnCar.vx - vx0, turnCar.vz - vz0) / dt;
  peakG = Math.max(peakG, accel / 9.81);
}
console.log(`6 s full lock at 60 km/h: ${((turnCar.yaw * 180) / Math.PI).toFixed(0)} deg, peak ${peakG.toFixed(2)} g, exit ${kmh(turnCar).toFixed(0)} km/h`);

const slow = run(0.35, 1, false, 4, (() => { const s = makeCar(); s.vz = -20 / 3.6; return s; })());
console.log(`4 s full lock at 20 km/h: ${((slow.yaw * 180) / Math.PI).toFixed(0)} deg`);

const drift = run(0.4, 1, true, 2, (() => { const s = makeCar(); s.vz = -80 / 3.6; return s; })());
console.log(`drift 2 s at 80 km/h: ${((drift.yaw * 180) / Math.PI).toFixed(0)} deg, exit ${kmh(drift).toFixed(0)} km/h`);

const rev = run(-1, 0, false, 4);
console.log(`reverse 4 s: ${kmh(rev).toFixed(0)} km/h, travelled ${Math.abs(rev.z).toFixed(1)} m`);

const coast = run(0, 0, false, 5, (() => { const s = makeCar(); s.vz = -18 / 3.6; return s; })());
console.log(`coast 5 s : 18 -> ${kmh(coast).toFixed(0)} km/h`);

const straight = run(0.6, 0, false, 3, (() => { const s = makeCar(); s.vz = -140 / 3.6; return s; })());
console.log(`straight line at 140 km/h: yaw drift ${((straight.yaw * 180) / Math.PI).toFixed(1)} deg`);

const swerve = (() => {
  const s = makeCar();
  s.vz = -100 / 3.6;
  run(0.5, 1, false, 1, s);
  const first = Math.abs(s.yaw);
  run(0, 0, false, 1.5, s);
  return { first, after: Math.abs(s.yaw) };
})();
console.log(`swerve: ${((swerve.first * 180) / Math.PI).toFixed(0)} deg in 1 s, then ${(((swerve.after - swerve.first) * 180) / Math.PI).toFixed(0)} deg of slide`);
