// render-surface.js — the landing view of STARWARD SURVEY.
// Side-view alien terrain with the survey rover driving between glowing sample
// nodes. The HUD frame (resources + log) stays up around it, so a landing
// screenshot still shows ship, planet, resources and the log.

import { planetType, siteKind } from './galaxy.js';
import { starOf } from './state.js';
import { MAP, drawBigPlanet, roundRect } from './render-map.js';

const GROUND_Y = MAP.y + MAP.h - 96;

// Seeded ridge heights per star so a planet's terrain is stable between visits.
function ridge(seed, n) {
  let a = seed * 2654435761 >>> 0;
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    a = (a * 1103515245 + 12345) & 0x7fffffff;
    pts.push(a / 0x7fffffff);
  }
  return pts;
}

function groundAt(pts, x) {
  const t = (x - MAP.x) / MAP.w;
  const f = t * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.max(0, Math.floor(f)));
  const frac = f - i;
  const h = pts[i] * (1 - frac) + pts[i + 1] * frac;
  return GROUND_Y - h * 54;
}

export function drawSurface(ctx, state, time) {
  const surf = state.surface;
  const star = starOf(state, surf.starId);
  const type = planetType(star.planet.type);
  const site = star.planet.sites[surf.siteIndex];
  const kind = siteKind(site.kind);
  const x0 = MAP.x; const y0 = MAP.y; const w = MAP.w; const h = MAP.h;
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
  // Sky
  const sky = ctx.createLinearGradient(0, y0, 0, y0 + h);
  sky.addColorStop(0, type.sky);
  sky.addColorStop(0.6, 'hsl(' + type.hue + ',70%,62%)');
  sky.addColorStop(1, 'hsl(' + type.hue + ',65%,40%)');
  ctx.fillStyle = sky;
  ctx.fillRect(x0, y0, w, h);
  // Parent planet / moon in the sky
  drawBigPlanet(ctx, x0 + w - 96, y0 + 84, 52, type, time);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(x0 + 70, y0 + 56, 16, 0, 6.283); ctx.fill();
  // Cloud bands drifting over the sky
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 4; i += 1) {
    const cxp = x0 + ((i * 173 + 60) % w);
    const cyp = y0 + 90 + i * 44;
    ctx.beginPath(); ctx.ellipse(cxp, cyp, 66 - i * 8, 10, 0, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cxp + 34, cyp + 6, 44 - i * 5, 8, 0, 0, 6.283); ctx.fill();
  }
  // Distant ridge
  const far = ridge(star.id * 3 + 11, 14);
  ctx.fillStyle = 'hsla(' + type.hue + ',55%,34%,0.75)';
  ctx.beginPath();
  ctx.moveTo(x0, GROUND_Y + 30);
  for (let i = 0; i <= 40; i += 1) {
    const x = x0 + (i / 40) * w;
    ctx.lineTo(x, groundAt(far, x) - 46);
  }
  ctx.lineTo(x0 + w, GROUND_Y + 30);
  ctx.closePath(); ctx.fill();
  // Ground
  const pts = ridge(star.id * 7 + 5, 18);
  const gg = ctx.createLinearGradient(0, GROUND_Y - 60, 0, y0 + h);
  gg.addColorStop(0, type.ground);
  gg.addColorStop(1, 'hsl(' + type.hue + ',60%,18%)');
  ctx.fillStyle = gg;
  ctx.beginPath();
  ctx.moveTo(x0, y0 + h);
  for (let i = 0; i <= 60; i += 1) {
    const x = x0 + (i / 60) * w;
    ctx.lineTo(x, groundAt(pts, x));
  }
  ctx.lineTo(x0 + w, y0 + h);
  ctx.closePath(); ctx.fill();
  // Ground sparkle: mineral glints scattered on the regolith
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  const spark = ridge(star.id * 13 + 3, 40);
  for (let i = 0; i < 40; i += 1) {
    const sxp = x0 + spark[i] * w;
    ctx.beginPath(); ctx.arc(sxp, groundAt(pts, sxp) + 6 + (i % 5) * 7, 1.6, 0, 6.283); ctx.fill();
  }
  // Lander ship parked at the left, survey flag planted beside it
  drawLander(ctx, x0 + 52, groundAt(pts, x0 + 52), time);
  const flagX = x0 + 92; const flagY = groundAt(pts, flagX);
  ctx.strokeStyle = '#eaf6ff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(flagX, flagY); ctx.lineTo(flagX, flagY - 30); ctx.stroke();
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath();
  ctx.moveTo(flagX, flagY - 30); ctx.lineTo(flagX + 18 + Math.sin(time * 3) * 2, flagY - 24); ctx.lineTo(flagX, flagY - 18);
  ctx.closePath(); ctx.fill();
  // Sample nodes: glowing crystals
  for (const node of surf.nodes) {
    const nx = x0 + node.x * (w / 1000);
    const ny = groundAt(pts, nx);
    if (node.taken) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✓ +' + node.value, nx, ny - 16);
      continue;
    }
    const pulse = 1 + Math.sin(time * 4 + node.x) * 0.15;
    ctx.save();
    ctx.translate(nx, ny);
    ctx.scale(pulse, pulse);
    const cg = ctx.createLinearGradient(0, -26, 0, 0);
    cg.addColorStop(0, '#fff7ae');
    cg.addColorStop(1, '#ffb340');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(0, -28); ctx.lineTo(9, -8); ctx.lineTo(4, 0); ctx.lineTo(-4, 0); ctx.lineTo(-9, -8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#fff3c4';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('+' + node.value, nx, ny - 34);
  }
  // Rover
  const rx = x0 + surf.roverX * (w / 1000);
  const ry = groundAt(pts, rx);
  drawRover(ctx, rx, ry, time, surf.moving);
  // Site banner chip
  ctx.fillStyle = 'rgba(8,20,48,0.88)';
  ctx.strokeStyle = '#2dd4ee'; ctx.lineWidth = 1.6;
  roundRect(ctx, x0 + 12, y0 + 10, 330, 52, 8);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#aef3ff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(kind.icon + ' ' + kind.name.toUpperCase(), x0 + 24, y0 + 32);
  ctx.fillStyle = '#d9f2ff';
  ctx.font = '12.5px system-ui, sans-serif';
  ctx.fillText(star.planet.name + ' · ' + type.name + ' · ' + star.planet.gravity, x0 + 24, y0 + 52);
  // Progress chip
  const taken = surf.nodes.filter((n) => n.taken).length;
  ctx.fillStyle = 'rgba(8,20,48,0.88)';
  roundRect(ctx, x0 + w - 196, y0 + h - 46, 184, 34, 8);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SAMPLES ' + taken + '/' + surf.nodes.length + ' · +' + surf.collected, x0 + w - 104, y0 + h - 24);
  ctx.restore();
}

function drawLander(ctx, x, groundY, time) {
  ctx.save();
  ctx.translate(x, groundY);
  // Legs
  ctx.strokeStyle = '#2b3a55'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-14, -18); ctx.lineTo(-24, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14, -18); ctx.lineTo(24, 0); ctx.stroke();
  // Body
  const g = ctx.createLinearGradient(0, -52, 0, -14);
  g.addColorStop(0, '#f2f9ff'); g.addColorStop(1, '#8fb8dd');
  ctx.fillStyle = g;
  roundRect(ctx, -24, -52, 48, 38, 8);
  ctx.fill();
  ctx.strokeStyle = '#123a5e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(0, -36, 9, 0, 6.283); ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff8c42';
  ctx.fillRect(-24, -22, 48, 5);
  // Beacon blink
  if (Math.sin(time * 3) > 0) {
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath(); ctx.arc(0, -56, 3.4, 0, 6.283); ctx.fill();
  }
  ctx.restore();
}

function drawRover(ctx, x, groundY, time, moving) {
  ctx.save();
  ctx.translate(x, groundY);
  const bob = moving ? Math.abs(Math.sin(time * 10)) * 1.6 : 0;
  ctx.translate(0, -bob);
  // Wheels
  ctx.fillStyle = '#22314d';
  for (const wx of [-20, 0, 20]) {
    ctx.beginPath(); ctx.arc(wx, -7, 7.5, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#9fd0f5'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(wx, -7, 2.4, 0, 6.283); ctx.fillStyle = '#9fd0f5'; ctx.fill();
    ctx.fillStyle = '#22314d';
  }
  // Chassis
  const g = ctx.createLinearGradient(0, -30, 0, -12);
  g.addColorStop(0, '#ffe9b0'); g.addColorStop(1, '#f5a83d');
  ctx.fillStyle = g;
  roundRect(ctx, -30, -30, 60, 17, 5);
  ctx.fill();
  ctx.strokeStyle = '#5e3a00'; ctx.lineWidth = 2; ctx.stroke();
  // Sample arm reaching forward
  ctx.strokeStyle = '#5e3a00'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(26, -22); ctx.lineTo(42, -12 + Math.sin(time * 2) * 2); ctx.stroke();
  ctx.fillStyle = '#fff7ae';
  ctx.beginPath(); ctx.arc(44, -11 + Math.sin(time * 2) * 2, 3.4, 0, 6.283); ctx.fill();
  // Mast + camera eye
  ctx.strokeStyle = '#5e3a00'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-14, -30); ctx.lineTo(-14, -46); ctx.stroke();
  ctx.fillStyle = '#2dd4ee';
  roundRect(ctx, -22, -54, 17, 10, 3);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#08324a';
  ctx.beginPath(); ctx.arc(-10, -49, 3, 0, 6.283); ctx.fill();
  // Dust puffs while driving
  if (moving) {
    ctx.fillStyle = 'rgba(255,240,210,0.55)';
    for (let i = 0; i < 4; i += 1) {
      const px = -34 - ((time * 40 + i * 13) % 26);
      ctx.beginPath(); ctx.arc(px, -3 - (i % 2) * 3, 3.4, 0, 6.283); ctx.fill();
    }
  }
  ctx.restore();
}
