// The yard: terrain per challenge, part placement with snapping and welds,
// running/pausing, scoring, win rules, particles and sound hooks.
import {
  CHALLENGES,
  GRAVITY,
  GROUND_TOP,
  PART_BY_ID,
  SNAP_RADIUS,
  STEP,
  VIEW_W,
} from './config.js';
import { Body, Joint, PhysicsWorld, clamp } from './physics.js';
import { createRandom } from './random.js';

const TAU = Math.PI * 2;
const ANGLE_SNAP = Math.PI / 12;

function snapAngle(angle) {
  return Math.round(angle / ANGLE_SNAP) * ANGLE_SNAP;
}

export class GameWorld {
  constructor(seed = 1) {
    this.seed = seed;
    this.rng = createRandom(seed);
    this.phys = new PhysicsWorld({ gravity: GRAVITY });
    this.particles = [];
    this.preview = null;
    this.hover = null;
    this.selected = 'beam';
    this.screen = 'title';
    this.challengeIndex = 0;
    this.audio = null;
    this.ball = null;
    this.ballHome = null;
    this.shake = 0;
    this.best = 0;
    this.frame = 0;
    this.state = {
      challenge: CHALLENGES[0],
      budget: 0,
      spent: 0,
      score: 0,
      stars: 0,
      won: false,
      running: false,
      launched: false,
      time: 0,
      message: '',
      messageTimer: 0,
      parts: 0,
    };
    this.phys.onBreak = (joint, force) => {
      const p = joint.anchorA();
      this.burst(p.x, p.y, joint.a.material, 16 + Math.min(20, Math.floor(force / 6000)));
      this.smoke(p.x, p.y, 3, 40);
      this.shake = Math.min(10, this.shake + 3);
      this.sound('snap');
    };
    this.phys.onImpact = (x, y, force) => {
      if (force > 6500 && this.particles.length < 420) {
        this.dust(x, y, 3 + Math.min(7, Math.floor(force / 12000)), 32);
      }
    };
    this.loadChallenge(0);
    this.screen = 'title';
    this.state.mode = 'title';
  }

  get challenge() {
    return this.state.challenge;
  }

  sound(name, detail = {}) {
    if (this.audio) this.audio.play(name, detail);
  }

  notify(text, time = 2.6) {
    this.state.message = text;
    this.state.messageTimer = time;
  }

  get remaining() {
    return Math.max(0, this.state.budget - this.state.spent);
  }

  addBody(opts) {
    const body = new Body(opts);
    this.phys.addBody(body);
    return body;
  }

  addJoint(a, b, anchor, type = 'weld', opts = {}) {
    const joint = new Joint(type, a, b, anchor, {
      breakForce: Math.min(a.breakForce ?? Infinity, b.breakForce ?? Infinity, opts.breakForce ?? Infinity),
      ...opts,
    });
    this.phys.addJoint(joint);
    return joint;
  }

  clearYard() {
    this.phys.clear();
    this.particles.length = 0;
    this.preview = null;
    this.ball = null;
    this.ballHome = null;
  }

  loadChallenge(index) {
    const i = ((index % CHALLENGES.length) + CHALLENGES.length) % CHALLENGES.length;
    this.challengeIndex = i;
    const challenge = CHALLENGES[i];
    this.clearYard();
    this.rng = createRandom(this.seed + i * 977);
    const state = this.state;
    state.challenge = challenge;
    state.budget = challenge.budget;
    state.spent = 0;
    state.score = challenge.budget;
    state.stars = 0;
    state.won = false;
    state.running = false;
    state.launched = false;
    state.time = 0;
    state.parts = 0;
    state.message = '';
    state.messageTimer = 0;
    state.mode = this.screen === 'title' ? 'title' : 'build';
    this.selected = 'beam';
    this.buildTerrain(challenge);
  }

  reset() {
    this.loadChallenge(this.challengeIndex);
    if (this.screen !== 'title') {
      this.screen = 'build';
      this.state.mode = 'build';
      this.notify('YARD RESET — BUILD AGAIN');
      this.sound('reset');
    }
  }

  cycleChallenge(delta = 1) {
    this.loadChallenge(this.challengeIndex + delta);
    this.screen = 'build';
    this.state.mode = 'build';
    this.notify(`${this.challenge.name} — ${this.challenge.goal}`, 3.4);
  }

  toTitle() {
    this.screen = 'title';
    this.state.mode = 'title';
    this.state.running = false;
    this.state.won = false;
    this.cancelPlace();
    this.notify('');
  }

  start() {
    this.screen = 'build';
    this.state.mode = 'build';
    this.notify('BUILD MODE — DRAG FROM A BOLT, SPACE TO RUN', 3.6);
    this.sound('start');
  }

  buildTerrain(challenge) {
    const grass = challenge.kind === 'bridge' ? 'cliff' : 'ground';
    const floor = (x, y, w, h, opts = {}) =>
      this.addBody({
        shape: 'rect',
        x,
        y,
        w,
        h,
        isStatic: true,
        kind: 'terrain',
        material: grass,
        friction: 0.96,
        restitution: 0.02,
        ...opts,
      });

    if (challenge.kind === 'bridge') {
      floor(235, GROUND_TOP + 110, 470, 220);
      floor(1045, GROUND_TOP + 110, 470, 220);
      // A lip on each edge makes the gap read as a real chasm.
      floor(462, GROUND_TOP + 16, 24, 32, { material: 'stone' });
      floor(818, GROUND_TOP + 16, 24, 32, { material: 'stone' });
      const ball = this.addBody({
        shape: 'circle',
        x: 214,
        y: GROUND_TOP - 25,
        r: 17,
        density: 0.0026,
        material: 'ball',
        friction: 0.42,
        restitution: 0.12,
        kind: 'ball',
        tag: 'ball',
        name: 'BALL',
      });
      this.ball = ball;
      this.ballHome = { x: ball.x, y: ball.y, vx: 150 };
      this.addBody({
        shape: 'rect',
        x: 56,
        y: GROUND_TOP - 60,
        w: 12,
        h: 120,
        isStatic: true,
        kind: 'terrain',
        material: 'steel',
        friction: 0.8,
      });
      return;
    }

    floor(640, GROUND_TOP + 110, 1400, 220);

    if (challenge.kind === 'sandbox') {
      floor(180, GROUND_TOP - 32, 110, 64, { material: 'stone' });
      floor(1110, GROUND_TOP - 22, 160, 44, { material: 'stone' });
      const ramp = floor(980, GROUND_TOP - 46, 250, 14, { material: 'wood' });
      ramp.angle = -0.18;
      return;
    }

    if (challenge.kind === 'tower') {
      floor(300, GROUND_TOP - 22, 140, 44, { material: 'stone' });
      floor(640, GROUND_TOP - 12, 180, 24, { material: 'wood' });
      floor(980, GROUND_TOP - 22, 140, 44, { material: 'stone' });
      return;
    }

    if (challenge.kind === 'launch') {
      // A long wooden ramp climbing to the right: the run-up for a wheeled rig.
      const ramp = floor(800, GROUND_TOP - 95, 520, 18, { material: 'wood' });
      ramp.angle = -0.36;
      floor(90, GROUND_TOP - 20, 120, 40, { material: 'stone' });
      // A low landing bank on the far side, so the jump reads as a jump.
      floor(1215, GROUND_TOP - 18, 110, 36, { material: 'stone' });
      return;
    }

    if (challenge.kind === 'demolition') {
      // A stone tower on the right, and a wrecking ball waiting on a ramp.
      const blocks = 5;
      let below = null;
      for (let i = 0; i < blocks; i++) {
        const block = this.addBody({
          shape: 'rect',
          x: 820,
          y: GROUND_TOP - 26 - i * 52,
          w: 70,
          h: 52,
          density: 0.0025,
          material: 'stone',
          friction: 0.86,
          breakForce: 80000,
          kind: 'part',
          tag: i === blocks - 1 ? 'target' : 'tower',
          name: 'STONE',
        });
        if (below) {
          this.addJoint(block, below, { x: 820, y: GROUND_TOP - i * 52 }, 'weld', { breakForce: 80000 });
        }
        below = block;
      }
      const ramp = floor(310, GROUND_TOP - 40, 380, 16, { material: 'wood' });
      ramp.angle = 0.1;
      const ball = this.addBody({
        shape: 'circle',
        x: 180,
        y: GROUND_TOP - 85,
        r: 24,
        density: 0.0055,
        material: 'ball',
        friction: 0.35,
        restitution: 0.14,
        kind: 'ball',
        tag: 'ball',
        name: 'WRECKER',
      });
      this.ball = ball;
      this.ballHome = { x: ball.x, y: ball.y, vx: 470 };
    }
  }

  // ---------------------------------------------------------------- building

  selectPart(id) {
    if (PART_BY_ID[id]) {
      this.selected = id;
      this.sound('tick');
    }
  }

  canAfford(part) {
    return part.cost <= this.remaining;
  }

  beginPlace(x, y) {
    if (this.screen === 'title') return false;
    if (this.state.won) return false;
    const part = PART_BY_ID[this.selected];
    if (!this.canAfford(part)) {
      this.notify('NOT ENOUGH COINS FOR THAT PART');
      this.sound('deny');
      return false;
    }
    if (this.state.parts >= 140) {
      this.notify('THE YARD IS FULL');
      this.sound('deny');
      return false;
    }
    this.preview = {
      part,
      start: { x, y },
      end: { x, y },
      pointer: { x, y },
    };
    return true;
  }

  movePlace(x, y) {
    if (!this.preview) return;
    this.preview.end = { x, y };
    this.preview.pointer = { x, y };
  }

  cancelPlace() {
    this.preview = null;
  }

  placementOf(preview) {
    const part = preview.part;
    // The lower clamp rests the part on the yard floor, not the toolbar.
    const maxY = GROUND_TOP - (part.shape === 'circle' ? part.r : part.h / 2);
    const x = clamp(preview.end.x, 24, VIEW_W - 24);
    const y = clamp(preview.end.y, 26, maxY);
    if (part.shape === 'circle') {
      return { x, y, angle: 0, shape: 'circle', r: part.r };
    }
    const dx = preview.end.x - preview.start.x;
    const dy = preview.end.y - preview.start.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 18) {
      return { x: clamp(preview.start.x + part.w / 2, 24, VIEW_W - 24), y: clamp(preview.start.y, 26, maxY), angle: 0, shape: 'rect' };
    }
    const angle = snapAngle(Math.atan2(dy, dx));
    return {
      x: clamp(preview.start.x + Math.cos(angle) * (part.w / 2), 24, VIEW_W - 24),
      y: clamp(preview.start.y + Math.sin(angle) * (part.w / 2), 26, maxY),
      angle,
      shape: 'rect',
    };
  }

  /** The nearest bolt on another part that this new body would weld to. */
  findSnap(body, pointsOverride = null) {
    const points = pointsOverride ? pointsOverride.slice() : [];
    if (!pointsOverride) {
      if (body.shape === 'circle') {
        points.push({ x: body.x, y: body.y });
      } else {
        const c = Math.cos(body.angle);
        const s = Math.sin(body.angle);
        const hw = body.w / 2;
        points.push({ x: body.x - c * hw, y: body.y - s * hw });
        points.push({ x: body.x + c * hw, y: body.y + s * hw });
      }
    }
    let best = null;
    for (const other of this.phys.bodies) {
      if (other === body || other.isStatic || other.kind === 'ball') continue;
      let anchors;
      if (other.shape === 'circle') anchors = [{ x: other.x, y: other.y }];
      else anchors = other.vertices();
      for (const anchor of anchors) {
        for (const p of points) {
          const d = Math.hypot(anchor.x - p.x, anchor.y - p.y);
          if (d <= SNAP_RADIUS && (best === null || d < best.d)) best = { d, other, anchor };
        }
      }
    }
    return best;
  }

  commitPlace() {
    const preview = this.preview;
    if (!preview) return false;
    const part = preview.part;
    if (!this.canAfford(part)) {
      this.cancelPlace();
      this.notify('NOT ENOUGH COINS FOR THAT PART');
      this.sound('deny');
      return false;
    }
    const at = this.placementOf(preview);
    const body = this.addBody({
      shape: part.shape,
      x: at.x,
      y: at.y,
      angle: at.angle,
      w: part.w,
      h: part.h,
      r: part.r,
      density: part.density,
      material: part.material,
      friction: 0.72,
      restitution: 0.04,
      breakForce: part.breakForce,
      lift: part.lift ?? 0,
      kind: 'part',
      name: part.name,
    });
    let snapped = 0;
    if (part.rope) {
      // A rope knots both ends to whatever part is within reach, tying them together.
      const ends = body.shape === 'circle'
        ? [{ x: body.x, y: body.y }]
        : [
            { x: body.x - Math.cos(body.angle) * (body.w / 2), y: body.y - Math.sin(body.angle) * (body.w / 2) },
            { x: body.x + Math.cos(body.angle) * (body.w / 2), y: body.y + Math.sin(body.angle) * (body.w / 2) },
          ];
      const tied = new Set();
      for (const end of ends) {
        const snap = this.findSnap(body, [end]);
        if (!snap || tied.has(snap.other)) continue;
        tied.add(snap.other);
        this.addJoint(snap.other, body, snap.anchor, 'weld', {
          breakForce: Math.min(part.breakForce, snap.other.breakForce ?? Infinity),
        });
        snapped += 1;
      }
    } else {
      const snap = this.findSnap(body);
      if (snap) {
        const pin = part.shape === 'circle' || snap.other.shape === 'circle';
        const jointType = part.motor ? 'motor' : part.rigid || !pin ? 'weld' : 'revolute';
        this.addJoint(snap.other, body, snap.anchor, jointType, {
          breakForce: Math.min(part.breakForce, snap.other.breakForce ?? Infinity),
          motorSpeed: part.motorSpeed ?? 0,
          maxTorque: part.maxTorque ?? 0,
        });
        snapped = 1;
      }
    }
    if (snapped > 0) this.sound(part.motor ? 'motor' : 'snap');
    else this.sound('place');
    this.state.spent += part.cost;
    this.state.parts += 1;
    this.state.score = this.remaining;
    this.preview = null;
    this.dust(at.x, at.y, 4, 16);
    return true;
  }

  // ---------------------------------------------------------------- running

  setRunning(on) {
    if (this.state.won) return;
    if (on && !this.state.launched && this.ball) {
      this.ball.vx = this.ballHome?.vx ?? 150;
      this.state.launched = true;
      this.sound('launch');
    }
    this.state.running = on;
    this.sound(on ? 'run' : 'pause');
    if (on) this.notify('');
  }

  toggleRun() {
    this.setRunning(!this.state.running);
  }

  /** Step the simulation once, tick particles and check the win rules. */
  step(dt = STEP) {
    this.frame += 1;
    this.phys.step(dt);
    this.state.time += dt;
    this.updateParticles(dt);
    this.shake *= 0.86;
    if (this.state.messageTimer > 0) {
      this.state.messageTimer -= dt;
      if (this.state.messageTimer <= 0) this.state.message = '';
    }
    this.checkWin();
  }

  simulate(seconds) {
    const steps = Math.max(1, Math.round(seconds / STEP));
    for (let i = 0; i < steps; i++) this.step(STEP);
  }

  checkWin() {
    const s = this.state;
    if (s.won) return;
    const kind = s.challenge.kind;

    if (kind === 'tower') {
      const parts = this.phys.bodies.filter((b) => b.kind === 'part');
      if (parts.length > 0) {
        const top = Math.min(...parts.map((b) => b.top()));
        if (top < s.challenge.beaconY) this.finish('A part broke the beacon line.');
      }
      return;
    }

    if (kind === 'bridge') {
      if (!this.ball) return;
      if (this.ball.x > 1002 && this.ball.y < GROUND_TOP + 30) {
        this.finish('The ball rolled across to the flag.');
      } else if (this.ball.y > 850) {
        this.ball.x = this.ballHome.x;
        this.ball.y = this.ballHome.y;
        this.ball.vx = this.ballHome.vx;
        this.ball.vy = 0;
        this.ball.av = 0;
        s.launched = true;
        this.notify('THE BALL FELL IN — TRY A LONGER DECK');
        this.sound('deny');
      }
      return;
    }

    if (kind === 'launch') {
      // A wheel that is high off the yard and still travelling has left the ramp.
      const airborne = this.phys.bodies.some(
        (b) => b.kind === 'part' && b.shape === 'circle' && (b.material === 'steel' || b.material === 'motor') && b.y < GROUND_TOP - 150 && Math.abs(b.vx) > 30,
      );
      if (airborne) this.finish('The rig launched clean off the ramp.');
      return;
    }

    if (kind === 'demolition') {
      const target = this.phys.bodies.find((b) => b.tag === 'target');
      if (target && (target.y > 500 || Math.abs(target.angle) > 0.7)) {
        this.finish('The stone tower came down.');
      }
    }
  }

  finish(message) {
    const s = this.state;
    if (s.won) return;
    s.won = true;
    s.running = false;
    const spentRatio = s.budget > 0 ? s.spent / s.budget : 1;
    s.stars = spentRatio <= 0.45 ? 3 : spentRatio <= 0.72 ? 2 : 1;
    const timeBonus = Math.max(0, Math.round(120 - s.time * 5));
    s.score = this.remaining + 80 + timeBonus;
    s.message = message;
    s.messageTimer = 8;
    if (s.score > this.best) this.best = s.score;
    this.sound('win');
  }

  // ---------------------------------------------------------------- particles

  spawnParticle(p) {
    if (this.particles.length > 560) this.particles.shift();
    this.particles.push({
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      life: p.life,
      maxLife: p.life,
      size: p.size,
      color: p.color,
      spin: p.spin ?? 0,
      angle: p.angle ?? 0,
      kind: p.kind ?? 'dust',
    });
  }

  dust(x, y, count = 6, spread = 30) {
    const rng = this.rng;
    for (let i = 0; i < count; i++) {
      const a = rng.range(0, TAU);
      const v = rng.range(10, spread);
      this.spawnParticle({
        x: x + rng.range(-6, 6),
        y: y + rng.range(-6, 6),
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - rng.range(0, 40),
        life: rng.range(0.5, 1.1),
        size: rng.range(2, 7),
        color: 'rgba(188, 160, 122, 0.72)',
        kind: 'dust',
      });
    }
  }

  burst(x, y, material, count = 10) {
    const rng = this.rng;
    const color = material === 'stone' ? '#9aa6b3' : material === 'steel' || material === 'motor' ? '#a9bccd' : '#d09a5e';
    for (let i = 0; i < count; i++) {
      const a = rng.range(0, TAU);
      const v = rng.range(40, 220);
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - rng.range(20, 90),
        life: rng.range(0.7, 1.5),
        size: rng.range(4, 11),
        color: i % 3 === 0 ? '#ffca7a' : color,
        spin: rng.range(-9, 9),
        angle: rng.range(0, TAU),
        kind: i % 3 === 0 ? 'spark' : 'debris',
      });
    }
    this.dust(x, y, Math.ceil(count * 0.7), 40);
  }

  smoke(x, y, count = 3, spread = 34) {
    const rng = this.rng;
    for (let i = 0; i < count; i++) {
      this.spawnParticle({
        x: x + rng.range(-8, 8),
        y: y + rng.range(-8, 8),
        vx: rng.range(-spread * 0.4, spread * 0.4),
        vy: rng.range(-52, -12),
        life: rng.range(0.9, 1.8),
        size: rng.range(7, 14),
        color: 'rgba(188, 176, 160, 0.36)',
        kind: 'smoke',
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      const drag = p.kind === 'dust' ? 0.92 : p.kind === 'smoke' ? 0.96 : 0.995;
      p.vx *= drag;
      const pull = p.kind === 'dust' ? 90 : p.kind === 'smoke' ? -46 : 520;
      p.vy = p.vy * drag + pull * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
    }
  }

  // ---------------------------------------------------------------- helpers for shots

  /** A cost-free part, for staged scenes. */
  spawnPart(partId, x, y, angle = 0) {
    const part = PART_BY_ID[partId];
    return this.addBody({
      shape: part.shape,
      x,
      y,
      angle,
      w: part.w,
      h: part.h,
      r: part.r,
      density: part.density,
      material: part.material,
      friction: 0.72,
      restitution: 0.04,
      breakForce: part.breakForce,
      lift: part.lift ?? 0,
      kind: 'part',
      name: part.name,
    });
  }

  partAt(partId, x, y, angle = 0) {
    const body = this.spawnPart(partId, x, y, angle);
    this.state.parts += 1;
    this.state.spent += PART_BY_ID[partId].cost;
    this.state.score = this.remaining;
    return body;
  }

  topOfParts() {
    const parts = this.phys.bodies.filter((b) => b.kind === 'part');
    if (parts.length === 0) return GROUND_TOP;
    return Math.min(...parts.map((b) => b.top()));
  }

  flagPosition() {
    return { x: 1046, y: GROUND_TOP };
  }
}
