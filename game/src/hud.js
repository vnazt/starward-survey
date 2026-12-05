// hud.js — the instrument frame of STARWARD SURVEY.
// Top resource bar, left planet card with actions, right survey log, bottom
// context buttons, discovery banner and the final grade screen. The frame is
// always up, so every view shows resources and the log.

import { EXPEDITION_SOLS, SECTOR_NAMES, planetType, siteKind } from './galaxy.js';
import { UPGRADES, atRelay, canJump, hasUpgrade, starOf, surveyScore } from './state.js';
import { MAP, drawBigPlanet, drawShip, roundRect } from './render-map.js';

export const FRAME = { top: 58, left: 236, right: 792, bottom: 640 };
const PANEL = 'rgba(10,24,58,0.92)';
const EDGE = '#2dd4ee';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill(); ctx.stroke();
}

function button(ctx, buttons, x, y, w, h, label, action, enabled, accent) {
  ctx.fillStyle = !enabled ? 'rgba(70,90,120,0.5)' : accent ? '#b45309' : '#0e4d6e';
  ctx.strokeStyle = !enabled ? '#5b7a99' : accent ? '#ffd166' : '#2dd4ee';
  ctx.lineWidth = 1.8;
  roundRect(ctx, x, y, w, h, 7);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = enabled ? '#ffffff' : 'rgba(220,235,250,0.55)';
  ctx.font = 'bold 13.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 4.5);
  if (enabled) buttons.push({ x, y, w, h, action });
}

export function drawTopBar(ctx, state) {
  panel(ctx, 4, 4, 1016, 50);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('★ STARWARD SURVEY', 16, 30);
  ctx.fillStyle = '#9fd0f5';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('5 SECTORS · ' + state.galaxy.stars.length + ' STARS · 40 SOLS', 16, 46);
  resourceChip(ctx, 252, '⛽ FUEL', state.fuel, state.fuelMax, '#2dd4ee');
  resourceChip(ctx, 442, '🛡 HULL', state.hull, state.hullMax, '#4ade80');
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('◆ SAMPLES ' + state.samples, 632, 30);
  ctx.fillStyle = '#9fd0f5';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('survey score ' + surveyScore(state), 632, 46);
  ctx.fillStyle = state.sol >= EXPEDITION_SOLS - 5 ? '#ff9d9d' : '#eaf6ff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('◷ SOL ' + Math.min(state.sol, EXPEDITION_SOLS) + '/' + EXPEDITION_SOLS, 800, 30);
  ctx.fillStyle = '#9fd0f5';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(SECTOR_NAMES[starOf(state, state.at).sector], 800, 46);
}

function resourceChip(ctx, x, label, value, max, color) {
  ctx.fillStyle = '#eaf6ff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label + ' ' + value + '/' + max, x, 24);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, 30, 168, 12, 5); ctx.fill();
  ctx.fillStyle = value / max <= 0.25 ? '#ff6b6b' : color;
  roundRect(ctx, x, 30, Math.max(6, 168 * (value / max)), 12, 5); ctx.fill();
}

export function drawPlanetCard(ctx, state, buttons, time) {
  const star = starOf(state, state.selected);
  const type = planetType(star.planet.type);
  const x = 6; const y = FRAME.top + 6; const w = 224; const h = 372;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(star.name.toUpperCase() + ' SYSTEM', x + 12, y + 24);
  ctx.fillStyle = '#9fd0f5';
  ctx.font = '11.5px system-ui, sans-serif';
  ctx.fillText(SECTOR_NAMES[star.sector] + (star.id === state.at ? ' · YOU ARE HERE' : ''), x + 12, y + 41);
  drawBigPlanet(ctx, x + w / 2, y + 104, 50, type, time);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(star.planet.name, x + w / 2, y + 172);
  ctx.fillStyle = '#d9f2ff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(type.name + ' · ' + type.note, x + w / 2, y + 189);
  ctx.textAlign = 'left';
  ctx.font = '12.5px system-ui, sans-serif';
  ctx.fillText('Gravity  ' + star.planet.gravity + '    Air  ' + star.planet.atmosphere, x + 14, y + 210);
  ctx.fillText('Sites  ' + (star.scanned ? star.planet.sites.length + ' charted' : 'unscanned'), x + 14, y + 228);
  // Site list / scan prompt — compact rows, five sites fit the card.
  let sy = y + 246;
  if (!star.scanned) {
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('? ? ?  unscanned planet', x + 14, sy);
    ctx.fillStyle = '#9fd0f5';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Scan to reveal landing sites.', x + 14, sy + 18);
  } else {
    star.planet.sites.forEach((site, i) => {
      const kind = siteKind(site.kind);
      ctx.fillStyle = site.surveyed ? 'rgba(160,200,230,0.6)' : '#eaf6ff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(kind.icon + ' ' + kind.name + (site.surveyed ? ' ✓' : ''), x + 14, sy);
      ctx.fillStyle = '#9fd0f5';
      ctx.font = '10.5px system-ui, sans-serif';
      ctx.fillText(kind.yieldText, x + 30, sy + 13);
      if (site.kind === 'relay' && !site.surveyed) {
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 10.5px system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('OPEN', x + w - 12, sy);
        ctx.textAlign = 'left';
      } else if (!site.surveyed && star.id === state.at && state.mode === 'map') {
        button(ctx, buttons, x + w - 70, sy - 12, 58, 23, 'LAND', 'land:' + i, true, false);
      }
      sy += 27;
    });
  }
  // Actions + relay panel under the card (one tall panel, always on screen).
  const ay = y + h + 8;
  panel(ctx, x, ay, w, 192);
  const here = star.id === state.at;
  if (state.mode === 'map') {
    if (here) {
      button(ctx, buttons, x + 10, ay + 10, 98, 34, star.scanned ? 'RE-SCAN' : '◉ SCAN', 'scan', true, true);
      button(ctx, buttons, x + 116, ay + 10, 98, 34, 'REFUEL ⛽', 'refuel', state.fuel < state.fuelMax && state.samples >= 6, false);
      ctx.fillStyle = '#9fd0f5';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Refuel: 6 samples → +10 fuel', x + 12, ay + 60);
    } else {
      const check = canJump(state, star.id);
      button(ctx, buttons, x + 10, ay + 10, 204, 36, check.ok ? '➤ JUMP — ⛽' + check.cost.fuel + ' · ' + check.cost.sols + ' sol' : '➤ ' + check.why.toUpperCase(), 'jump', check.ok, true);
      ctx.fillStyle = '#9fd0f5';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Route plotted to ' + star.name + '.', x + 12, ay + 62);
    }
  } else if (state.mode === 'surface') {
    button(ctx, buttons, x + 10, ay + 10, 204, 36, '▲ RETURN TO ORBIT', 'orbit', true, true);
    ctx.fillStyle = '#9fd0f5';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Drive: ← → or A/D, or click a crystal.', x + 12, ay + 62);
  } else if (state.mode === 'transit') {
    ctx.fillStyle = '#aef3ff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('IN TRANSIT…', x + 12, ay + 30);
    ctx.fillStyle = '#9fd0f5';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('Thrust and drift carry the Wake.', x + 12, ay + 50);
  } else if (state.mode === 'scan') {
    ctx.fillStyle = '#aef3ff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SCAN ANSWERING…', x + 12, ay + 30);
  }
  if (state.mode === 'map' && atRelay(state)) {
    drawRelay(ctx, state, buttons, x + 8, ay + 70, w - 16);
  } else {
    ctx.fillStyle = '#9fd0f5';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Click a star, then JUMP.', x + 12, ay + 84);
    ctx.fillText('Keys: Space scan · Enter jump', x + 12, ay + 102);
    ctx.fillText('Outer sectors: richer sites,', x + 12, ay + 128);
    ctx.fillText('longer lanes. Fuel is the leash.', x + 12, ay + 146);
    ctx.fillText('Relays sell upgrades for ◆.', x + 12, ay + 164);
  }
}

function drawRelay(ctx, state, buttons, x, y, w) {
  // 2×2 upgrade grid inside the actions panel.
  ctx.fillStyle = 'rgba(30,20,6,0.95)';
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, 114, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 12.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('⌖ RELAY — UPGRADES (◆' + state.samples + ')', x + 10, y + 18);
  UPGRADES.forEach((up, i) => {
    const gx = x + 8 + (i % 2) * ((w - 16) / 2);
    const gy = y + 26 + Math.floor(i / 2) * 44;
    const owned = hasUpgrade(state, up.id);
    ctx.fillStyle = owned ? '#4ade80' : '#eaf6ff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(up.name + (owned ? ' ✓' : ''), gx, gy + 12);
    ctx.fillStyle = '#9fd0f5';
    ctx.font = '9.5px system-ui, sans-serif';
    ctx.fillText(up.text, gx, gy + 24);
    if (!owned) button(ctx, buttons, gx, gy + 28, 52, 15, '◆' + up.cost + ' BUY', 'buy:' + up.id, state.samples >= up.cost, true);
  });
}

export function drawLogPanel(ctx, state) {
  const x = FRAME.right + 6; const y = FRAME.top + 6; const w = 224; const h = 420;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('✎ SURVEY LOG', x + 12, y + 24);
  ctx.fillStyle = '#9fd0f5';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('what the Wake has found', x + 12, y + 40);
  const icons = { launch: '★', scan: '◉', jump: '➤', arrive: '⚓', land: '▼', site: '◆', discovery: '✦', reveal: '✧', hull: '⚠', upgrade: '⌖', grade: '🏅' };
  const entries = state.log.slice(-11);
  let ly = y + 62;
  for (const e of entries) {
    ctx.fillStyle = e.icon === 'discovery' ? '#ffd166' : '#d9f2ff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText((icons[e.icon] || '·') + ' S' + e.sol, x + 10, ly);
    ctx.font = '11px system-ui, sans-serif';
    const lines = wrapText(ctx, e.text, w - 58);
    lines.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, x + 52, ly + i * 13));
    ly += Math.max(16, lines.slice(0, 2).length * 13 + 4);
    if (ly > y + h - 14) break;
  }
  // Expedition tally under the log
  const ty = y + h + 8;
  panel(ctx, x, ty, w, 128);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('EXPEDITION TALLY', x + 12, ty + 22);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '12.5px system-ui, sans-serif';
  const surveyed = state.galaxy.stars.filter((s) => s.scanned).length;
  ctx.fillText('Stars charted  ' + surveyed + '/' + state.galaxy.stars.length, x + 12, ty + 42);
  ctx.fillText('Sites surveyed  ' + state.planetsSurveyed, x + 12, ty + 60);
  ctx.fillText('Discoveries  ' + state.discoveries, x + 12, ty + 78);
  ctx.fillText('Sectors reached  ' + state.sectorsReached.size + '/5', x + 12, ty + 96);
  ctx.fillStyle = '#9fd0f5';
  ctx.font = '11px system-ui, sans-serif';
  const upText = 'Upgrades: ' + (state.upgrades.length ? state.upgrades.map((u) => UPGRADES.find((z) => z.id === u).name).join(', ') : 'none yet');
  wrapText(ctx, upText, w - 24).slice(0, 2).forEach((ln, i) => ctx.fillText(ln, x + 12, ty + 112 + i * 12));
}

function wrapText(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const word of words) {
    const test = cur ? cur + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = word; }
    else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

export function drawBanner(ctx, state, time) {
  if (!state.banner) return;
  const age = time - (state.bannerAt || 0);
  if (age > 4.5) return;
  const pop = Math.min(1, age * 5);
  const scale = 0.7 + 0.3 * pop;
  ctx.save();
  // Surface keeps the banner high (sky only); chart views keep it low so it
  // never covers the planet, the scan markers or the sector labels.
  const by = state.mode === 'surface' ? MAP.y + 96 : MAP.y + MAP.h - 46;
  ctx.translate(MAP.x + MAP.w / 2, by);
  ctx.scale(scale, scale);
  ctx.rotate(-0.02);
  ctx.fillStyle = 'rgba(20,14,2,0.94)';
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4;
  roundRect(ctx, -252, -30, 504, 60, 10);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦ ' + state.banner.title + ' ✦', 0, -6);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13.5px system-ui, sans-serif';
  ctx.fillText(state.banner.text, 0, 16);
  ctx.restore();
}

export function drawGradeScreen(ctx, state, buttons, time) {
  const x = MAP.x; const y = MAP.y; const w = MAP.w; const h = MAP.h;
  ctx.fillStyle = 'rgba(8,18,48,0.9)';
  ctx.strokeStyle = EDGE; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill(); ctx.stroke();
  drawShip(ctx, x + w / 2, y + 82, 0, 250, time, false);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SURVEY COMPLETE', x + w / 2, y + 146);
  ctx.fillStyle = '#9fd0f5';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(state.grade.reason, x + w / 2, y + 168);
  // Big grade letter in a seal
  const gx = x + w / 2; const gy = y + 218;
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(gx, gy, 38, 0, 6.283); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText(state.grade.letter, gx, gy + 17);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('SURVEY SCORE ' + state.grade.score, gx, gy + 58);
  // Breakdown
  ctx.font = '13.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const bx = x + 70; let by = gy + 84;
  const rows = [
    ['Samples gathered', state.samples],
    ['Sites surveyed ×2', state.planetsSurveyed * 2],
    ['Sectors reached ×5', state.sectorsReached.size * 5],
    ['Discoveries', state.discoveries],
    ['Stars charted', state.galaxy.stars.filter((s) => s.scanned).length + '/' + state.galaxy.stars.length],
    ['Sols flown', Math.min(state.sol, EXPEDITION_SOLS) + '/' + EXPEDITION_SOLS],
  ];
  for (const [label, val] of rows) {
    ctx.fillStyle = '#d9f2ff';
    ctx.fillText(label, bx, by);
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'right';
    ctx.fillText(String(val), x + w - 70, by);
    ctx.textAlign = 'left';
    by += 18;
  }
  button(ctx, buttons, x + w / 2 - 110, y + h - 46, 220, 36, '↺ NEW EXPEDITION', 'restart', true, true);
}

export function drawHowToStrip(ctx, state) {
  const y = MAP.y + MAP.h + 10;
  ctx.fillStyle = 'rgba(8,20,48,0.85)';
  roundRect(ctx, MAP.x, y, MAP.w, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#d9f2ff';
  ctx.textAlign = 'center';
  const text = state.mode === 'surface'
    ? 'Drive over every crystal, then RETURN TO ORBIT. Discoveries change your next move.'
    : 'Click a star to plot a route · JUMP burns fuel · SCAN reveals sites · LAND gathers samples';
  let size = 12.5;
  ctx.font = size + 'px system-ui, sans-serif';
  while (ctx.measureText(text).width > MAP.w - 24 && size > 9) {
    size -= 0.5;
    ctx.font = size + 'px system-ui, sans-serif';
  }
  ctx.fillText(text, MAP.x + MAP.w / 2, y + 21);
}
