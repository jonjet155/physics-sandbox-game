// The engine: convex bodies, SAT collisions with clipping, sequential impulses,
// welds and revolute joints that snap under stress, and torque motors.
//
// Screen space: x grows right, y grows down, so a positive angle turns clockwise.
// One unit is one design pixel; gravity is about 1500 px/s^2.

const EPS = 1e-6;
const LINEAR_DAMPING = 0.9993;
const ANGULAR_DAMPING = 0.9988;
const VELOCITY_ITERATIONS = 10;
const POSITION_ITERATIONS = 4;
const POSITION_PERCENT = 0.42;
const PENETRATION_SLOP = 0.5;
const RESTING_SPEED = 55;

let nextBodyId = 1;
const pairKey = (a, b) => (a.id < b.id ? `${a.id}:${b.id}` : `${b.id}:${a.id}`);

export const vec = (x = 0, y = 0) => ({ x, y });
export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a, s) => ({ x: a.x * s, y: a.y * s });
export const dot = (a, b) => a.x * b.x + a.y * b.y;
export const cross = (a, b) => a.x * b.y - a.y * b.x;
export const crossSV = (s, v) => ({ x: -s * v.y, y: s * v.x });
export const length = (a) => Math.hypot(a.x, a.y);
export const normalize = (a) => {
  const l = Math.hypot(a.x, a.y);
  return l > EPS ? { x: a.x / l, y: a.y / l } : { x: 0, y: 0 };
};
export const rotate = (v, angle) => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
};
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** A rigid convex body: a rectangle or a disc. */
export class Body {
  constructor(opts) {
    this.id = nextBodyId++;
    this.shape = opts.shape === 'circle' ? 'circle' : 'rect';
    this.x = opts.x ?? 0;
    this.y = opts.y ?? 0;
    this.angle = opts.angle ?? 0;
    this.vx = 0;
    this.vy = 0;
    this.av = 0;
    this.isStatic = Boolean(opts.isStatic);
    this.friction = opts.friction ?? 0.68;
    this.restitution = opts.restitution ?? 0.04;
    this.material = opts.material ?? 'wood';
    this.kind = opts.kind ?? 'part';
    this.tag = opts.tag ?? '';
    this.name = opts.name ?? '';
    this.density = opts.density ?? 0.0015;
    // Upward acceleration (px/s^2), for balloons. Above gravity, the body rises.
    this.lift = opts.lift ?? 0;

    if (this.shape === 'circle') {
      this.r = opts.r ?? 20;
      const area = Math.PI * this.r * this.r;
      const mass = this.isStatic ? 0 : area * this.density;
      this.mass = mass;
      this.inertia = 0.5 * mass * this.r * this.r;
    } else {
      this.w = opts.w ?? 40;
      this.h = opts.h ?? 20;
      const mass = this.isStatic ? 0 : this.w * this.h * this.density;
      this.mass = mass;
      this.inertia = (mass * (this.w * this.w + this.h * this.h)) / 12;
    }
    this.invMass = this.isStatic || this.mass === 0 ? 0 : 1 / this.mass;
    this.invInertia = this.isStatic || this.inertia === 0 ? 0 : 1 / this.inertia;
  }

  get pos() {
    return { x: this.x, y: this.y };
  }

  /** The corners of a rectangle body, world space, clockwise on screen. */
  vertices() {
    if (this.shape === 'circle') return [];
    const hw = this.w / 2;
    const hh = this.h / 2;
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const raw = [
      { x: -hw, y: -hh },
      { x: hw, y: -hh },
      { x: hw, y: hh },
      { x: -hw, y: hh },
    ];
    return raw.map((p) => ({
      x: this.x + p.x * c - p.y * s,
      y: this.y + p.x * s + p.y * c,
    }));
  }

  halfExtents() {
    return { hw: this.w / 2, hh: this.h / 2 };
  }

  localToWorld(p) {
    return add({ x: this.x, y: this.y }, rotate(p, this.angle));
  }

  worldToLocal(p) {
    const d = sub(p, { x: this.x, y: this.y });
    const c = Math.cos(-this.angle);
    const s = Math.sin(-this.angle);
    return { x: d.x * c - d.y * s, y: d.x * s + d.y * c };
  }

  applyImpulse(ix, iy, px, py) {
    if (this.invMass === 0) return;
    this.vx += ix * this.invMass;
    this.vy += iy * this.invMass;
    const rx = px - this.x;
    const ry = py - this.y;
    this.av += (rx * iy - ry * ix) * this.invInertia;
  }

  /** World-space top edge y. */
  top() {
    if (this.shape === 'circle') return this.y - this.r;
    const hw = this.w / 2;
    const hh = this.h / 2;
    const c = Math.abs(Math.cos(this.angle));
    const s = Math.abs(Math.sin(this.angle));
    return this.y - (hw * s + hh * c);
  }

  bounds() {
    if (this.shape === 'circle') {
      return { minX: this.x - this.r, maxX: this.x + this.r, minY: this.y - this.r, maxY: this.y + this.r };
    }
    const vs = this.vertices();
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const v of vs) {
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.y > maxY) maxY = v.y;
    }
    return { minX, maxX, minY, maxY };
  }
}

function edgeOutward(verts, i, center) {
  const a = verts[i];
  const b = verts[(i + 1) % verts.length];
  let n = { x: b.y - a.y, y: -(b.x - a.x) };
  const l = Math.hypot(n.x, n.y);
  n = l > EPS ? { x: n.x / l, y: n.y / l } : { x: 1, y: 0 };
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  if ((mx - center.x) * n.x + (my - center.y) * n.y < 0) n = { x: -n.x, y: -n.y };
  return n;
}

function projection(verts, axis) {
  let min = Infinity;
  let max = -Infinity;
  for (const v of verts) {
    const d = v.x * axis.x + v.y * axis.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function closestOnSegment(p, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const l2 = abx * abx + aby * aby;
  if (l2 < EPS) return a;
  let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / l2;
  t = clamp(t, 0, 1);
  return { x: a.x + abx * t, y: a.y + aby * t };
}

/** Keep the points of a segment on the side of a plane where dot(p, n) <= offset. */
function clipToPlane(points, n, offset) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    const dp = p.x * n.x + p.y * n.y - offset;
    const dq = q.x * n.x + q.y * n.y - offset;
    if (dp <= 0) out.push(p);
    if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
      const t = dp / (dp - dq);
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    }
  }
  return out;
}

/** A rectangle against a rectangle: SAT, then the incident edge clipped by the reference edge. */
function polyPoly(a, b) {
  const va = a.vertices();
  const vb = b.vertices();
  const ca = a.pos;
  const cb = b.pos;
  let best = { depth: Infinity, axis: null, fromA: true };

  for (let i = 0; i < va.length; i++) {
    const n = edgeOutward(va, i, ca);
    const pa = projection(va, n);
    const pb = projection(vb, n);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < best.depth) best = { depth: overlap, axis: n, fromA: true };
  }
  for (let i = 0; i < vb.length; i++) {
    const n = edgeOutward(vb, i, cb);
    const pa = projection(va, n);
    const pb = projection(vb, n);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < best.depth) best = { depth: overlap, axis: n, fromA: false };
  }

  let axis = best.axis;
  if (dot(axis, sub(cb, ca)) < 0) axis = { x: -axis.x, y: -axis.y };

  const ref = best.fromA ? a : b;
  const inc = best.fromA ? b : a;
  const refVerts = best.fromA ? va : vb;
  const incVerts = best.fromA ? vb : va;
  const towardInc = best.fromA ? normalize(sub(cb, ca)) : normalize(sub(ca, cb));

  let refIndex = 0;
  let bestDot = -Infinity;
  for (let i = 0; i < refVerts.length; i++) {
    const n = edgeOutward(refVerts, i, ref.pos);
    const d = dot(n, towardInc);
    if (d > bestDot) {
      bestDot = d;
      refIndex = i;
    }
  }
  const r1 = refVerts[refIndex];
  const r2 = refVerts[(refIndex + 1) % refVerts.length];
  const refNormal = edgeOutward(refVerts, refIndex, ref.pos);

  let incIndex = 0;
  let worst = Infinity;
  for (let i = 0; i < incVerts.length; i++) {
    const n = edgeOutward(incVerts, i, inc.pos);
    const d = dot(n, refNormal);
    if (d < worst) {
      worst = d;
      incIndex = i;
    }
  }
  let incident = [incVerts[incIndex], incVerts[(incIndex + 1) % incVerts.length]];

  const tangent = normalize(sub(r2, r1));
  incident = clipToPlane(incident, { x: -tangent.x, y: -tangent.y }, -dot(r1, tangent));
  incident = clipToPlane(incident, tangent, dot(r2, tangent));

  const points = [];
  for (const p of incident) {
    const sep = dot(sub(p, r1), refNormal);
    if (sep <= 0.5) points.push({ x: p.x, y: p.y, pen: Math.max(0, -sep) });
  }
  if (points.length === 0) {
    const mid = { x: (r1.x + r2.x) / 2, y: (r1.y + r2.y) / 2 };
    const sep = dot(sub(mid, r1), refNormal);
    points.push({ x: mid.x, y: mid.y, pen: Math.max(0.05, -sep) });
  }
  return { normal: axis, points };
}

function circleCircle(a, b) {
  const d = sub(b.pos, a.pos);
  const dist = length(d);
  const sum = a.r + b.r;
  if (dist > sum) return null;
  const n = dist > EPS ? scale(d, 1 / dist) : { x: 0, y: -1 };
  const pen = sum - dist;
  return {
    normal: n,
    points: [{ x: a.x + n.x * (a.r - pen * 0.5), y: a.y + n.y * (a.r - pen * 0.5), pen }],
  };
}

function circlePoly(circle, poly) {
  const verts = poly.vertices();
  let closest = null;
  let bestD2 = Infinity;
  let nearestEdge = 0;
  let nearestSep = Infinity;
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    const q = closestOnSegment(circle.pos, a, b);
    const d2 = (q.x - circle.x) ** 2 + (q.y - circle.y) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      closest = q;
      nearestEdge = i;
      const n = edgeOutward(verts, i, poly.pos);
      nearestSep = dot(sub(circle.pos, a), n);
    }
  }
  const dist = Math.sqrt(bestD2);
  if (nearestSep > 0) {
    if (dist > circle.r) return null;
    const n = dist > EPS ? scale(sub(closest, circle.pos), 1 / dist) : edgeOutward(verts, nearestEdge, poly.pos);
    return { normal: n, points: [{ x: closest.x, y: closest.y, pen: circle.r - dist }] };
  }
  // Center inside the polygon: push out through the nearest face.
  const outward = edgeOutward(verts, nearestEdge, poly.pos);
  return {
    normal: { x: -outward.x, y: -outward.y },
    points: [{ x: closest.x, y: closest.y, pen: circle.r - nearestSep }],
  };
}

/** A contact manifold, or null. `normal` points from a to b. */
export function collide(a, b) {
  let m = null;
  if (a.shape === 'circle' && b.shape === 'circle') m = circleCircle(a, b);
  else if (a.shape === 'circle') m = circlePoly(a, b);
  else if (b.shape === 'circle') {
    m = circlePoly(b, a);
    if (m) m = { normal: { x: -m.normal.x, y: -m.normal.y }, points: m.points };
  } else m = polyPoly(a, b);
  if (!m) return null;
  m.a = a;
  m.b = b;
  m.restitution = Math.min(a.restitution, b.restitution);
  m.friction = Math.sqrt(a.friction * b.friction);
  for (const p of m.points) {
    p.normalImpulse = 0;
    p.tangentImpulse = 0;
  }
  const rvx = b.vx - b.av * (m.points[0].y - b.y) - (a.vx - a.av * (m.points[0].y - a.y));
  const rvy = b.vy + b.av * (m.points[0].x - b.x) - (a.vy + a.av * (m.points[0].x - a.x));
  const approach = rvx * m.normal.x + rvy * m.normal.y;
  m.bounce = approach < -RESTING_SPEED ? -approach * m.restitution : 0;
  return m;
}

/** A weld (rigid) or revolute (pin) connection, optionally motorised. */
export class Joint {
  constructor(type, a, b, anchor, opts = {}) {
    this.type = type;
    this.a = a;
    this.b = b;
    this.la = a.worldToLocal(anchor);
    this.lb = b.worldToLocal(anchor);
    this.anchor = { x: anchor.x, y: anchor.y };
    this.restAngle = b.angle - a.angle;
    this.breakForce = opts.breakForce ?? Infinity;
    this.motorSpeed = opts.motorSpeed ?? 0;
    this.maxTorque = opts.maxTorque ?? 0;
    this.force = 0;
    this.broken = false;
    this.age = 0;
  }

  anchorA() {
    return this.a.localToWorld(this.la);
  }

  anchorB() {
    return this.b.localToWorld(this.lb);
  }
}

export class PhysicsWorld {
  constructor(opts = {}) {
    this.gravity = opts.gravity ?? 1500;
    this.bodies = [];
    this.joints = [];
    this.onBreak = null;
    this.onImpact = null;
    this.jointedPairs = new Set();
  }

  addBody(body) {
    this.bodies.push(body);
    return body;
  }

  addJoint(joint) {
    this.joints.push(joint);
    this.jointedPairs.add(pairKey(joint.a, joint.b));
    return joint;
  }

  removeJoint(joint) {
    const at = this.joints.indexOf(joint);
    if (at >= 0) this.joints.splice(at, 1);
    this.jointedPairs.delete(pairKey(joint.a, joint.b));
  }

  clear() {
    this.bodies.length = 0;
    this.joints.length = 0;
    this.jointedPairs.clear();
  }

  detect() {
    const contacts = [];
    const bodies = this.bodies;
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      const ba = a.bounds();
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (a.isStatic && b.isStatic) continue;
        if (this.jointedPairs.has(pairKey(a, b))) continue;
        const bb = b.bounds();
        if (ba.maxX < bb.minX || bb.maxX < ba.minX || ba.maxY < bb.minY || bb.maxY < ba.minY) continue;
        const m = collide(a, b);
        if (m) contacts.push(m);
      }
    }
    return contacts;
  }

  solveJointVelocity(joint) {
    if (joint.broken) return 0;
    const a = joint.a;
    const b = joint.b;
    const ra = rotate(joint.la, a.angle);
    const rb = rotate(joint.lb, b.angle);

    const rvx = b.vx - b.av * rb.y - (a.vx - a.av * ra.y);
    const rvy = b.vy + b.av * rb.x - (a.vy + a.av * ra.x);

    const k11 = a.invMass + b.invMass + a.invInertia * ra.y * ra.y + b.invInertia * rb.y * rb.y;
    const k12 = -a.invInertia * ra.x * ra.y - b.invInertia * rb.x * rb.y;
    const k22 = a.invMass + b.invMass + a.invInertia * ra.x * ra.x + b.invInertia * rb.x * rb.x;
    const det = k11 * k22 - k12 * k12;
    if (Math.abs(det) < EPS) return 0;
    const ix = -(k22 * rvx - k12 * rvy) / det;
    const iy = -(k11 * rvy - k12 * rvx) / det;

    a.vx -= ix * a.invMass;
    a.vy -= iy * a.invMass;
    a.av -= (ra.x * iy - ra.y * ix) * a.invInertia;
    b.vx += ix * b.invMass;
    b.vy += iy * b.invMass;
    b.av += (rb.x * iy - rb.y * ix) * b.invInertia;

    if (joint.type === 'weld') {
      const relAv = b.av - a.av;
      const kAng = a.invInertia + b.invInertia;
      if (kAng > EPS) {
        const jAng = -relAv / kAng;
        a.av -= jAng * a.invInertia;
        b.av += jAng * b.invInertia;
      }
    } else if (joint.maxTorque > 0) {
      // A motor spins its wheel only: the reaction torque is not fed back into
      // the chassis, so a driven cart accelerates on traction instead of
      // backflipping off the joint.
      if (b.invInertia > EPS) {
        const target = joint.motorSpeed;
        let jAng = (target - b.av) / b.invInertia;
        const limit = joint.maxTorque * (1 / 120);
        jAng = clamp(jAng, -limit, limit);
        b.av += jAng * b.invInertia;
      }
    }
    return Math.hypot(ix, iy);
  }

  solveContactVelocity(c) {
    const a = c.a;
    const b = c.b;
    const n = c.normal;
    const t = { x: -n.y, y: n.x };
    for (const p of c.points) {
      const rax = p.x - a.x;
      const ray = p.y - a.y;
      const rbx = p.x - b.x;
      const rby = p.y - b.y;

      const dvx = b.vx - b.av * rby - (a.vx - a.av * ray);
      const dvy = b.vy + b.av * rbx - (a.vy + a.av * rax);

      const rnA = rax * n.y - ray * n.x;
      const rnB = rbx * n.y - rby * n.x;
      const kn = a.invMass + b.invMass + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
      if (kn < EPS) continue;

      const vn = dvx * n.x + dvy * n.y;
      const target = Math.max(0, c.bounce - vn);
      let jn = target / kn;
      const old = p.normalImpulse;
      p.normalImpulse = Math.max(0, old + jn);
      jn = p.normalImpulse - old;

      a.vx -= jn * n.x * a.invMass;
      a.vy -= jn * n.y * a.invMass;
      a.av -= (rax * (jn * n.y) - ray * (jn * n.x)) * a.invInertia;
      b.vx += jn * n.x * b.invMass;
      b.vy += jn * n.y * b.invMass;
      b.av += (rbx * (jn * n.y) - rby * (jn * n.x)) * b.invInertia;

      const rtA = rax * t.y - ray * t.x;
      const rtB = rbx * t.y - rby * t.x;
      const kt = a.invMass + b.invMass + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB;
      if (kt > EPS) {
        const vt = dvx * t.x + dvy * t.y;
        let jt = -vt / kt;
        const maxF = c.friction * p.normalImpulse;
        const oldT = p.tangentImpulse;
        p.tangentImpulse = clamp(oldT + jt, -maxF, maxF);
        jt = p.tangentImpulse - oldT;

        a.vx -= jt * t.x * a.invMass;
        a.vy -= jt * t.y * a.invMass;
        a.av -= (rax * (jt * t.y) - ray * (jt * t.x)) * a.invInertia;
        b.vx += jt * t.x * b.invMass;
        b.vy += jt * t.y * b.invMass;
        b.av += (rbx * (jt * t.y) - rby * (jt * t.x)) * b.invInertia;
      }
    }
  }

  correctPositions(contacts) {
    for (let iter = 0; iter < POSITION_ITERATIONS; iter++) {
      for (const c of contacts) {
        const a = c.a;
        const b = c.b;
        const inv = a.invMass + b.invMass;
        if (inv < EPS) continue;
        let pen = 0;
        for (const p of c.points) pen = Math.max(pen, p.pen);
        const mag = (Math.max(pen - PENETRATION_SLOP, 0) * POSITION_PERCENT) / inv;
        const cx = c.normal.x * mag;
        const cy = c.normal.y * mag;
        a.x -= cx * a.invMass;
        a.y -= cy * a.invMass;
        b.x += cx * b.invMass;
        b.y += cy * b.invMass;
      }
      for (const joint of this.joints) {
        if (joint.broken) continue;
        const a = joint.a;
        const b = joint.b;
        const ra = rotate(joint.la, a.angle);
        const rb = rotate(joint.lb, b.angle);
        const dx = b.x + rb.x - (a.x + ra.x);
        const dy = b.y + rb.y - (a.y + ra.y);
        const inv = a.invMass + b.invMass;
        if (inv > EPS) {
          const px = (dx * 0.5) / inv;
          const py = (dy * 0.5) / inv;
          a.x += px * a.invMass;
          a.y += py * a.invMass;
          b.x -= px * b.invMass;
          b.y -= py * b.invMass;
        }
        if (joint.type === 'weld') {
          const err = b.angle - a.angle - joint.restAngle;
          const kAng = a.invInertia + b.invInertia;
          if (kAng > EPS) {
            const corr = (err * 0.35) / kAng;
            a.angle += corr * a.invInertia;
            b.angle -= corr * b.invInertia;
          }
        }
      }
    }
  }

  /** One fixed step. Returns the contacts that carried a heavy impact. */
  step(dt) {
    const bodies = this.bodies;
    for (const b of bodies) {
      if (b.isStatic) continue;
      b.vy += (this.gravity - b.lift) * dt;
      b.vx *= LINEAR_DAMPING;
      b.vy *= LINEAR_DAMPING;
      b.av *= ANGULAR_DAMPING;
    }

    const contacts = this.detect();
    for (const joint of this.joints) joint.force = 0;

    for (let iter = 0; iter < VELOCITY_ITERATIONS; iter++) {
      for (const joint of this.joints) {
        const force = this.solveJointVelocity(joint);
        if (force > joint.force) joint.force = force;
      }
      for (const c of contacts) this.solveContactVelocity(c);
    }

    for (const b of bodies) {
      if (b.isStatic) continue;
      const max = 3200;
      if (b.vx > max) b.vx = max;
      if (b.vx < -max) b.vx = -max;
      if (b.vy > max) b.vy = max;
      if (b.vy < -max) b.vy = -max;
      if (b.av > 90) b.av = 90;
      if (b.av < -90) b.av = -90;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.av * dt;
    }

    this.correctPositions(contacts);

    // Joints that took too much force this step snap; break the whole group of
    // very old brittle joints at once so a collapse is readable, not a crawl.
    for (const joint of this.joints.slice()) {
      joint.age += dt;
      if (joint.broken) continue;
      const force = joint.force / dt;
      if (force > joint.breakForce) {
        joint.broken = true;
        this.removeJoint(joint);
        if (this.onBreak) this.onBreak(joint, force);
      }
    }

    if (this.onImpact) {
      for (const c of contacts) {
        let total = 0;
        for (const p of c.points) total += p.normalImpulse;
        const speed = total / dt;
        if (speed > 4200) {
          const p = c.points[0];
          this.onImpact(p.x, p.y, speed, c);
        }
      }
    }
    return contacts;
  }
}
