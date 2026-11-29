// Mouse, touch and keyboard: part buttons, the action bar, dragging parts out
// of bolts, and the run/pause/reset/yard shortcuts.
import { ACTION_BUTTONS, PART_BUTTONS } from './config.js';

function inside(p, box) {
  return p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
}

export function attachInput(canvas, renderer, world) {
  let dragging = false;

  function hitButton(p) {
    for (const box of PART_BUTTONS) if (inside(p, box)) return { type: 'part', part: box.part };
    for (const box of ACTION_BUTTONS) if (inside(p, box)) return { type: 'action', key: box.key };
    return null;
  }

  function act(key) {
    if (key === 'run') {
      if (world.screen === 'title') world.start();
      else if (world.state.won) world.reset();
      else world.toggleRun();
      return;
    }
    if (key === 'reset') {
      world.reset();
      return;
    }
    if (key === 'yard') {
      world.cycleChallenge(1);
    }
  }

  function pointOf(event) {
    return renderer.toWorld(event.clientX, event.clientY);
  }

  function onDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    if (world.audio) world.audio.resume();
    const p = pointOf(event);
    const hit = hitButton(p);
    if (hit) {
      if (hit.type === 'part') world.selectPart(hit.part.id);
      else act(hit.key);
      return;
    }
    if (world.screen === 'title') {
      world.start();
      return;
    }
    if (world.state.won) return;
    dragging = world.beginPlace(p.x, p.y);
    if (dragging) {
      canvas.setPointerCapture?.(event.pointerId);
      canvas.style.cursor = 'grabbing';
    }
  }

  function onMove(event) {
    const p = pointOf(event);
    const hit = hitButton(p);
    world.hover = hit ? (hit.type === 'part' ? `part:${hit.part.id}` : `action:${hit.key}`) : null;
    if (!dragging) {
      canvas.style.cursor = hit ? 'pointer' : world.screen === 'title' ? 'pointer' : 'crosshair';
    } else {
      world.movePlace(p.x, p.y);
      canvas.style.cursor = 'grabbing';
    }
  }

  function onUp(event) {
    if (dragging) {
      dragging = false;
      world.commitPlace();
      canvas.style.cursor = 'crosshair';
      try {
        canvas.releasePointerCapture?.(event.pointerId);
      } catch {
        // The pointer was already released.
      }
    }
  }

  function onKey(event) {
    const key = event.key;
    if (key === ' ' || key === 'Spacebar') {
      event.preventDefault();
      if (event.repeat) return;
      if (world.audio) world.audio.resume();
      if (world.screen === 'title') world.start();
      else if (world.state.won) world.reset();
      else world.toggleRun();
      return;
    }
    if (key === 'Escape') {
      world.cancelPlace();
      world.toTitle();
      return;
    }
    if (key === 'r' || key === 'R') {
      world.reset();
      return;
    }
    if (key === 'c' || key === 'C') {
      world.cycleChallenge(event.shiftKey ? -1 : 1);
      return;
    }
    if (key === 'm' || key === 'M') {
      world.sound('tick');
      if (world.audio) world.audio.setMuted(!world.audio.muted);
      world.notify(world.audio?.muted ? 'SOUND OFF' : 'SOUND ON');
      return;
    }
    if (key >= '1' && key <= '5') {
      const boxes = PART_BUTTONS;
      const box = boxes[Number(key) - 1];
      if (box) world.selectPart(box.part.id);
    }
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    world.cancelPlace();
  });
  window.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.state.running) world.setRunning(false);
  });

  canvas.style.cursor = 'pointer';
  return () => {
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    window.removeEventListener('keydown', onKey);
  };
}
