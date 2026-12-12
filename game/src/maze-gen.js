// maze-gen.js — seeded maze carving (recursive backtracker + braiding), BFS routes, dead-end census.
export const DIRS = [
  { dx: 0, dy: -1, bit: 1, opp: 4, name: 'north' },
  { dx: 1, dy: 0, bit: 2, opp: 8, name: 'east' },
  { dx: 0, dy: 1, bit: 4, opp: 1, name: 'south' },
  { dx: -1, dy: 0, bit: 8, opp: 2, name: 'west' },
];

// Small deterministic PRNG so every level (and screenshot) is reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function carveMaze(cols, rows, seed, braid) {
  const rand = mulberry32(seed);
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [0];
  seen[0] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const cx = cur % cols, cy = (cur / cols) | 0;
    const options = DIRS.filter(d => {
      const nx = cx + d.dx, ny = cy + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[(rand() * options.length) | 0];
    const nxt = (cy + d.dy) * cols + (cx + d.dx);
    walls[cur] &= ~d.bit;
    walls[nxt] &= ~d.opp;
    seen[nxt] = 1;
    stack.push(nxt);
  }
  // Braid: knock through a few extra walls so loops exist and route choice matters.
  for (let i = 0; i < cols * rows; i++) {
    if (rand() > braid) continue;
    const cx = i % cols, cy = (i / cols) | 0;
    const closed = DIRS.filter(d => {
      const nx = cx + d.dx, ny = cy + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && (walls[i] & d.bit);
    });
    if (!closed.length) continue;
    const d = closed[(rand() * closed.length) | 0];
    walls[i] &= ~d.bit;
    walls[(cy + d.dy) * cols + (cx + d.dx)] &= ~d.opp;
  }
  return { cols, rows, walls, rand };
}

export const idx = (m, x, y) => y * m.cols + x;
export const openDirs = (m, x, y) => DIRS.filter(d => !(m.walls[idx(m, x, y)] & d.bit));
export const degree = (m, x, y) => openDirs(m, x, y).length;

// Breadth-first route; `blocked` is a Set of cell indexes that may not be entered (locked gates).
export function findPath(m, sx, sy, tx, ty, blocked = new Set()) {
  const prev = new Int32Array(m.cols * m.rows).fill(-2);
  const queue = [idx(m, sx, sy)];
  prev[queue[0]] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur === idx(m, tx, ty)) break;
    const cx = cur % m.cols, cy = (cur / m.cols) | 0;
    for (const d of openDirs(m, cx, cy)) {
      const n = idx(m, cx + d.dx, cy + d.dy);
      if (prev[n] !== -2 || blocked.has(n)) continue;
      prev[n] = cur;
      queue.push(n);
    }
  }
  const goal = idx(m, tx, ty);
  if (prev[goal] === -2) return null;
  const path = [];
  for (let c = goal; c !== -1; c = prev[c]) path.push({ x: c % m.cols, y: (c / m.cols) | 0 });
  return path.reverse();
}

// Farthest reachable cell from a start — used to place the exit worth finding.
export function farthestCell(m, sx, sy) {
  const dist = new Int32Array(m.cols * m.rows).fill(-1);
  const queue = [idx(m, sx, sy)];
  dist[queue[0]] = 0;
  let far = queue[0];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head], cx = cur % m.cols, cy = (cur / m.cols) | 0;
    if (dist[cur] > dist[far]) far = cur;
    for (const d of openDirs(m, cx, cy)) {
      const n = idx(m, cx + d.dx, cy + d.dy);
      if (dist[n] === -1) { dist[n] = dist[cur] + 1; queue.push(n); }
    }
  }
  return { x: far % m.cols, y: (far / m.cols) | 0, dist: dist[far], distMap: dist };
}

export function deadEnds(m, exclude = new Set()) {
  const out = [];
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    if (degree(m, x, y) === 1 && !exclude.has(idx(m, x, y))) out.push({ x, y });
  }
  return out;
}
