// Tunables, the parts catalogue and the yard (challenge) definitions.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const STEP = 1 / 120;
export const GRAVITY = 1500;

// The yard floor sits above the toolbar so the ground and chasm stay visible.
export const GROUND_TOP = 552;
export const TOOLBAR_H = 116;
export const TOOLBAR_Y = VIEW_H - TOOLBAR_H;

export const SNAP_RADIUS = 34;
export const MAX_FRAME = 0.12;
export const MAX_PARTS = 140;

export const BEST_KEY = 'toppleworks.best.v1';

export const PALETTE = {
  skyTop: '#0c131c',
  skyBottom: '#1b2a3a',
  grid: 'rgba(120, 168, 205, 0.07)',
  gridBold: 'rgba(120, 168, 205, 0.12)',
  ink: '#e9f1fa',
  muted: '#8fa3b8',
  panel: 'rgba(13, 22, 32, 0.88)',
  panelEdge: 'rgba(126, 168, 205, 0.28)',
  accent: '#ffb648',
  accentSoft: 'rgba(255, 182, 72, 0.16)',
  danger: '#ff6f5c',
  good: '#7fd99a',
  wood: '#c0854a',
  woodDark: '#744a25',
  woodLight: '#dfa96b',
  stone: '#8b98a6',
  stoneDark: '#586472',
  steel: '#5b6c7e',
  steelDark: '#394754',
  steelLight: '#9db2c4',
  motor: '#f09a3e',
  ball: '#cfd8e3',
  cliff: '#2a3948',
  cliffEdge: '#456075',
};

/** Every placeable part: cost in coins, geometry, material and joint strength. */
export const PARTS = [
  {
    id: 'beam',
    name: 'BEAM',
    note: '120x20 wood',
    cost: 10,
    shape: 'rect',
    w: 120,
    h: 20,
    density: 0.0012,
    material: 'wood',
    breakForce: 26000,
    key: '1',
  },
  {
    id: 'plank',
    name: 'PLANK',
    note: '190x14 deck',
    cost: 15,
    shape: 'rect',
    w: 190,
    h: 14,
    density: 0.0011,
    material: 'wood',
    breakForce: 24000,
    key: '2',
  },
  {
    id: 'stone',
    name: 'STONE',
    note: '70x52 block',
    cost: 24,
    shape: 'rect',
    w: 70,
    h: 52,
    density: 0.0025,
    material: 'stone',
    breakForce: 80000,
    key: '3',
  },
  {
    id: 'wheel',
    name: 'WHEEL',
    note: 'r21 free axle',
    cost: 16,
    shape: 'circle',
    r: 21,
    density: 0.0012,
    material: 'steel',
    breakForce: 46000,
    key: '4',
  },
  {
    id: 'motor',
    name: 'MOTOR',
    note: 'r23 driven axle',
    cost: 32,
    shape: 'circle',
    r: 23,
    density: 0.0017,
    material: 'motor',
    breakForce: 70000,
    motor: true,
    motorSpeed: 15,
    maxTorque: 110000,
    key: '5',
  },
];

export const PART_BY_ID = Object.fromEntries(PARTS.map((p) => [p.id, p]));

/** Toolbar hit boxes, shared by the renderer and the input layer. */
export const PART_BUTTONS = PARTS.map((part, i) => ({
  key: `part:${part.id}`,
  part,
  x: 20 + i * 137,
  y: TOOLBAR_Y + 20,
  w: 127,
  h: 78,
}));

export const ACTION_BUTTONS = [
  { key: 'run', label: 'RUN', x: 726, y: TOOLBAR_Y + 20, w: 146, h: 78 },
  { key: 'reset', label: 'RESET', x: 886, y: TOOLBAR_Y + 20, w: 106, h: 78 },
  { key: 'yard', label: 'NEXT YARD', x: 1006, y: TOOLBAR_Y + 20, w: 254, h: 78 },
];

export const CHALLENGES = [
  {
    id: 'sandbox',
    name: 'THE YARD',
    tag: 'FREE BUILD',
    goal: 'No rules. Stack it, roll it, topple it.',
    budget: 600,
    kind: 'sandbox',
  },
  {
    id: 'tower',
    name: 'TOWER TRIAL',
    tag: 'CHALLENGE',
    goal: 'Raise any part above the beacon line.',
    budget: 360,
    kind: 'tower',
    beaconY: 318,
  },
  {
    id: 'bridge',
    name: 'BRIDGE THE GAP',
    tag: 'CHALLENGE',
    goal: 'Span the chasm so the ball reaches the flag.',
    budget: 430,
    kind: 'bridge',
    flagX: 1046,
  },
  {
    id: 'demolition',
    name: 'DEMOLITION',
    tag: 'CHALLENGE',
    goal: 'Send the wrecking ball into the stone tower.',
    budget: 320,
    kind: 'demolition',
  },
];
