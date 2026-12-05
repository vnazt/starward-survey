// galaxy.js — seeded star-chart generation for STARWARD SURVEY.
// Builds 5 sectors of stars joined by jump lanes. Every star holds one planet
// with sites to survey. All randomness flows from one mulberry32 stream so a
// seed always rebuilds the same chart (playtests and screenshots rely on it).

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SECTOR_NAMES = ['Home Reach', 'Amber Drift', 'The Shallows', 'Violet Deep', 'The Far Verge'];
export const EXPEDITION_SOLS = 40;

export const PLANET_TYPES = [
  { id: 'verdant', name: 'Verdant', hue: 130, sky: '#7fe0a8', ground: '#1d6b3c', note: 'breathable air, dense canopy' },
  { id: 'arid', name: 'Arid', hue: 32, sky: '#ffd9a0', ground: '#a8662a', note: 'dry winds, salt flats' },
  { id: 'glacial', name: 'Glacial', hue: 200, sky: '#cfeaff', ground: '#5f93b8', note: 'ice sheets over dark seas' },
  { id: 'volcanic', name: 'Volcanic', hue: 8, sky: '#ffb08a', ground: '#7a2d1a', note: 'lava fields, ash rain' },
  { id: 'oceanic', name: 'Oceanic', hue: 215, sky: '#9fd8ff', ground: '#14507e', note: 'one world-spanning sea' },
  { id: 'barren', name: 'Barren', hue: 45, sky: '#e8dcc0', ground: '#8a7a5c', note: 'cratered regolith plains' },
  { id: 'crystal', name: 'Crystal', hue: 285, sky: '#e3b8ff', ground: '#6d3a9e', note: 'singing crystal forests' },
  { id: 'storm', name: 'Storm Giant', hue: 255, sky: '#b8c4ff', ground: '#3d4a9e', note: 'banded gas giant, moons below' },
];

export const SITE_KINDS = [
  { id: 'ice-vein', name: 'Volatile Ice Vein', icon: '❄', yieldText: 'Refuel +14', effect: 'fuel', amount: 14 },
  { id: 'mineral-seam', name: 'Mineral Seam', icon: '◆', yieldText: 'Samples +3', effect: 'samples', amount: 3 },
  { id: 'ruin', name: 'Sunken Ruin', icon: '⌂', yieldText: 'Samples +4, may stir events', effect: 'samples', amount: 4 },
  { id: 'beacon', name: 'Derelict Beacon', icon: '✦', yieldText: 'Reveals 2 hidden stars', effect: 'reveal', amount: 2 },
  { id: 'wreck', name: 'Old Wreck', icon: '⚙', yieldText: 'Salvage: Hull +8', effect: 'hull', amount: 8 },
  { id: 'geyser', name: 'Geyser Field', icon: '♨', yieldText: 'Samples +3', effect: 'samples', amount: 3 },
  { id: 'crystal-spire', name: 'Crystal Spire', icon: '▲', yieldText: 'Samples +5', effect: 'samples', amount: 5 },
  { id: 'storm-front', name: 'Storm Front', icon: '≋', yieldText: 'Samples +4, Hull −4 risk', effect: 'risky', amount: 4 },
  { id: 'relay', name: 'Relay Station', icon: '⌖', yieldText: 'Buy upgrades with samples', effect: 'relay', amount: 0 },
  { id: 'biolume-reef', name: 'Biolume Reef', icon: '✿', yieldText: 'Samples +4', effect: 'samples', amount: 4 },
  { id: 'archive-vault', name: 'Archive Vault', icon: '▣', yieldText: 'Samples +7', effect: 'samples', amount: 7 },
  { id: 'wind-shrine', name: 'Shrine of Winds', icon: '↺', yieldText: 'Time refund: −2 sols', effect: 'time', amount: 2 },
];

const STAR_A = ['Kel', 'Vor', 'Ash', 'Mir', 'Tal', 'Ond', 'Ser', 'Hal', 'Ith', 'Ryn', 'Gal', 'Nem', 'Ost', 'Pyr', 'Ula', 'Wen', 'Xan', 'Yor', 'Zel', 'Cor'];
const STAR_B = ['ara', 'eth', 'ion', 'ora', 'une', 'is', 'ax', 'el', 'or', 'ia', 'um', 'ek', 'ov', 'an', 'ir'];
const PLANET_SUFFIX = ['Prime', 'Minor', 'Major', 'Deep', 'Reach', 'Crown', 'Fall', 'Rest', 'Gate', 'Veil'];

function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

function starName(rng, used) {
  for (let i = 0; i < 40; i += 1) {
    const n = pick(rng, STAR_A) + pick(rng, STAR_B);
    if (!used.has(n)) { used.add(n); return n; }
  }
  return 'Star-' + used.size;
}

// Chart space: x in [0, 1000], y in [0, 560]. Sector s occupies a vertical band;
// deeper sectors hold rarer planet types and richer sites, and their lanes run longer.
export function generateGalaxy(seed) {
  const rng = makeRng(seed);
  const usedNames = new Set();
  const stars = [];
  const lanes = [];
  let id = 0;
  for (let s = 0; s < 5; s += 1) {
    const count = 6 + Math.floor(rng() * 4); // 6..9
    const x0 = 60 + s * 190;
    for (let i = 0; i < count; i += 1) {
      const x = x0 + rng() * 150;
      const y = 50 + rng() * 460;
      const name = starName(rng, usedNames);
      // Planet type: outer sectors skew to the rare end of the table.
      const depthBias = s / 4;
      const tIdx = Math.min(PLANET_TYPES.length - 1, Math.floor(Math.pow(rng(), 1 - depthBias * 0.55) * PLANET_TYPES.length));
      const type = PLANET_TYPES[tIdx];
      const siteCount = 2 + Math.floor(rng() * 3); // 2..4
      const sites = [];
      for (let k = 0; k < siteCount; k += 1) {
        // Rich sites (vault, spire) are likelier further out.
        const rich = rng() < 0.10 + depthBias * 0.22;
        const pool = rich
          ? SITE_KINDS.filter((k2) => k2.amount >= 5 || k2.effect === 'relay' || k2.effect === 'reveal')
          : SITE_KINDS.filter((k2) => k2.amount <= 4);
        const kind = pick(rng, pool);
        sites.push({ kind: kind.id, surveyed: false });
      }
      if (s > 0 && rng() < 0.30) sites.push({ kind: 'relay', surveyed: false });
      stars.push({
        id: id++,
        name,
        sector: s,
        x: Math.round(x),
        y: Math.round(y),
        hidden: s >= 2 && rng() < 0.30,
        scanned: false,
        visited: false,
        planet: {
          name: name + ' ' + pick(rng, PLANET_SUFFIX),
          type: type.id,
          gravity: (0.4 + rng() * 1.8).toFixed(1) + ' g',
          atmosphere: pick(rng, ['breathable', 'thin', 'toxic', 'none', 'dense']),
          sites,
        },
      });
    }
  }
  // Lanes: each star links to its 2 nearest neighbours in the same or next sector.
  const laneKey = new Set();
  function addLane(a, b) {
    if (a === b) return;
    const key = a < b ? a + '-' + b : b + '-' + a;
    if (laneKey.has(key)) return;
    laneKey.add(key);
    const A = stars[a]; const B = stars[b];
    const dist = Math.hypot(A.x - B.x, A.y - B.y);
    lanes.push({ a, b, dist: Math.round(dist), fuel: 2 + Math.floor(dist / 70) });
  }
  for (const star of stars) {
    const near = stars
      .filter((o) => o.id !== star.id && Math.abs(o.sector - star.sector) <= 1)
      .sort((p, q) => Math.hypot(p.x - star.x, p.y - star.y) - Math.hypot(q.x - star.x, q.y - star.y));
    addLane(star.id, near[0].id);
    addLane(star.id, near[1].id);
  }
  // Guarantee sector gateways: nearest cross-sector pair per boundary.
  for (let s = 0; s < 4; s += 1) {
    let best = null;
    for (const a of stars.filter((x) => x.sector === s)) {
      for (const b of stars.filter((x) => x.sector === s + 1)) {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (!best || d < best.d) best = { a: a.id, b: b.id, d };
      }
    }
    addLane(best.a, best.b);
  }
  const home = stars.filter((x) => x.sector === 0).sort((p, q) => p.x - q.x)[0];
  home.hidden = false; home.visited = true; home.scanned = true;
  // Connectivity repair: nearest-neighbour lanes can leave a sector split into
  // two clusters. Bridge any unreached star to the nearest reached one so the
  // whole chart is always flyable from home.
  const reached = new Set([home.id]);
  const queue = [home.id];
  while (queue.length) {
    const cur = queue.pop();
    for (const l of lanes) {
      const other = l.a === cur ? l.b : l.b === cur ? l.a : null;
      if (other !== null && !reached.has(other)) { reached.add(other); queue.push(other); }
    }
  }
  for (const star of stars) {
    if (reached.has(star.id)) continue;
    let best = null;
    for (const r of reached) {
      const d = Math.hypot(stars[r].x - star.x, stars[r].y - star.y);
      if (!best || d < best.d) best = { id: r, d };
    }
    addLane(star.id, best.id);
    reached.add(star.id);
  }
  // Gateway stars (either end of a cross-sector lane) are never hidden, so
  // pushing outward is never walled off by an uncharted star.
  for (const l of lanes) {
    if (stars[l.a].sector !== stars[l.b].sector) { stars[l.a].hidden = false; stars[l.b].hidden = false; }
  }
  return { stars, lanes, homeId: home.id, seed };
}

export function lanesFrom(galaxy, starId) {
  return galaxy.lanes.filter((l) => l.a === starId || l.b === starId)
    .map((l) => ({ to: l.a === starId ? l.b : l.a, fuel: l.fuel, dist: l.dist }));
}

export function siteKind(id) { return SITE_KINDS.find((k) => k.id === id); }
export function planetType(id) { return PLANET_TYPES.find((t) => t.id === id); }
