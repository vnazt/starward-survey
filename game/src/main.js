// main.js — boot and frame loop for STARWARD SURVEY.
// Wires state, input, audio and the renderers; advances transit and scan
// animations; stages screenshot scenes when ?shot= is present.

import { newExpedition, finishJump, finishScan, starOf } from './state.js';
import { drawSpaceBackdrop, drawSectorBands, drawLanes, drawStars, drawShip, drawTransit, drawScanScene, toMapX, toMapY } from './render-map.js';
import { drawSurface } from './render-surface.js';
import { drawTopBar, drawPlanetCard, drawLogPanel, drawBanner, drawGradeScreen, drawHowToStrip } from './hud.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

let state = newExpedition(seed);
const audio = makeAudio();
let input = makeInput(state, canvas, audio);
let frozen = false;
let startTime = performance.now();

if (shot) {
  stageShot(shot, state);
  frozen = true;
  startTime = performance.now() - 1400; // banner mid-pop, rings mid-pulse
}

function render(time) {
  state.uiButtons = [];
  drawSpaceBackdrop(ctx, time, canvas.width, canvas.height);
  if (state.mode === 'grade') {
    drawGradeScreen(ctx, state, state.uiButtons, time);
  } else if (state.mode === 'surface') {
    drawSurface(ctx, state, time);
  } else if (state.mode === 'scan') {
    drawScanScene(ctx, state, time);
  } else {
    drawSectorBands(ctx, state);
    drawLanes(ctx, state, time);
    drawStars(ctx, state, time);
    if (state.mode === 'transit') {
      drawTransit(ctx, state, time);
    } else {
      const here = starOf(state, state.at);
      const x = toMapX(here.x); const y = toMapY(here.y);
      ctx.strokeStyle = 'rgba(255,209,102,0.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x, y, 24 + Math.sin(time * 2.4) * 2, 0, 6.283); ctx.stroke();
      // Docked beside the star, so the star and its name stay readable.
      drawShip(ctx, x - 30, y - 26, -0.5, 74, time, false);
    }
  }
  drawTopBar(ctx, state);
  drawPlanetCard(ctx, state, state.uiButtons, time);
  drawLogPanel(ctx, state);
  drawHowToStrip(ctx, state);
  if (state.banner && state.bannerAt === undefined) state.bannerAt = time;
  if (state.mode !== 'grade') drawBanner(ctx, state, time);
  if (state.banner && time - state.bannerAt > 4.5) { state.banner = null; state.bannerAt = undefined; }
}

function update(dt) {
  if (state.restartRequested) {
    state = newExpedition(seed + Math.floor(Math.random() * 1000) + 1);
    input = makeInput(state, canvas, audio);
    return;
  }
  if (state.mode === 'transit') {
    state.transit.t += dt / 1.7;
    if (state.transit.t >= 1) finishJump(state);
  } else if (state.mode === 'scan') {
    state.scanT += dt / 1.5;
    if (state.scanT >= 1) finishScan(state);
  } else if (state.mode === 'surface') {
    input.driveRover(dt);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = (now - startTime) / 1000;
  if (!frozen) update(dt);
  render(time);
  if (!frozen) requestAnimationFrame(frame);
}

if (frozen) {
  render(1.4);
  // Re-render a few times so fonts/gradients settle identically for the shot.
  setTimeout(() => render(1.4), 60);
  setTimeout(() => render(1.4), 160);
} else {
  requestAnimationFrame(frame);
}
