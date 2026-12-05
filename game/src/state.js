// state.js — expedition rules for STARWARD SURVEY.
// Pure logic, no drawing: jump costs, scans, landings, discoveries, upgrades,
// and the final survey grade. The playtest drives this module headlessly.

import { EXPEDITION_SOLS, generateGalaxy, lanesFrom, makeRng, siteKind } from './galaxy.js';

export const UPGRADES = [
  { id: 'aux-tank', name: 'Aux Tank', cost: 8, text: 'Fuel capacity +15' },
  { id: 'deep-scanner', name: 'Deep Scanner', cost: 10, text: 'Scans reveal hidden stars nearby' },
  { id: 'plated-hull', name: 'Plated Hull', cost: 8, text: 'Hull +20 max, repair 10 now' },
  { id: 'ion-sails', name: 'Ion Sails', cost: 12, text: 'Every lane costs 1 less fuel' },
];

export const DISCOVERY_KINDS = [
  { id: 'volatile-ice', name: 'Volatile Ice Pocket', text: 'Fuel +10 from a venting ice pocket', effect: 'fuel', amount: 10 },
  { id: 'beacon-echo', name: 'Beacon Echo', text: 'An old beacon answers: 2 stars revealed', effect: 'reveal', amount: 2 },
  { id: 'solar-storm', name: 'Solar Storm Warning', text: 'Storm front: next jump costs +1 sol', effect: 'storm', amount: 1 },
  { id: 'hull-breach', name: 'Hull Breach', text: 'Micrometeorite strike: Hull −8', effect: 'hull', amount: -8 },
  { id: 'rich-vein', name: 'Rich Vein Charted', text: 'Next landing yields double samples', effect: 'rich', amount: 2 },
  { id: 'calm-drift', name: 'Calm Drift', text: 'A calm current: next jump costs 1 less fuel', effect: 'drift', amount: 1 },
];

export function newExpedition(seed) {
  const galaxy = generateGalaxy(seed);
  const state = {
    seed,
    galaxy,
    rng: makeRng(seed * 7919 + 13),
    at: galaxy.homeId,
    selected: galaxy.homeId,
    fuel: 30, fuelMax: 40,
    hull: 50, hullMax: 50,
    samples: 0,
    sol: 1,
    mode: 'map', // map | transit | scan | surface | grade
    transit: null, // {from, to, t, fuel}
    scanT: 0,
    surface: null, // {starId, siteIndex, nodes, roverX, collected}
    upgrades: [],
    stormNext: false,
    richNext: false,
    driftNext: false,
    log: [],
    discoveries: 0,
    planetsSurveyed: 0,
    sectorsReached: new Set([0]),
    banner: null, // {title, text, kind}
    over: false,
    grade: null,
  };
  addLog(state, 'launch', 'Expedition launched from ' + starOf(state, state.at).name);
  addLog(state, 'scan', 'Home star charted: ' + starOf(state, state.at).planet.name);
  return state;
}

export function starOf(state, id) { return state.galaxy.stars[id]; }
export function hasUpgrade(state, id) { return state.upgrades.includes(id); }

export function addLog(state, icon, text) {
  state.log.push({ sol: state.sol, icon, text });
  if (state.log.length > 60) state.log.shift();
}

export function laneCost(state, fromId, toId) {
  const lane = state.galaxy.lanes.find((l) => (l.a === fromId && l.b === toId) || (l.a === toId && l.b === fromId));
  if (!lane) return null;
  let fuel = lane.fuel;
  if (hasUpgrade(state, 'ion-sails')) fuel = Math.max(1, fuel - 1);
  if (state.driftNext) fuel = Math.max(1, fuel - 1);
  return { fuel, sols: state.stormNext ? 2 : 1 };
}

export function reachable(state) {
  return lanesFrom(state.galaxy, state.at)
    .map((l) => ({ ...l, cost: laneCost(state, state.at, l.to) }))
    .filter((l) => !starOf(state, l.to).hidden);
}

export function canJump(state, toId) {
  const cost = laneCost(state, state.at, toId);
  if (!cost) return { ok: false, why: 'No lane to that star' };
  if (starOf(state, toId).hidden) return { ok: false, why: 'Star not charted yet' };
  if (state.fuel < cost.fuel) return { ok: false, why: 'Not enough fuel' };
  return { ok: true, cost };
}

export function beginJump(state, toId) {
  const check = canJump(state, toId);
  if (!check.ok) return check;
  state.fuel -= check.cost.fuel;
  state.sol += check.cost.sols;
  state.stormNext = false;
  state.driftNext = false;
  state.transit = { from: state.at, to: toId, t: 0, fuel: check.cost.fuel };
  state.mode = 'transit';
  addLog(state, 'jump', 'Jump to ' + starOf(state, toId).name + ' (−' + check.cost.fuel + ' fuel)');
  return { ok: true };
}

export function finishJump(state) {
  const to = state.transit.to;
  state.at = to;
  state.selected = to;
  state.transit = null;
  state.mode = 'map';
  const star = starOf(state, to);
  star.visited = true;
  state.sectorsReached.add(star.sector);
  addLog(state, 'arrive', 'Arrived at ' + star.name + ' (' + star.planet.name + ')');
  maybeDiscovery(state, 0.16);
  checkEnd(state);
}

export function beginScan(state) {
  if (state.mode !== 'map') return { ok: false };
  state.mode = 'scan';
  state.scanT = 0;
  return { ok: true };
}

export function finishScan(state) {
  const star = starOf(state, state.at);
  star.scanned = true;
  state.mode = 'map';
  const kinds = star.planet.sites.map((s) => siteKind(s.kind).name).join(', ');
  addLog(state, 'scan', 'Scan of ' + star.planet.name + ': ' + star.planet.sites.length + ' sites — ' + kinds);
  if (hasUpgrade(state, 'deep-scanner')) {
    let revealed = 0;
    for (const lane of lanesFrom(state.galaxy, state.at)) {
      const n = starOf(state, lane.to);
      if (n.hidden) { n.hidden = false; revealed += 1; }
    }
    if (revealed > 0) addLog(state, 'reveal', 'Deep Scanner charted ' + revealed + ' hidden star' + (revealed > 1 ? 's' : ''));
  }
  maybeDiscovery(state, 0.20);
}

export function landAt(state, siteIndex) {
  const star = starOf(state, state.at);
  if (!star.scanned) return { ok: false, why: 'Scan the planet first' };
  const site = star.planet.sites[siteIndex];
  if (!site) return { ok: false, why: 'No such site' };
  if (site.surveyed) return { ok: false, why: 'Site already surveyed' };
  state.sol += 1;
  // Harsh gravity can bite on descent.
  const g = parseFloat(star.planet.gravity);
  if (g >= 1.8 && state.rng() < 0.35) {
    state.hull -= 5;
    addLog(state, 'hull', 'Hard landing in ' + star.planet.gravity + ': Hull −5');
  }
  const nodeCount = 3 + Math.floor(state.rng() * 3); // 3..5 sample nodes
  const nodes = [];
  for (let i = 0; i < nodeCount; i += 1) {
    nodes.push({ x: 90 + i * (760 / nodeCount) + state.rng() * 60, taken: false, value: 1 + Math.floor(state.rng() * 2) });
  }
  state.surface = { starId: state.at, siteIndex, nodes, roverX: 60, collected: 0 };
  state.mode = 'surface';
  addLog(state, 'land', 'Landed at ' + siteKind(site.kind).name + ' on ' + star.planet.name);
  checkEnd(state);
  if (state.over) { state.surface = null; return { ok: false, why: 'The landing broke the ship' }; }
  return { ok: true };
}

export function collectNode(state, node) {
  if (node.taken) return 0;
  node.taken = true;
  const mult = state.richNext ? 2 : 1;
  const got = node.value * mult;
  state.samples += got;
  state.surface.collected += got;
  return got;
}

export function finishLanding(state) {
  const surf = state.surface;
  const star = starOf(state, surf.starId);
  const site = star.planet.sites[surf.siteIndex];
  const kind = siteKind(site.kind);
  site.surveyed = true;
  state.richNext = false;
  state.planetsSurveyed += 1;
  let bannerText = kind.name + ' surveyed';
  if (kind.effect === 'fuel') { state.fuel = Math.min(state.fuelMax, state.fuel + kind.amount); bannerText += ' — Fuel +' + kind.amount; }
  if (kind.effect === 'samples') { state.samples += kind.amount; bannerText += ' — Samples +' + kind.amount; }
  if (kind.effect === 'hull') { state.hull = Math.min(state.hullMax, state.hull + kind.amount); bannerText += ' — Hull +' + kind.amount; }
  if (kind.effect === 'time') { state.sol = Math.max(1, state.sol - kind.amount); bannerText += ' — ' + kind.amount + ' sols refunded'; }
  if (kind.effect === 'risky') {
    state.samples += kind.amount;
    if (state.rng() < 0.5) { state.hull -= 4; bannerText += ' — Samples +' + kind.amount + ', storm damage Hull −4'; }
    else bannerText += ' — Samples +' + kind.amount + ', rode the storm clean';
  }
  if (kind.effect === 'reveal') {
    const n = revealStars(state, kind.amount);
    bannerText += ' — ' + n + ' hidden stars charted';
  }
  if (kind.effect === 'relay') bannerText += ' — relay open: buy upgrades';
  addLog(state, 'site', bannerText);
  state.banner = { title: 'DISCOVERY', text: bannerText, kind: kind.id };
  state.surface = null;
  state.mode = 'map';
  maybeDiscovery(state, 0.25);
  checkEnd(state);
  if (state.over) state.mode = 'grade';
  return bannerText;
}

export function revealStars(state, count) {
  let done = 0;
  const hidden = state.galaxy.stars.filter((s) => s.hidden)
    .sort((p, q) => Math.hypot(p.x - starOf(state, state.at).x, p.y - starOf(state, state.at).y)
      - Math.hypot(q.x - starOf(state, state.at).x, q.y - starOf(state, state.at).y));
  for (const s of hidden) {
    if (done >= count) break;
    s.hidden = false; done += 1;
  }
  return done;
}

export function maybeDiscovery(state, chance) {
  if (state.rng() >= chance) return null;
  const kind = DISCOVERY_KINDS[Math.floor(state.rng() * DISCOVERY_KINDS.length)];
  applyDiscovery(state, kind);
  return kind;
}

export function applyDiscovery(state, kind) {
  state.discoveries += 1;
  if (kind.effect === 'fuel') state.fuel = Math.min(state.fuelMax, state.fuel + kind.amount);
  if (kind.effect === 'reveal') revealStars(state, kind.amount);
  if (kind.effect === 'storm') state.stormNext = true;
  if (kind.effect === 'hull') state.hull += kind.amount;
  if (kind.effect === 'rich') state.richNext = true;
  if (kind.effect === 'drift') state.driftNext = true;
  addLog(state, 'discovery', kind.name + ': ' + kind.text);
  state.banner = { title: 'DISCOVERY', text: kind.name + ' — ' + kind.text, kind: kind.id };
}

export function atRelay(state) {
  const star = starOf(state, state.at);
  return star.scanned && star.planet.sites.some((s) => s.kind === 'relay');
}

export function buyUpgrade(state, id) {
  const up = UPGRADES.find((u) => u.id === id);
  if (!up) return { ok: false, why: 'No such upgrade' };
  if (!atRelay(state)) return { ok: false, why: 'No relay station here' };
  if (hasUpgrade(state, id)) return { ok: false, why: 'Already fitted' };
  if (state.samples < up.cost) return { ok: false, why: 'Not enough samples' };
  state.samples -= up.cost;
  state.upgrades.push(id);
  if (id === 'aux-tank') state.fuelMax += 15;
  if (id === 'plated-hull') { state.hullMax += 20; state.hull = Math.min(state.hullMax, state.hull + 10); }
  addLog(state, 'upgrade', 'Fitted ' + up.name + ' (−' + up.cost + ' samples)');
  return { ok: true };
}

export function surveyScore(state) {
  return state.samples + state.planetsSurveyed * 2 + state.sectorsReached.size * 5 + state.discoveries;
}

export function gradeFor(score) {
  if (score >= 170) return 'S';
  if (score >= 125) return 'A';
  if (score >= 85) return 'B';
  if (score >= 50) return 'C';
  return 'D';
}

export function checkEnd(state) {
  if (state.over) return;
  if (state.hull <= 0) {
    state.hull = 0;
    endExpedition(state, 'The Kestrel\'s Wake broke up — survey transmitted home');
  } else if (state.sol > EXPEDITION_SOLS) {
    endExpedition(state, 'Sol 40: expedition window closed, survey filed');
  }
}

export function endExpedition(state, reason) {
  state.over = true;
  state.mode = 'grade';
  const score = surveyScore(state);
  state.grade = { score, letter: gradeFor(score), reason };
  addLog(state, 'grade', reason + ' — Survey grade ' + state.grade.letter + ' (' + score + ')');
}
