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
  // Staged scenes are not played for coins, so the HUD never reads a negative purse.
  world.state.budget = 900;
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

/** A balloon on a taut rope, tied to `anchorBody` at the rope's lower end. */
function tetheredBalloon(world, x, balloonY, anchorBody, anchorY, breakForce = 160000) {
  const balloon = part(world, 'balloon', x, balloonY);
  const rope = part(world, 'rope', x, balloonY + 75, Math.PI / 2);
  weld(world, rope, balloon, x, balloonY, breakForce);
  weld(world, rope, anchorBody, x, anchorY, breakForce);
  return { balloon, rope };
}

/** A four-wheel showpiece cart for the build scene (it never has to climb). */
function displayRig(world, cx) {
  const deck = part(world, 'plank', cx, GROUND_TOP - 49);
  const upper = part(world, 'plank', cx, GROUND_TOP - 66);
  weld(world, deck, upper, cx, GROUND_TOP - 57, 400000);
  const wheels = [];
  for (const dx of [-90, -30, 30, 90]) {
    const driven = Math.abs(dx) === 90;
    const wheel = part(world, driven ? 'motor' : 'wheel', cx + dx, GROUND_TOP - (driven ? 23 : 21));
    axle(world, deck, wheel, cx + dx, wheel.y, driven ? { motor: true, motorSpeed: 15, maxTorque: 110000 } : {});
    wheels.push(wheel);
  }
  const cargo = part(world, 'stone', cx, GROUND_TOP - 108);
  weld(world, upper, cargo, cx, GROUND_TOP - 82, 400000);
  return { deck, upper, cargo, wheels };
}

/** The ramp rig: a short high chassis on two driven wheels, with a stone payload. */
function launchRig(world, cx) {
  const deck = part(world, 'beam', cx, GROUND_TOP - 67);
  const topDeck = part(world, 'beam', cx, GROUND_TOP - 88);
  weld(world, deck, topDeck, cx, GROUND_TOP - 78, 400000);
  const wheels = [];
  for (const dx of [-48, 48]) {
    const wheel = part(world, 'motor', cx + dx, GROUND_TOP - 23);
    axle(world, deck, wheel, cx + dx, GROUND_TOP - 23, { motor: true, motorSpeed: 18, maxTorque: 150000 });
    wheels.push(wheel);
  }
  const cargo = part(world, 'stone', cx, GROUND_TOP - 140);
  weld(world, topDeck, cargo, cx, GROUND_TOP - 104, 400000);
  return { deck, topDeck, cargo, wheels };
}

// ---------------------------------------------------------------- 1 · title

function titleScene(world) {
  prepare(world, 0);

  // A finished little yard behind the wordmark: lattice tower, cart, tether, loose stock.
  const tower = latticeTower(world, 900, GROUND_TOP - 26, 2);
  part(world, 'plank', 900, tower.last.left.y - 7, 0.04);
  wheeledRig(world, 700, 'right');

  const cargo = part(world, 'stone', 1160, GROUND_TOP - 52);
  tetheredBalloon(world, 1160, 324, cargo, GROUND_TOP - 78);

  part(world, 'beam', 590, GROUND_TOP - 9, -0.08);
  const stock = part(world, 'stone', 500, GROUND_TOP - 26);
  const lean = part(world, 'plank', 560, GROUND_TOP - 76, -0.42);
  weld(world, lean, stock, 500, GROUND_TOP - 52, 200000);
  part(world, 'rope', 780, GROUND_TOP - 10, 0.06);

  world.screen = 'title';
  world.state.mode = 'title';
  world.state.running = false;
  world.state.message = '';
  world.state.stars = 0;
  world.selected = 'balloon';
  world.frame = 40;
}

// ---------------------------------------------------------------- 2 · build

function buildScene(world) {
  prepare(world, 4);
  world.screen = 'build';
  world.state.mode = 'build';
  world.state.running = false;

  // A half-finished lattice tower on the left.
  const tower = latticeTower(world, 250, GROUND_TOP - 26, 2);

  // The sky-launch rig under construction: twin deck, four wheels, stone payload,
  // with a balloon roped to it so the whole build can lift.
  const rig = displayRig(world, 610);
  const balloon = part(world, 'balloon', 610, 268);
  const rope = part(world, 'rope', 610, 343, Math.PI / 2);
  weld(world, rope, balloon, 610, 268, 160000);
  weld(world, rope, rig.cargo, 610, 418, 160000);

  // Loose stock, a tethered balloon, and a second stone footing.
  part(world, 'stone', 430, GROUND_TOP - 26);
  part(world, 'beam', 380, GROUND_TOP - 10, 0.12);
  part(world, 'plank', 780, GROUND_TOP - 7, -0.04);
  const footing = part(world, 'stone', 170, GROUND_TOP - 26);
  tetheredBalloon(world, 170, GROUND_TOP - 202, footing, GROUND_TOP - 52);

  // The in-progress drag: another balloon about to go on top of the rig.
  world.selected = 'balloon';
  world.preview = {
    part: PART_BY_ID.balloon,
    start: { x: 450, y: 196 },
    end: { x: 450, y: 196 },
    pointer: { x: 450, y: 196 },
  };

  world.state.message = '';
  world.state.messageTimer = 0;
}

// ---------------------------------------------------------------- 3 · launch

function launchScene(world) {
  prepare(world, 4);
  world.screen = 'build';

  const rig = launchRig(world, 320);
  world.state.running = true;
  world.state.launched = true;

  // Drive up the ramp, then stop a handful of steps past the lip so the rig is
  // caught in the air, nose up, with the yard far below.
  let airborne = 0;
  let launched = false;
  for (let i = 0; i < 900; i++) {
    world.step(STEP);
    const minY = Math.min(...rig.wheels.map((w) => w.y));
    if (!launched && minY < GROUND_TOP - 180 && rig.wheels.every((w) => w.x > 1020)) {
      launched = true;
      world.dust(1040, GROUND_TOP - 150, 18, 70);
      world.smoke(1030, GROUND_TOP - 160, 4, 50);
    }
    if (launched) {
      airborne += 1;
      if (airborne % 3 === 0) world.dust(rig.deck.x - 30, rig.deck.y + 30, 2, 30);
      if (airborne >= 10) break;
    }
  }
  if (!launched) {
    // Fallback pose, still deterministic: hold the rig above the ramp lip.
    rig.deck.x = 1120;
    rig.deck.y = 350;
    rig.deck.angle = -0.24;
  }
  for (const wheel of rig.wheels) {
    wheel.av += 3;
  }

  // A win during the run would raise the result card over the jump; keep the
  // world in simulating state for the capture.
  world.state.won = false;
  world.state.running = true;
  world.state.stars = 0;
  world.state.score = world.remaining;
  world.state.message = '';
  world.state.messageTimer = 0;
  world.selected = 'motor';
  world.shake = 3;
  world.frame = 70;

  // A trail of yard dust behind the launch.
  world.dust(1000, GROUND_TOP - 90, 14, 46);
  world.burst(1030, GROUND_TOP - 150, 'wood', 10);
}

// ---------------------------------------------------------------- 4 · collapse

function collapseScene(world) {
  prepare(world, 0);
  world.screen = 'build';

  const tower = latticeTower(world, 640, GROUND_TOP - 26, 3, { allCrossbars: true, breakForce: 900000 });
  // Cap the tower so it reads as a landmark, with a balloon banner on top.
  const capY = tower.last.left.y - 26;
  const cap = part(world, 'stone', 640, capY);
  weld(world, tower.lastLeft, cap, tower.leftX, capY + 26, 900000);
  weld(world, tower.lastRight, cap, tower.rightX, capY + 26, 900000);
  // A tethered balloon beside the tower adds a loose, rising piece to the collapse.
  const balloon = part(world, 'balloon', 860, 350);
  const balloonRope = part(world, 'rope', 860, 425, Math.PI / 2);
  const balloonStone = part(world, 'stone', 860, GROUND_TOP - 26);
  weld(world, balloonRope, balloon, 860, 350, 900000);
  weld(world, balloonRope, balloonStone, 860, 500, 900000);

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
  world.shake = 9;
  world.simulate(0.58);

  // A thick skirt of dust, debris and smoke where the tower is coming apart.
  world.dust(640, GROUND_TOP - 30, 34, 90);
  world.dust(560, GROUND_TOP - 120, 20, 70);
  world.dust(720, GROUND_TOP - 170, 18, 70);
  world.burst(640, GROUND_TOP - 220, 'wood', 34);
  world.burst(560, GROUND_TOP - 300, 'stone', 18);
  world.burst(720, GROUND_TOP - 90, 'wood', 16);
  world.smoke(640, GROUND_TOP - 160, 10, 60);
  balloon.vx = 60;
  balloon.vy = -140;
  balloon.av = 1.6;
  world.state.message = '';
  world.state.messageTimer = 0;
  world.state.running = true;
  world.state.won = false;
  world.selected = 'rope';
  world.frame = 90;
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
  else if (number === 3) launchScene(world);
  else collapseScene(world);
  return world;
}
