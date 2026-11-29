// Canvas drawing: the workshop backdrop, parts and joints, dust and debris,
// the toolbar, the HUD, the title screen and the cleared-challenge banner.
import {
  ACTION_BUTTONS,
  GROUND_TOP,
  PALETTE,
  PART_BUTTONS,
  TOOLBAR_H,
  TOOLBAR_Y,
  VIEW_H,
  VIEW_W,
} from './config.js';

const TAU = Math.PI * 2;

const MATERIAL = {
  wood: { fill: '#c98a48', dark: '#77451f', light: '#efbd7e', grain: 'rgba(74, 43, 18, 0.38)' },
  stone: { fill: '#94a1af', dark: '#5b6775', light: '#c4ced7', grain: 'rgba(45, 55, 66, 0.3)' },
  steel: { fill: '#667a8e', dark: '#3b4c5b', light: '#b4c8da', grain: 'rgba(220, 235, 248, 0.22)' },
  motor: { fill: '#e8872c', dark: '#804611', light: '#ffbf68', grain: 'rgba(80, 40, 4, 0.35)' },
  ball: { fill: '#d7e1ec', dark: '#6d7c8d', light: '#ffffff', grain: 'rgba(90, 110, 130, 0.35)' },
  balloon: { fill: '#ff7a5f', dark: '#9c3726', light: '#ffc2a4', grain: 'rgba(120, 40, 20, 0.3)' },
  rope: { fill: '#d9b477', dark: '#795a2f', light: '#f2d7a4', grain: 'rgba(80, 55, 20, 0.4)' },
  ground: { fill: '#33684c', dark: '#1d3f2e', light: '#5fa576', grain: 'rgba(220, 255, 225, 0.08)' },
  cliff: { fill: '#31485b', dark: '#172834', light: '#54748c', grain: 'rgba(190, 220, 245, 0.05)' },
};

function rr(ctx, x, y, w, h, r) {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function star(ctx, cx, cy, outer, inner) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function coin(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = PALETTE.accent;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.55, 0, TAU);
  ctx.fillStyle = 'rgba(90, 54, 6, 0.55)';
  ctx.fill();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.fit = 1;
    this.ox = 0;
    this.oy = 0;
    this.resize();
    this.handleResize = () => this.resize();
    window.addEventListener('resize', this.handleResize);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = rect.width > 0 ? rect.width : VIEW_W;
    const cssH = rect.height > 0 ? rect.height : VIEW_H;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(cssW * dpr));
    this.canvas.height = Math.max(1, Math.round(cssH * dpr));
    this.dpr = dpr;
    this.fit = Math.min(cssW / VIEW_W, cssH / VIEW_H);
    this.ox = (cssW - VIEW_W * this.fit) / 2;
    this.oy = (cssH - VIEW_H * this.fit) / 2;
  }

  /** Window coordinates to design coordinates. */
  toWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.ox) / this.fit,
      y: (clientY - rect.top - this.oy) / this.fit,
    };
  }

  draw(world) {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#070b11';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.dpr * this.fit, 0, 0, this.dpr * this.fit, this.dpr * this.ox, this.dpr * this.oy);

    const shake = world.shake || 0;
    if (shake > 0.2) {
      ctx.save();
      ctx.translate(Math.sin(world.frame * 1.7) * shake, Math.cos(world.frame * 2.3) * shake * 0.6);
    }

    this.drawBackdrop(ctx, world);
    this.drawDecor(ctx, world);
    this.drawTerrain(ctx, world);
    this.drawBodies(ctx, world);
    this.drawParticles(ctx, world);
    this.drawPreview(ctx, world);
    ctx.restore();

    // The title screen owns the upper space; the HUD returns with the yard.
    if (world.screen !== 'title') this.drawHud(ctx, world);
    this.drawToolbar(ctx, world);

    if (world.screen === 'title') this.drawTitle(ctx, world);
    else if (world.state.won) this.drawResult(ctx, world);
    else this.drawMessage(ctx, world);

    this.drawVignette(ctx);
  }

  // ---------------------------------------------------------------- world

  drawBackdrop(ctx, world) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.34, PALETTE.skyMid);
    g.addColorStop(0.58, PALETTE.skyBottom);
    g.addColorStop(0.78, PALETTE.skyHorizon);
    g.addColorStop(1, '#ffe0ad');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Low sun, warm haze and drifting clouds behind the yard.
    const sunG = ctx.createRadialGradient(1064, 128, 8, 1064, 128, 190);
    sunG.addColorStop(0, 'rgba(255, 236, 188, 0.95)');
    sunG.addColorStop(0.28, 'rgba(255, 220, 160, 0.45)');
    sunG.addColorStop(1, 'rgba(255, 214, 150, 0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(840, 0, 448, 380);
    ctx.beginPath();
    ctx.arc(1064, 128, 40, 0, TAU);
    ctx.fillStyle = PALETTE.sun;
    ctx.fill();

    this.drawClouds(ctx, world);

    // Grid paper.
    ctx.lineWidth = 1;
    for (let x = 0; x <= VIEW_W; x += 40) {
      ctx.strokeStyle = x % 200 === 0 ? PALETTE.gridBold : PALETTE.grid;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, TOOLBAR_Y);
      ctx.stroke();
    }
    for (let y = 0; y <= TOOLBAR_Y; y += 40) {
      ctx.strokeStyle = y % 200 === 0 ? PALETTE.gridBold : PALETTE.grid;
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(VIEW_W, y + 0.5);
      ctx.stroke();
    }

    // Distant workshop silhouettes, hazed by the sky.
    ctx.fillStyle = 'rgba(34, 58, 78, 0.52)';
    const skyline = [
      [70, 470, 60, 140],
      [140, 505, 90, 105],
      [250, 445, 44, 165],
      [300, 520, 120, 90],
      [900, 480, 70, 130],
      [980, 515, 110, 95],
      [1110, 455, 54, 155],
      [1180, 505, 90, 105],
    ];
    for (const [x, y, w, h] of skyline) ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(240, 250, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 400);
    ctx.lineTo(VIEW_W, 400);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1030, 410, 52, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1030, 410, 20, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      ctx.beginPath();
      ctx.moveTo(1030 + Math.cos(a) * 20, 410 + Math.sin(a) * 20);
      ctx.lineTo(1030 + Math.cos(a) * 52, 410 + Math.sin(a) * 52);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    for (let i = 0; i < 22; i++) {
      const x = (i * 137 + 41) % VIEW_W;
      const y = (i * 71 + 30) % 330;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  /** Fixed cumulus banks; the drift is a slow sine so every screenshot is reproducible. */
  drawClouds(ctx, world) {
    const drift = Math.sin((world.frame || 0) * 0.0022) * 8;
    const clouds = [
      { x: 96, y: 112, s: 0.9 },
      { x: 380, y: 56, s: 0.62 },
      { x: 1126, y: 172, s: 0.62 },
      { x: 186, y: 338, s: 1.1 },
      { x: 1024, y: 352, s: 0.95 },
      { x: 690, y: 436, s: 0.6 },
    ];
    for (const c of clouds) {
      const x = c.x + drift;
      const y = c.y;
      const s = c.s;
      ctx.save();
      ctx.globalAlpha = 0.82;
      // Shaded underside first, then the bright body over it.
      ctx.fillStyle = PALETTE.cloudShade;
      this.cloudPuffs(ctx, x, y + 10 * s, s, -6 * s);
      ctx.fillStyle = PALETTE.cloud;
      this.cloudPuffs(ctx, x, y, s, 0);
      ctx.restore();
    }
  }

  cloudPuffs(ctx, x, y, s, lift) {
    const puffs = [
      [-54, 6, 26],
      [-24, -8, 34],
      [10, -16, 38],
      [46, -4, 30],
      [72, 10, 22],
    ];
    for (const [dx, dy, r] of puffs) {
      ctx.beginPath();
      ctx.arc(x + dx * s, y + (dy + lift) * s, r * s, 0, TAU);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(x + 8 * s, y + 18 * s, 86 * s, 16 * s, 0, 0, TAU);
    ctx.fill();
  }

  drawDecor(ctx, world) {
    const kind = world.state.challenge.kind;
    if (kind === 'tower') {
      const y = world.state.challenge.beaconY;
      ctx.save();
      ctx.setLineDash([9, 9]);
      ctx.strokeStyle = 'rgba(255, 182, 72, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(VIEW_W - 20, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255, 182, 72, 0.9)';
      ctx.font = '600 12px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.fillText('BEACON LINE', 26, y - 10);
      const cx = 640;
      ctx.globalAlpha = 0.75 + Math.sin(world.frame * 0.08) * 0.25;
      star(ctx, cx, y, 16, 7);
      ctx.fillStyle = PALETTE.accent;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    if (kind === 'bridge') {
      const x = world.state.challenge.flagX;
      ctx.save();
      ctx.strokeStyle = '#96a9ba';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, GROUND_TOP + 2);
      ctx.lineTo(x, GROUND_TOP - 118);
      ctx.stroke();
      const wave = Math.sin(world.frame * 0.1) * 5;
      ctx.beginPath();
      ctx.moveTo(x + 2, GROUND_TOP - 118);
      ctx.lineTo(x + 66 + wave, GROUND_TOP - 100);
      ctx.lineTo(x + 2, GROUND_TOP - 78);
      ctx.closePath();
      ctx.fillStyle = PALETTE.accent;
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x - 5, GROUND_TOP - 4, 10, 6);
      ctx.restore();
    }

    if (kind === 'launch') {
      // Dashed flight arc from the ramp lip, so the goal reads at a glance.
      ctx.save();
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = 'rgba(255, 244, 214, 0.82)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(1050, GROUND_TOP - 160);
      ctx.bezierCurveTo(1130, GROUND_TOP - 260, 1190, GROUND_TOP - 268, 1244, GROUND_TOP - 224);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(1244, GROUND_TOP - 224);
      ctx.lineTo(1222, GROUND_TOP - 236);
      ctx.lineTo(1228, GROUND_TOP - 210);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 244, 214, 0.9)';
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 244, 214, 0.95)';
      ctx.font = '700 12px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.fillText('LAUNCH LINE', 902, GROUND_TOP - 266);
      ctx.restore();
    }

    if (kind === 'demolition') {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 111, 92, 0.85)';
      ctx.font = '700 12px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.fillText('TARGET', 778, GROUND_TOP - 300);
      ctx.strokeStyle = 'rgba(255, 111, 92, 0.5)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.strokeRect(780, GROUND_TOP - 290, 80, 290);
      ctx.restore();
    }
  }

  drawTerrain(ctx, world) {
    for (const body of world.phys.bodies) {
      if (body.kind !== 'terrain') continue;
      this.drawBody(ctx, body, true);
    }
  }

  drawBodies(ctx, world) {
    for (const body of world.phys.bodies) {
      if (body.kind === 'terrain') continue;
      this.drawBody(ctx, body, false);
    }
    this.drawJoints(ctx, world);
  }

  drawBody(ctx, body, terrain) {
    const m = MATERIAL[body.material] ?? MATERIAL.wood;
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);

    if (body.shape === 'circle') {
      if (body.material === 'balloon') {
        const r = body.r;
        const g = ctx.createRadialGradient(-r * 0.4, -r * 0.5, r * 0.1, 0, 0, r * 1.05);
        g.addColorStop(0, '#ffd9c4');
        g.addColorStop(0.45, PALETTE.balloon);
        g.addColorStop(1, '#b8402c');
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.06, r * 0.94, r * 1.02, 0, 0, TAU);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.06, r * 0.94, r * 1.02, 0, 0, TAU);
        ctx.clip();
        ctx.fillStyle = PALETTE.balloonAlt;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.ellipse(i * r * 0.42, -r * 0.06, r * 0.1, r * 1.02, 0, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.34, -r * 0.3, r * 0.2, r * 0.38, -0.5, 0, TAU);
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#8f3524';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.06, r * 0.94, r * 1.02, 0, 0, TAU);
        ctx.stroke();
        // Basket and rigging at the neck.
        ctx.strokeStyle = '#6b4a24';
        ctx.lineWidth = 1.5;
        for (const dx of [-0.34, 0.34]) {
          ctx.beginPath();
          ctx.moveTo(dx * r, r * 0.84);
          ctx.lineTo(dx * r * 0.55, r * 0.98);
          ctx.stroke();
        }
        ctx.fillStyle = '#8a5a2a';
        rr(ctx, -r * 0.34, r * 0.86, r * 0.68, r * 0.2, 3);
        ctx.fill();
        ctx.strokeStyle = '#4e3012';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
        return;
      }
      if (body.material === 'ball') {
        const g = ctx.createRadialGradient(-body.r * 0.35, -body.r * 0.4, body.r * 0.15, 0, 0, body.r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.45, m.fill);
        g.addColorStop(1, '#77879a');
        ctx.beginPath();
        ctx.arc(0, 0, body.r, 0, TAU);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(52, 68, 84, 0.9)';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, body.r * 0.62, 0.4, 2.2);
        ctx.strokeStyle = 'rgba(90, 110, 130, 0.5)';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, body.r, 0, TAU);
        ctx.fillStyle = m.fill;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = m.dark;
        ctx.stroke();
        // Tyre tread.
        ctx.beginPath();
        ctx.arc(0, 0, body.r * 0.8, 0, TAU);
        ctx.strokeStyle = m.dark;
        ctx.lineWidth = 4;
        ctx.stroke();
        // Spokes and hub.
        ctx.strokeStyle = m.light;
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * body.r * 0.25, Math.sin(a) * body.r * 0.25);
          ctx.lineTo(Math.cos(a) * body.r * 0.74, Math.sin(a) * body.r * 0.74);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, body.r * 0.26, 0, TAU);
        ctx.fillStyle = body.material === 'motor' ? PALETTE.ink : m.light;
        ctx.fill();
        if (body.material === 'motor') {
          ctx.beginPath();
          ctx.arc(0, 0, body.r * 0.12, 0, TAU);
          ctx.fillStyle = '#5a2f05';
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }

    const { w, h } = body;
    if (terrain && (body.material === 'ground' || body.material === 'cliff')) {
      ctx.fillStyle = m.fill;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = m.light;
      ctx.fillRect(-w / 2, -h / 2, w, 9);
      if (body.material === 'ground') {
        // Grass fringe on the yard surface.
        ctx.fillStyle = PALETTE.grassLight;
        for (let x = -w / 2 + 6; x < w / 2; x += 26) {
          ctx.beginPath();
          ctx.moveTo(x, -h / 2 + 1);
          ctx.lineTo(x + 4, -h / 2 - 7);
          ctx.lineTo(x + 9, -h / 2 + 1);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      for (let x = -w / 2; x < w / 2; x += 34) {
        ctx.beginPath();
        ctx.moveTo(x, -h / 2 + 9);
        ctx.lineTo(x + 22, h / 2);
        ctx.lineTo(x + 30, h / 2);
        ctx.lineTo(x + 8, -h / 2 + 9);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      for (let x = -w / 2; x < w / 2; x += 70) {
        ctx.beginPath();
        ctx.arc(x + 20, h * 0.18, 3, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = m.dark;
      ctx.lineWidth = 3;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.restore();
      return;
    }

    if (body.material === 'rope') {
      rr(ctx, -w / 2, -h / 2, w, h, h / 2);
      ctx.fillStyle = m.fill;
      ctx.fill();
      ctx.strokeStyle = m.dark;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.save();
      rr(ctx, -w / 2 + 1, -h / 2 + 1, w - 2, h - 2, h / 2);
      ctx.clip();
      ctx.strokeStyle = m.grain;
      ctx.lineWidth = 2;
      for (let x = -w / 2; x < w / 2; x += 9) {
        ctx.beginPath();
        ctx.moveTo(x, h / 2);
        ctx.lineTo(x + 7, -h / 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 244, 214, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 4, -h / 2 + 2);
      ctx.lineTo(w / 2 - 4, -h / 2 + 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#6b4a24';
      for (const ex of [-w / 2 + 5, w / 2 - 5]) {
        ctx.beginPath();
        ctx.arc(ex, 0, 4.5, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // Wooden or stone parts.
    rr(ctx, -w / 2, -h / 2, w, h, Math.min(6, h / 3));
    ctx.fillStyle = m.fill;
    ctx.fill();
    ctx.strokeStyle = m.dark;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    if (body.material === 'wood') {
      ctx.save();
      ctx.beginPath();
      rr(ctx, -w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 4);
      ctx.clip();
      ctx.strokeStyle = m.grain;
      ctx.lineWidth = 1.5;
      for (let i = 1; i < 4; i++) {
        const y = -h / 2 + (h * i) / 4;
        ctx.beginPath();
        ctx.moveTo(-w / 2, y);
        ctx.bezierCurveTo(-w / 6, y - 3, w / 6, y + 3, w / 2, y);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255, 236, 205, 0.16)';
      ctx.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, 3);
      ctx.restore();
    } else if (body.material === 'stone') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.fillRect(-w / 2 + 4, -h / 2 + 4, w - 8, 4);
      ctx.fillStyle = 'rgba(40, 52, 64, 0.4)';
      for (let i = 0; i < 5; i++) {
        const x = ((i * 37) % (w - 14)) - w / 2 + 7;
        const y = ((i * 53) % (h - 14)) - h / 2 + 7;
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, TAU);
        ctx.fill();
      }
    }

    // End caps.
    ctx.fillStyle = m.light;
    ctx.fillRect(-w / 2 + 2, h / 2 - 5, 6, 3);
    ctx.fillRect(w / 2 - 8, h / 2 - 5, 6, 3);
    ctx.restore();
  }

  drawJoints(ctx, world) {
    for (const joint of world.phys.joints) {
      const p = joint.anchorA();
      if (joint.a.material === 'balloon' || joint.b.material === 'balloon' || joint.a.material === 'rope' || joint.b.material === 'rope') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5, 0, TAU);
        ctx.fillStyle = '#5a3d1c';
        ctx.fill();
        continue;
      }
      const motor = joint.type === 'motor';
      ctx.beginPath();
      ctx.arc(p.x, p.y, motor ? 7 : 5.5, 0, TAU);
      ctx.fillStyle = '#2a3541';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = motor ? PALETTE.accent : '#a9bccd';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, motor ? 3.4 : 2.4, 0, TAU);
      ctx.fillStyle = motor ? PALETTE.accent : '#d6e2ee';
      ctx.fill();
    }
  }

  drawParticles(ctx, world) {
    for (const p of world.particles) {
      const a = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = p.kind === 'dust' ? a * 0.42 : a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      if (p.kind === 'dust') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (0.6 + (1 - a) * 0.9), 0, TAU);
        ctx.fillStyle = p.color;
        ctx.fill();
      } else if (p.kind === 'smoke') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1 + (1 - a) * 0.8), 0, TAU);
        ctx.fillStyle = p.color;
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = '#ffd08a';
        ctx.fillRect(-p.size * 0.5, -1.5, p.size, 3);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
      }
      ctx.restore();
    }
  }

  drawPreview(ctx, world) {
    const preview = world.preview;
    if (!preview) return;
    const at = world.placementOf(preview);
    const part = preview.part;
    const affordable = world.canAfford(part);
    const snap = world.findSnap({
      shape: part.shape,
      x: at.x,
      y: at.y,
      angle: at.angle,
      w: part.w,
      h: part.h,
      r: part.r,
      isStatic: false,
      vertices() {
        const hw = part.w / 2;
        const hh = part.h / 2;
        const c = Math.cos(at.angle);
        const s = Math.sin(at.angle);
        return [
          { x: at.x + -hw * c - -hh * s, y: at.y + -hw * s + -hh * c },
          { x: at.x + hw * c - -hh * s, y: at.y + hw * s + -hh * c },
          { x: at.x + hw * c - hh * s, y: at.y + hw * s + hh * c },
          { x: at.x + -hw * c - hh * s, y: at.y + -hw * s + hh * c },
        ];
      },
    });

    ctx.save();
    ctx.globalAlpha = affordable ? 0.62 : 0.35;
    ctx.translate(at.x, at.y);
    ctx.rotate(at.angle);
    if (part.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, part.r, 0, TAU);
      ctx.fillStyle = affordable ? PALETTE.accentSoft : 'rgba(255, 111, 92, 0.2)';
      ctx.fill();
      ctx.strokeStyle = affordable ? PALETTE.accent : PALETTE.danger;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      rr(ctx, -part.w / 2, -part.h / 2, part.w, part.h, 5);
      ctx.fillStyle = affordable ? PALETTE.accentSoft : 'rgba(255, 111, 92, 0.2)';
      ctx.fill();
      ctx.strokeStyle = affordable ? PALETTE.accent : PALETTE.danger;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();

    // Snap bolts.
    if (snap) {
      ctx.beginPath();
      ctx.arc(snap.anchor.x, snap.anchor.y, 12, 0, TAU);
      ctx.strokeStyle = PALETTE.good;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(snap.anchor.x, snap.anchor.y, 4, 0, TAU);
      ctx.fillStyle = PALETTE.good;
      ctx.fill();
    }

    ctx.fillStyle = affordable ? PALETTE.ink : PALETTE.danger;
    ctx.font = '600 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    const label = affordable ? `${part.name} · ${part.cost}` : 'NOT ENOUGH COINS';
    ctx.fillText(label, at.x, at.y - (part.shape === 'circle' ? part.r : part.h / 2) - 12);
  }

  drawVignette(ctx) {
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
    g.addColorStop(0, 'rgba(0, 0, 0, 0)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0.38)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // ---------------------------------------------------------------- chrome

  panel(ctx, x, y, w, h) {
    rr(ctx, x, y, w, h, 10);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  drawHud(ctx, world) {
    const s = world.state;
    const ch = s.challenge;

    this.panel(ctx, 20, 16, 486, 100);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('TOPPLEWORKS', 38, 48);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 10px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(ch.tag, 247, 47);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(ch.name, 38, 78);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(ch.goal, 38, 99);

    this.panel(ctx, 866, 16, 394, 100);
    const cols = [
      { label: 'COINS', value: world.remaining, x: 890 },
      { label: s.won ? 'SCORE' : 'SCORE', value: s.score, x: 1030 },
      { label: 'STARS', value: null, x: 1170 },
    ];
    for (const col of cols) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '600 10px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(col.label, col.x, 45);
      if (col.value !== null) {
        ctx.fillStyle = col.label === 'SCORE' ? PALETTE.accent : PALETTE.ink;
        ctx.font = '700 26px ui-monospace, Menlo, Consolas, monospace';
        ctx.fillText(String(col.value), col.x, 77);
      }
    }
    // Stars.
    for (let i = 0; i < 3; i++) {
      star(ctx, 1176 + i * 28, 68, 11, 4.6);
      if (i < s.stars) {
        ctx.fillStyle = PALETTE.accent;
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(143, 163, 184, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Running / paused chip.
    ctx.textAlign = 'center';
    const running = s.running;
    const label = s.won ? 'CLEARED' : running ? 'SIMULATING' : 'BUILD MODE';
    ctx.font = '700 11px ui-monospace, Menlo, Consolas, monospace';
    const chipW = 118;
    rr(ctx, VIEW_W / 2 - chipW / 2, 22, chipW, 26, 13);
    ctx.fillStyle = s.won ? 'rgba(127, 217, 154, 0.14)' : running ? 'rgba(255, 182, 72, 0.14)' : 'rgba(143, 163, 184, 0.12)';
    ctx.fill();
    ctx.strokeStyle = s.won ? 'rgba(127, 217, 154, 0.7)' : running ? 'rgba(255, 182, 72, 0.7)' : 'rgba(143, 163, 184, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = s.won ? PALETTE.good : running ? PALETTE.accent : PALETTE.muted;
    ctx.fillText(label, VIEW_W / 2, 39);
  }

  drawToolbar(ctx, world) {
    const top = TOOLBAR_Y;
    ctx.fillStyle = 'rgba(10, 17, 25, 0.97)';
    ctx.fillRect(0, top, VIEW_W, TOOLBAR_H);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, top + 0.5);
    ctx.lineTo(VIEW_W, top + 0.5);
    ctx.stroke();

    for (const btn of PART_BUTTONS) {
      const part = btn.part;
      const selected = world.selected === part.id;
      const affordable = world.canAfford(part);
      rr(ctx, btn.x, btn.y, btn.w, btn.h, 9);
      ctx.fillStyle = selected ? PALETTE.accentSoft : 'rgba(255, 255, 255, 0.045)';
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.accent : 'rgba(126, 168, 205, 0.2)';
      ctx.lineWidth = selected ? 2 : 1;
      ctx.stroke();
      ctx.globalAlpha = affordable ? 1 : 0.42;

      // Icon, centred above the label so seven parts fit the bar.
      ctx.save();
      ctx.translate(btn.x + btn.w / 2, btn.y + 25);
      const m = MATERIAL[part.material] ?? MATERIAL.wood;
      if (part.material === 'balloon') {
        ctx.beginPath();
        ctx.ellipse(0, -1, 13, 15, 0, 0, TAU);
        ctx.fillStyle = m.fill;
        ctx.fill();
        ctx.strokeStyle = m.dark;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = PALETTE.balloonAlt;
        ctx.fillRect(-4, -15, 2.5, 28);
        ctx.fillRect(2, -15, 2.5, 28);
        ctx.fillStyle = '#8a5a2a';
        rr(ctx, -5, 13, 10, 4, 1);
        ctx.fill();
      } else if (part.material === 'rope') {
        rr(ctx, -20, -4, 40, 8, 4);
        ctx.fillStyle = m.fill;
        ctx.fill();
        ctx.strokeStyle = m.dark;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.strokeStyle = m.grain;
        ctx.lineWidth = 1;
        for (let x = -16; x < 16; x += 6) {
          ctx.beginPath();
          ctx.moveTo(x, 3);
          ctx.lineTo(x + 5, -3);
          ctx.stroke();
        }
      } else if (part.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, TAU);
        ctx.fillStyle = m.fill;
        ctx.fill();
        ctx.strokeStyle = m.dark;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, TAU);
        ctx.fillStyle = part.material === 'motor' ? PALETTE.ink : m.light;
        ctx.fill();
        ctx.strokeStyle = m.light;
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
          ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
          ctx.stroke();
        }
      } else {
        rr(ctx, -19, -6, 38, 12, 3);
        ctx.fillStyle = m.fill;
        ctx.fill();
        ctx.strokeStyle = m.dark;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (part.material === 'wood') {
          ctx.strokeStyle = m.grain;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-16, -2);
          ctx.lineTo(16, -2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-16, 2);
          ctx.lineTo(16, 2);
          ctx.stroke();
        }
      }
      ctx.restore();

      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.ink;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(part.name, btn.x + btn.w / 2, btn.y + 52);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '500 8px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(part.note, btn.x + btn.w / 2, btn.y + 64);
      coin(ctx, btn.x + btn.w / 2 - 8, btn.y + 76, 4.5);
      ctx.fillStyle = affordable ? PALETTE.accent : PALETTE.danger;
      ctx.font = '700 11px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(String(part.cost), btn.x + btn.w / 2 + 1, btn.y + 80);

      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(143, 163, 184, 0.7)';
      ctx.font = '600 9px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillText(part.key, btn.x + btn.w - 7, btn.y + 14);
      ctx.globalAlpha = 1;
    }

    for (const btn of ACTION_BUTTONS) {
      const isRun = btn.key === 'run';
      const isYard = btn.key === 'yard';
      rr(ctx, btn.x, btn.y, btn.w, btn.h, 9);
      if (isRun) {
        ctx.fillStyle = world.state.running ? 'rgba(255, 111, 92, 0.16)' : PALETTE.accent;
        ctx.fill();
        ctx.strokeStyle = world.state.running ? PALETTE.danger : '#ffd08a';
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(126, 168, 205, 0.22)';
      }
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = 'center';
      if (isRun) {
        ctx.fillStyle = world.state.running ? PALETTE.danger : '#2a1a05';
        ctx.font = '800 19px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(world.state.won ? 'AGAIN' : world.state.running ? 'PAUSE' : 'RUN', btn.x + btn.w / 2, btn.y + 38);
        ctx.font = '600 10px ui-monospace, Menlo, Consolas, monospace';
        ctx.fillText('SPACE', btn.x + btn.w / 2, btn.y + 58);
      } else if (isYard) {
        ctx.fillStyle = PALETTE.ink;
        ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
        ctx.fillText('NEXT YARD', btn.x + btn.w / 2, btn.y + 32);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = '500 10px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(world.state.challenge.name, btn.x + btn.w / 2, btn.y + 50);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = '600 10px ui-monospace, Menlo, Consolas, monospace';
        ctx.fillText('C', btn.x + btn.w - 12, btn.y + 18);
      } else {
        ctx.fillStyle = PALETTE.ink;
        ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + 36);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = '600 10px ui-monospace, Menlo, Consolas, monospace';
        ctx.fillText('R', btn.x + btn.w / 2, btn.y + 56);
      }
    }
  }

  drawMessage(ctx, world) {
    const s = world.state;
    if (!s.message) return;
    const alpha = Math.min(1, s.messageTimer * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
    const w = Math.min(760, Math.max(240, ctx.measureText(s.message).width + 56));
    const x = VIEW_W / 2 - w / 2;
    rr(ctx, x, 126, w, 42, 21);
    ctx.fillStyle = 'rgba(10, 17, 25, 0.9)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.fillText(s.message, VIEW_W / 2, 153);
    ctx.restore();
  }

  drawTitle(ctx, world) {
    const frame = world.frame;
    ctx.textAlign = 'center';
    ctx.save();
    ctx.shadowColor = 'rgba(255, 170, 60, 0.45)';
    ctx.shadowBlur = 26;
    ctx.fillStyle = PALETTE.accent;
    ctx.font = '900 88px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('TOPPLEWORKS', VIEW_W / 2, 170);
    ctx.restore();

    ctx.fillStyle = PALETTE.ink;
    ctx.font = '600 17px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('BUILD IT  ·  ROLL IT  ·  WATCH IT FALL', VIEW_W / 2, 204);

    ctx.fillStyle = 'rgba(255, 182, 72, 0.85)';
    ctx.fillRect(VIEW_W / 2 - 90, 222, 180, 2);

    const pulse = 0.55 + Math.sin(frame * 0.07) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = PALETTE.accent;
    ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('CLICK ANYWHERE TO OPEN THE YARD', VIEW_W / 2, 268);
    ctx.globalAlpha = 1;

    // Controls card, bottom left above the toolbar.
    this.panel(ctx, 24, 432, 486, 154);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = '700 11px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('HOW TO PLAY', 44, 458);
    const lines = [
      ['DRAG', 'from a bolt to raise a part'],
      ['1 – 7', 'beam · plank · stone · wheel · motor · balloon · rope'],
      ['SPACE', 'run / pause the machines'],
      ['R / C / ESC', 'reset · next yard · title'],
    ];
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    lines.forEach(([key, text], i) => {
      const y = 484 + i * 23;
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText(key, 44, y);
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(text, 132, y);
    });
  }

  drawResult(ctx, world) {
    const s = world.state;
    const x = 356;
    const y = 92;
    const w = 568;
    const h = 300;
    ctx.save();
    rr(ctx, x, y, w, h, 16);
    ctx.fillStyle = 'rgba(11, 19, 28, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 182, 72, 0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = '700 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('CHALLENGE CLEARED', VIEW_W / 2, y + 38);

    ctx.fillStyle = PALETTE.ink;
    ctx.font = '800 32px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(s.challenge.name, VIEW_W / 2, y + 78);

    for (let i = 0; i < 3; i++) {
      const filled = i < s.stars;
      star(ctx, VIEW_W / 2 - 52 + i * 52, y + 122, 20, 8.5);
      if (filled) {
        ctx.fillStyle = PALETTE.accent;
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(143, 163, 184, 0.45)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 11px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('SCORE', VIEW_W / 2, y + 170);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = '800 46px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(String(s.score), VIEW_W / 2, y + 216);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${world.remaining} coins left  ·  ${s.time.toFixed(1)}s  ·  ${s.parts} parts`, VIEW_W / 2, y + 246);
    ctx.fillText(s.message, VIEW_W / 2, y + 268);

    ctx.fillStyle = 'rgba(143, 163, 184, 0.85)';
    ctx.font = '600 11px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('R REBUILD  ·  C NEXT YARD  ·  ESC TITLE', VIEW_W / 2, y + 288);
    ctx.restore();
  }
}
