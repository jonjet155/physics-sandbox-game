// Deterministic staged scenes for ?shot=1..4. Each one builds the real bodies,
// runs the real engine for a fixed number of steps, and leaves the world in the
// exact pose the screenshot should capture. No user input, no randomness.
import { GROUND_TOP, PART_BY_ID, STEP } from './config.js';

function prepare(world, challengeIndex) {
  world.loadChallenge(challengeIndex);
  world.screen = 'build';
  world.state.mode = 'build';
  world.state.running = false;
  world.state.won = false;
  world.state.launched = false;
  world.state.message = '';
  world.state.messageTimer = 0;
}

function part(world, id, x, y, angle = 0) {
  return world.partAt(id, x, y, angle);
}

function weld(world, a, b, x, y, breakForce = 200000) {
  return world.addJoint(a, b, { x, y }, 'weld', { breakForce });
}

function axle(world, a, b, x, y, opts = {}) {
  return world.addJoint(a, b, { x, y }, opts.motor ? 'motor' : 'revolute', {
    breakForce: 90000,
    ...opts,
  });
}

function staticAt(world, x, y) {
  return world.phys.bodies.find((b) => {
    if (b.kind !== 'terrain') return false;
    const bounds = b.bounds();
    return x >= bounds.minX && x <= bounds.maxX && y >= bounds.minY && y <= bounds.maxY;
  });
}

/** Two vertical legs on a stone base, crossbars between them. */
function latticeTower(world, cx, baseY, levels, opts = {}) {
  const force = opts.breakForce ?? 260000;
  const base = part(world, 'stone', cx, baseY);
  // Keep the legs over the 70px base stone, or the weld corrections tip it.
  const leftX = cx - 24;
  const rightX = cx + 24;
  let lowerLeft = base;
  let lowerRight = base;
  let lowerAnchor = { left: { x: leftX, y: baseY - 26 }, right: { x: rightX, y: baseY - 26 } };
  const beams = [];
  for (let i = 0; i < levels; i++) {
    const centerY = baseY - 26 - 60 - i * 120;
    const left = part(world, 'beam', leftX, centerY, Math.PI / 2);
    const right = part(world, 'beam', rightX, centerY, Math.PI / 2);
    weld(world, lowerLeft, left, lowerAnchor.left.x, lowerAnchor.left.y, force);
    weld(world, lowerRight, right, lowerAnchor.right.x, lowerAnchor.right.y, force);
    beams.push(left, right);
    lowerLeft = left;
    lowerRight = right;
    lowerAnchor = { left: { x: leftX, y: centerY - 60 }, right: { x: rightX, y: centerY - 60 } };
    if (i % 2 === 0 || opts.allCrossbars) {
      const barY = centerY + 30;
      const bar = part(world, 'beam', cx, barY);
      weld(world, left, bar, leftX, barY, force);
      weld(world, right, bar, rightX, barY, force);
      beams.push(bar);
    }
  }
  return { base, beams, leftX, rightX, last: lowerAnchor, lastLeft: lowerLeft, lastRight: lowerRight };
}

function wheeledRig(world, cx, driveSide = 'right') {
  // The deck rides above the wheel tops instead of swallowing them.
  const deck = part(world, 'plank', cx, GROUND_TOP - 49);
  const leftX = cx - 50;
  const rightX = cx + 50;
  const leftMotor = driveSide === 'left';
  const left = part(world, leftMotor ? 'motor' : 'wheel', leftX, leftMotor ? GROUND_TOP - 23 : GROUND_TOP - 21);
  const right = part(world, 'wheel', rightX, GROUND_TOP - 21);
  axle(world, deck, left, leftX, left.y, leftMotor ? { motor: true, motorSpeed: 15, maxTorque: 110000 } : {});
  axle(world, deck, right, rightX, GROUND_TOP - 21);
  return { deck, wheels: [left, right] };
}

// ---------------------------------------------------------------- 1 · title

function titleScene(world) {
  prepare(world, 0);

  // A finished little yard behind the wordmark: lattice tower, cart, loose stock.
  const tower = latticeTower(world, 900, GROUND_TOP - 26, 2);
  part(world, 'plank', 900, tower.last.left.y - 7, 0.04);
  wheeledRig(world, 700, 'right');

  part(world, 'beam', 590, GROUND_TOP - 9, -0.08);
  const stock = part(world, 'stone', 500, GROUND_TOP - 26);
  const lean = part(world, 'plank', 560, GROUND_TOP - 76, -0.42);
  weld(world, lean, stock, 500, GROUND_TOP - 52, 200000);

  world.screen = 'title';
  world.state.mode = 'title';
  world.state.running = false;
  world.state.message = '';
  world.state.stars = 0;
  world.selected = 'beam';
  world.frame = 40;
}

// ---------------------------------------------------------------- 2 · build

function buildScene(world) {
  prepare(world, 0);
  world.screen = 'build';
  world.state.mode = 'build';
  world.state.running = false;

  // A half-finished lattice tower on the left, resting on a stone footing.
  const tower = latticeTower(world, 330, GROUND_TOP - 26, 2);

  // A cart waiting in the yard, and loose stock lying about.
  wheeledRig(world, 800, 'right');
  part(world, 'stone', 560, GROUND_TOP - 26);
  part(world, 'beam', 250, GROUND_TOP - 10, 0.12);
  part(world, 'plank', 620, GROUND_TOP - 7, -0.04);

  // The in-progress drag: a vertical beam about to extend the tower, snapped to
  // the top bolt of the left leg.
  const topLeft = tower.last.left;
  world.selected = 'beam';
  world.preview = {
    part: PART_BY_ID.beam,
    start: { x: topLeft.x, y: topLeft.y - 120 },
    end: { x: topLeft.x, y: topLeft.y + 12 },
    pointer: { x: topLeft.x, y: topLeft.y + 12 },
  };

  world.state.message = '';
  world.state.messageTimer = 0;
}

// ---------------------------------------------------------------- 3 · collapse

function collapseScene(world) {
  prepare(world, 0);
  world.screen = 'build';

  const tower = latticeTower(world, 640, GROUND_TOP - 26, 3, { allCrossbars: true, breakForce: 900000 });
  // Cap the tower so it reads as a landmark.
  const capY = tower.last.left.y - 26;
  const cap = part(world, 'stone', 640, capY);
  weld(world, tower.lastLeft, cap, tower.leftX, capY + 26, 900000);
  weld(world, tower.lastRight, cap, tower.rightX, capY + 26, 900000);

  world.state.running = true;
  world.state.launched = true;
  world.simulate(1.2);

  // Age the timber: every bolt is now brittle, then the top gets a shove.
  for (const joint of world.phys.joints) joint.breakForce = 11000;
  for (const body of tower.beams.slice(-6)) {
    body.vx += (Math.cos(body.y) * 90 + 60) * (body.x < 640 ? -1 : 1);
    body.av += body.x < 640 ? -2.4 : 2.4;
  }
  cap.applyImpulse(4200, -2600, cap.x, cap.y);
  const topBar = tower.beams[tower.beams.length - 1];
  topBar.applyImpulse(-3600, 400, topBar.x, topBar.y);
  world.shake = 8;
  world.simulate(0.52);
  world.dust(640, GROUND_TOP - 40, 26, 70);
  world.burst(660, 300, 'wood', 16);
  world.state.message = '';
  world.state.messageTimer = 0;
  world.state.running = true;
}

// ---------------------------------------------------------------- 4 · result

function resultScene(world) {
  prepare(world, 2);

  const leftLip = staticAt(world, 470, GROUND_TOP);
  const rightLip = staticAt(world, 810, GROUND_TOP);
  // The deck sits on top of the ground line (GROUND_TOP is its surface, so a
  // 14px plank's centre is 7px above it), clear of the toolbar.
  const deckY = GROUND_TOP - 7;
  const deckA = part(world, 'plank', 565, deckY);
  const deckB = part(world, 'plank', 755, deckY);
  if (leftLip) weld(world, leftLip, deckA, 470, deckY, 400000);
  weld(world, deckA, deckB, 660, deckY, 300000);
  if (rightLip) weld(world, rightLip, deckB, 810, deckY, 400000);

  // Low rail posts at the join, so the deck reads as a finished bridge.
  const postA = part(world, 'beam', 660, deckY - 60, Math.PI / 2);
  weld(world, deckA, postA, 660, deckY, 200000);
  const postB = part(world, 'beam', 470, deckY - 60, Math.PI / 2);
  weld(world, deckA, postB, 470, deckY, 200000);

  // The ball is already out on the deck, rolling for the flag.
  if (world.ball) {
    world.ball.x = 790;
    world.ball.y = deckY - 17;
    world.ball.vx = 168;
    world.ball.vy = 0;
    world.ball.av = 6;
    world.state.launched = true;
  }
  world.state.running = true;
  world.selected = 'plank';

  let steps = 0;
  while (!world.state.won && steps < 600) {
    world.step(STEP);
    steps += 1;
  }
  // Let the ball close on the flag after the win is banked.
  for (let i = 0; i < 24; i++) world.step(STEP);
  world.state.running = false;
  world.state.messageTimer = 8;
  world.dust(880, GROUND_TOP - 10, 5, 24);
  world.frame = 60;
}

export function stageShot(world, number) {
  world.state.message = '';
  world.state.messageTimer = 0;
  world.particles.length = 0;
  if (number === 1) titleScene(world);
  else if (number === 2) buildScene(world);
  else if (number === 3) collapseScene(world);
  else resultScene(world);
  return world;
}
