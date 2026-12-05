// shots.js — staged screenshot scenes for STARWARD SURVEY (?shot=cover|scan|surface|grade).
// Each scene plays the real rules forward from a fresh expedition — scans,
// landings, jumps and discoveries all go through state.js — then freezes at a
// photogenic moment, so every screenshot is a frame the game really produces.

import {
  applyDiscovery, beginJump, beginScan, buyUpgrade, collectNode, finishJump,
  finishLanding, finishScan, landAt, reachable, starOf,
} from './state.js';
import { DISCOVERY_KINDS } from './state.js';

function scanHere(state) { beginScan(state); state.scanT = 1; finishScan(state); }

function surveySite(state, index) {
  if (!landAt(state, index).ok) return false;
  for (const node of state.surface.nodes) collectNode(state, node);
  finishLanding(state);
  return true;
}

function jumpTo(state, starId) {
  if (!beginJump(state, starId).ok) return false;
  state.transit.t = 1;
  finishJump(state);
  return true;
}

// BFS over the lane graph, then fly the path hop by hop.
function pathTo(state, targetId) {
  const prev = new Map([[state.at, null]]);
  const queue = [state.at];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === targetId) break;
    for (const lane of state.galaxy.lanes) {
      const next = lane.a === cur ? lane.b : lane.b === cur ? lane.a : null;
      if (next === null || prev.has(next)) continue;
      if (starOf(state, next).hidden) continue;
      prev.set(next, cur);
      queue.push(next);
    }
  }
  if (!prev.has(targetId)) return false;
  const path = [];
  let node = targetId;
  while (node !== null && node !== state.at) { path.unshift(node); node = prev.get(node); }
  for (const hop of path) {
    refuelIfNeeded(state);
    if (!jumpTo(state, hop)) return false;
  }
  return state.at === targetId;
}

function bestJump(state, preferSector) {
  const options = reachable(state)
    .filter((l) => state.fuel >= l.cost.fuel)
    .sort((p, q) => {
      const ps = starOf(state, p.to); const qs = starOf(state, q.to);
      const pv = (ps.visited ? 0 : 2) + (ps.sector === preferSector ? 2 : 0) - p.cost.fuel * 0.1;
      const qv = (qs.visited ? 0 : 2) + (qs.sector === preferSector ? 2 : 0) - q.cost.fuel * 0.1;
      return qv - pv;
    });
  return options.length ? options[0].to : null;
}

function refuelIfNeeded(state) {
  if (state.fuel < 12 && state.samples >= 6) {
    state.samples -= 6;
    state.fuel = Math.min(state.fuelMax, state.fuel + 10);
  }
}

// Greedy autopilot: scan, survey the best site, buy at relays, push outward.
function autopilotStep(state) {
  const star = starOf(state, state.at);
  if (!star.scanned) { scanHere(state); return; }
  const open = star.planet.sites.findIndex((s) => !s.surveyed && s.kind !== 'relay');
  if (open >= 0 && state.sol < 37) { surveySite(state, open); return; }
  if (star.planet.sites.some((s) => s.kind === 'relay') && state.samples >= 25) {
    for (const id of ['aux-tank', 'ion-sails', 'deep-scanner', 'plated-hull']) {
      if (buyUpgrade(state, id).ok) return;
    }
  }
  refuelIfNeeded(state);
  const target = bestJump(state, Math.min(4, star.sector + 1));
  if (target !== null) { jumpTo(state, target); return; }
  refuelIfNeeded(state);
  const any = bestJump(state, star.sector);
  if (any !== null) jumpTo(state, any);
}

function playExpedition(state, steps) {
  for (let i = 0; i < steps && !state.over; i += 1) autopilotStep(state);
}

export function stageShot(name, state) {
  if (name === 'grade') {
    playExpedition(state, 300);
    return;
  }
  if (name === 'scan') {
    // Fly out two sectors, then freeze mid-scan over a rich planet.
    playExpedition(state, 9);
    if (!starOf(state, state.at).scanned) { beginScan(state); state.scanT = 0.72; }
    else {
      const target = bestJump(state, Math.min(4, starOf(state, state.at).sector + 1));
      if (target !== null && jumpTo(state, target)) { beginScan(state); state.scanT = 0.72; }
    }
    return;
  }
  if (name === 'surface') {
    // Fly to a fresh star so the landing site is guaranteed unsurveyed.
    playExpedition(state, 6);
    let star = starOf(state, state.at);
    let idx = star.scanned ? star.planet.sites.findIndex((s) => !s.surveyed && s.kind !== 'relay') : -1;
    if (idx < 0) {
      const target = bestJump(state, Math.min(4, star.sector + 1));
      if (target !== null) jumpTo(state, target);
      star = starOf(state, state.at);
      if (!star.scanned) scanHere(state);
      idx = star.planet.sites.findIndex((s) => !s.surveyed && s.kind !== 'relay');
    }
    if (idx >= 0 && landAt(state, idx).ok) {
      // Drive partway: collect the first two nodes, rover mid-field.
      const nodes = state.surface.nodes;
      collectNode(state, nodes[0]);
      if (nodes[1]) collectNode(state, nodes[1]);
      state.surface.roverX = nodes[Math.min(2, nodes.length - 1)].x - 40;
      state.surface.moving = true;
      applyDiscovery(state, DISCOVERY_KINDS.find((d) => d.id === 'rich-vein'));
      state.bannerAt = 0;
    }
    return;
  }
  // cover: a mid-expedition jump — ship large on the chart mid-lane,
  // destination card open with sites, log full of finds. Pathfind to the
  // scanned star with the best mid-chart lane, fly there and back so the
  // destination is scanned, then freeze mid-jump.
  playExpedition(state, 11);
  if (!starOf(state, state.at).scanned) scanHere(state);
  const laneScore = (a, b) => {
    const midY = (a.y + b.y) / 2;
    const len = Math.hypot(a.x - b.x, a.y - b.y);
    const bandPenalty = midY < 110 || midY > 330 ? 400 : 0;
    return bandPenalty + Math.abs(midY - 220) - len * 0.25;
  };
  let bestPair = null;
  for (const lane of state.galaxy.lanes) {
    const A = starOf(state, lane.a); const B = starOf(state, lane.b);
    if (A.hidden || B.hidden) continue;
    if (!A.scanned && !B.scanned) continue;
    const from = A.scanned ? A : B;
    const to = A.scanned ? B : A;
    const score = laneScore(from, to);
    if (!bestPair || score < bestPair.score) bestPair = { from: from.id, to: to.id, score };
  }
  if (bestPair && pathTo(state, bestPair.from)) {
    refuelIfNeeded(state);
    if (jumpTo(state, bestPair.to)) {
      if (!starOf(state, state.at).scanned) scanHere(state);
      jumpTo(state, bestPair.from);
      if (beginJump(state, bestPair.to).ok) {
        state.transit.t = 0.45;
        state.selected = bestPair.to;
      }
    }
  }
  if (!state.banner) {
    applyDiscovery(state, DISCOVERY_KINDS.find((d) => d.id === 'beacon-echo'));
    state.bannerAt = 0;
  }
}
