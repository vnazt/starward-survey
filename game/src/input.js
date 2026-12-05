// input.js — mouse and keyboard control for STARWARD SURVEY.
// Clicks hit the buttons the HUD drew this frame, or select stars on the
// chart. Keys: Space scans, Enter jumps, arrows/A/D drive the rover.

import { MAP, toMapX, toMapY } from './render-map.js';
import { beginJump, beginScan, buyUpgrade, collectNode, finishLanding, landAt, starOf } from './state.js';

export function makeInput(state, canvas, audio) {
  const keys = {};
  let driveTarget = null;

  function canvasPos(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (canvas.width / rect.width),
      y: (ev.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function starAt(x, y) {
    let best = null;
    for (const star of state.galaxy.stars) {
      if (star.hidden) continue;
      const d = Math.hypot(toMapX(star.x) - x, toMapY(star.y) - y);
      if (d < 22 && (!best || d < best.d)) best = { star, d };
    }
    return best ? best.star : null;
  }

  function onClick(ev) {
    const { x, y } = canvasPos(ev);
    for (const b of state.uiButtons || []) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        runAction(b.action);
        return;
      }
    }
    if (state.mode === 'map' && x >= MAP.x && x <= MAP.x + MAP.w && y >= MAP.y && y <= MAP.y + MAP.h) {
      const star = starAt(x, y);
      if (star) { state.selected = star.id; audio.blip(660); }
    }
    if (state.mode === 'surface' && x >= MAP.x && x <= MAP.x + MAP.w) {
      driveTarget = ((x - MAP.x) / MAP.w) * 1000;
    }
  }

  function runAction(action) {
    if (action === 'scan') { if (beginScan(state).ok) audio.scan(); }
    else if (action === 'jump') { if (beginJump(state, state.selected).ok) audio.jump(); }
    else if (action === 'refuel') {
      if (state.samples >= 6 && state.fuel < state.fuelMax) {
        state.samples -= 6;
        state.fuel = Math.min(state.fuelMax, state.fuel + 10);
        audio.blip(520);
      }
    } else if (action.startsWith('land:')) {
      const idx = Number(action.slice(5));
      if (landAt(state, idx).ok) audio.land();
    } else if (action === 'orbit') {
      finishLanding(state);
      audio.discovery();
    } else if (action.startsWith('buy:')) {
      if (buyUpgrade(state, action.slice(4)).ok) audio.blip(880);
    } else if (action === 'restart') {
      state.restartRequested = true;
    }
  }

  function onKey(ev, down) {
    keys[ev.code] = down;
    if (!down) return;
    if (ev.code === 'Space') { ev.preventDefault(); runAction('scan'); }
    if (ev.code === 'Enter') runAction(state.mode === 'surface' ? 'orbit' : 'jump');
    if (ev.code === 'KeyM') audio.toggleMute();
  }

  canvas.addEventListener('click', onClick);
  window.addEventListener('keydown', (ev) => onKey(ev, true));
  window.addEventListener('keyup', (ev) => onKey(ev, false));

  // Per-frame rover driving; returns true while the rover is moving.
  function driveRover(dt) {
    const surf = state.surface;
    if (!surf) return false;
    let dir = 0;
    if (keys.ArrowLeft || keys.KeyA) dir -= 1;
    if (keys.ArrowRight || keys.KeyD) dir += 1;
    if (dir === 0 && driveTarget !== null) {
      const diff = driveTarget - surf.roverX;
      if (Math.abs(diff) < 8) driveTarget = null;
      else dir = diff > 0 ? 1 : -1;
    }
    surf.moving = dir !== 0;
    if (dir !== 0) {
      surf.roverX = Math.max(24, Math.min(976, surf.roverX + dir * 150 * dt));
      for (const node of surf.nodes) {
        if (!node.taken && Math.abs(node.x - surf.roverX) < 26) {
          const got = collectNode(state, node);
          if (got > 0) audio.collect();
        }
      }
    }
    return surf.moving;
  }

  return { driveRover, runAction };
}
