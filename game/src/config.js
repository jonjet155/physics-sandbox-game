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
  skyTop: '#123a63',
  skyMid: '#2f6d92',
  skyBottom: '#8fb7c9',
  skyHorizon: '#ffc987',
  cloud: 'rgba(255, 244, 230, 0.82)',
  cloudShade: 'rgba(196, 214, 228, 0.55)',
  sun: '#ffe3a8',
  grid: 'rgba(255, 255, 255, 0.05)',
  gridBold: 'rgba(255, 255, 255, 0.09)',
  ink: '#f4f8fc',
  muted: '#a9bdd0',
  panel: 'rgba(10, 20, 31, 0.9)',
  panelEdge: 'rgba(150, 196, 230, 0.34)',
  accent: '#ffb648',
  accentSoft: 'rgba(255, 182, 72, 0.18)',
  danger: '#ff6f5c',
  good: '#7fd99a',
  wood: '#d18f4c',
  woodDark: '#7a4a22',
  woodLight: '#f0bd7d',
  stone: '#9aa7b5',
  stoneDark: '#5d6a79',
  steel: '#667a8e',
  steelDark: '#3b4c5b',
  steelLight: '#b4c8da',
  motor: '#ffa23d',
  ball: '#d7e1ec',
  balloon: '#ff7a5f',
  balloonAlt: '#ffd166',
  rope: '#d9b477',
  grass: '#3f7d5b',
  grassLight: '#5fa878',
  cliff: '#2c4152',
  cliffEdge: '#4c6c84',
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
  {
    id: 'balloon',
    name: 'BALLOON',
    note: 'lifts upward',
    cost: 28,
    shape: 'circle',
    r: 30,
    density: 0.0012,
    material: 'balloon',
    breakForce: 34000,
    lift: 6200,
    rigid: true,
    key: '6',
  },
  {
    id: 'rope',
    name: 'ROPE',
    note: 'ties two parts',
    cost: 8,
    shape: 'rect',
    w: 150,
    h: 8,
    density: 0.0009,
    material: 'rope',
    breakForce: 19000,
    rope: true,
    key: '7',
  },
];

export const PART_BY_ID = Object.fromEntries(PARTS.map((p) => [p.id, p]));

/** Toolbar hit boxes, shared by the renderer and the input layer. */
export const PART_BUTTONS = PARTS.map((part, i) => ({
  key: `part:${part.id}`,
  part,
  x: 12 + i * 100,
  y: TOOLBAR_Y + 16,
  w: 94,
  h: 84,
}));

export const ACTION_BUTTONS = [
  { key: 'run', label: 'RUN', x: 722, y: TOOLBAR_Y + 16, w: 165, h: 84 },
  { key: 'reset', label: 'RESET', x: 899, y: TOOLBAR_Y + 16, w: 112, h: 84 },
  { key: 'yard', label: 'NEXT YARD', x: 1023, y: TOOLBAR_Y + 16, w: 245, h: 84 },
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
  {
    id: 'launch',
    name: 'SKY LAUNCH',
    tag: 'CHALLENGE',
    goal: 'Build a wheeled vehicle and launch it off the ramp.',
    budget: 470,
    kind: 'launch',
  },
];
