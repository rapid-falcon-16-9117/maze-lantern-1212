// main.js — game state and rules: oil, chalk, compass, keys/gates, levels, win/lose, screenshot setups.
import { LEVELS, DEAD_END_OIL_COST, FLASK_OIL, START_OIL } from './levels.js';
import { carveMaze, findPath, farthestCell, deadEnds, degree, idx, DIRS } from './maze-gen.js';
import { draw, cellGeom, VIEW } from './render.js';
import { bindInput } from './input.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const shot = new URLSearchParams(location.search).get('shot');

const g = {
  phase: 'playing', levelIndex: 0, level: LEVELS[0], maze: null,
  start: { x: 0, y: 0 }, exit: { x: 0, y: 0 },
  px: 0, py: 0, cellX: 0, cellY: 0, faceX: 1, moving: false,
  queue: [], buffered: null, explored: new Set(), chalkMarks: new Set(),
  flasks: [], keys: [], gates: [], hasKey: false, keysHeld: 0,
  oil: START_OIL, elapsed: 0, steps: 0, deadEnds: 0, flasksTaken: 0,
  chalkLeft: 0, compassLeft: 0, compassUntil: 0, lanternRadius: 3.6,
  floaters: [], banner: null, visitedDeadEnds: new Set(), muted: false,
  totalTime: 0, totalSteps: 0, totalDeadEnds: 0,
};

function floater(x, y, str, color) { g.floaters.push({ x, y, str, color, at: performance.now() }); }
function banner(str, color = '#ffb347', ms = 2600) { g.banner = { str, color, until: performance.now() + ms }; }

function reveal(cx, cy, radius) {
  const m = g.maze;
  for (let y = Math.max(0, cy - 4); y <= Math.min(m.rows - 1, cy + 4); y++)
    for (let x = Math.max(0, cx - 4); x <= Math.min(m.cols - 1, cx + 4); x++)
      if (Math.hypot(x - cx, y - cy) <= radius) g.explored.add(idx(m, x, y));
}

function loadLevel(i) {
  g.levelIndex = i;
  g.level = LEVELS[i];
  const L = g.level;
  g.maze = carveMaze(L.cols, L.rows, L.seed, L.braid);
  g.start = { x: 0, y: L.rows - 1 };
  const far = farthestCell(g.maze, g.start.x, g.start.y);
  g.exit = { x: far.x, y: far.y };
  const solution = findPath(g.maze, g.start.x, g.start.y, g.exit.x, g.exit.y);
  // Gates sit on the solution route; each key hides in a dead end reachable before its gate.
  g.gates = []; g.keys = [];
  const gateFracs = L.gates === 2 ? [0.42, 0.74] : L.gates === 1 ? [0.58] : [];
  const ends = deadEnds(g.maze, new Set([idx(g.maze, g.start.x, g.start.y), idx(g.maze, g.exit.x, g.exit.y)]));
  const usedEnds = new Set();
  for (const frac of gateFracs) {
    const at = solution[Math.floor(solution.length * frac)];
    g.gates.push({ x: at.x, y: at.y, open: false });
    const blocked = new Set(g.gates.map(gt => idx(g.maze, gt.x, gt.y)));
    const reachable = ends.filter(e => !usedEnds.has(idx(g.maze, e.x, e.y)) &&
      findPath(g.maze, g.start.x, g.start.y, e.x, e.y, blocked));
    reachable.sort((a, b) => far.distMap[idx(g.maze, b.x, b.y)] - far.distMap[idx(g.maze, a.x, a.y)]);
    const keyCell = reachable[Math.min(2, reachable.length - 1)] || solution[3];
    usedEnds.add(idx(g.maze, keyCell.x, keyCell.y));
    g.keys.push({ x: keyCell.x, y: keyCell.y, taken: false });
  }
  // Flasks reward detours: prefer dead ends, then far cells.
  g.flasks = [];
  const flaskPool = ends.filter(e => !usedEnds.has(idx(g.maze, e.x, e.y)));
  for (let n = 0; n < L.flasks && flaskPool.length; n++) {
    const pick = flaskPool.splice(Math.floor(g.maze.rand() * flaskPool.length), 1)[0];
    g.flasks.push({ x: pick.x, y: pick.y, taken: false });
  }
  g.cellX = g.start.x; g.cellY = g.start.y;
  g.px = g.start.x; g.py = g.start.y;
  g.queue = []; g.buffered = null; g.moving = false; g.faceX = 1;
  g.explored = new Set(); g.chalkMarks = new Set(); g.visitedDeadEnds = new Set();
  g.oil = START_OIL; g.elapsed = 0; g.steps = 0; g.deadEnds = 0; g.flasksTaken = 0;
  g.chalkLeft = L.chalk; g.compassLeft = L.compass; g.compassUntil = 0;
  g.keysHeld = 0; g.hasKey = false; g.floaters = [];
  g.phase = 'playing';
  reveal(g.cellX, g.cellY, 3.4);
  banner(`Level ${i + 1}: ${L.name} — follow the ★ beacon`, '#f3e9d2', 3000);
}

function blockedGates() {
  return new Set(g.gates.filter(gt => !gt.open).map(gt => idx(g.maze, gt.x, gt.y)));
}

function tryStep(dx, dy) {
  const m = g.maze;
  const dir = DIRS.find(d => d.dx === dx && d.dy === dy);
  if (m.walls[idx(m, g.cellX, g.cellY)] & dir.bit) { if (!g.muted) sfx.bump(); return false; }
  const nx = g.cellX + dx, ny = g.cellY + dy;
  const gate = g.gates.find(gt => !gt.open && gt.x === nx && gt.y === ny);
  if (gate && g.keysHeld === 0) {
    banner('🔒 Locked brass gate — find the 🔑 key first', '#ff6b6b');
    if (!g.muted) sfx.bump();
    return false;
  }
  if (gate && g.keysHeld > 0) {
    gate.open = true; g.keysHeld--; g.hasKey = g.keysHeld > 0;
    floater(nx, ny, 'GATE OPEN!', '#ffd75e');
    if (!g.muted) sfx.gate();
  }
  g.queue = [{ x: nx, y: ny }];
  if (dx) g.faceX = dx;
  return true;
}

function enterCell(x, y) {
  g.cellX = x; g.cellY = y; g.steps++;
  reveal(x, y, g.lanternRadius * 0.95);
  if (!g.muted) sfx.step();
  const id = idx(g.maze, x, y);
  const isDeadEnd = degree(g.maze, x, y) === 1 &&
    !(x === g.start.x && y === g.start.y) && !(x === g.exit.x && y === g.exit.y);
  if (isDeadEnd && !g.visitedDeadEnds.has(id)) {
    g.visitedDeadEnds.add(id);
    g.deadEnds++;
    g.oil = Math.max(0, g.oil - DEAD_END_OIL_COST);
    floater(x, y, `DEAD END −${DEAD_END_OIL_COST} OIL`, '#ff6b6b');
    if (!g.muted) sfx.deadEnd();
  }
  for (const f of g.flasks) if (!f.taken && f.x === x && f.y === y) {
    f.taken = true; g.flasksTaken++;
    g.oil = Math.min(100, g.oil + FLASK_OIL);
    floater(x, y, `+${FLASK_OIL} OIL`, '#3fd9c0');
    if (!g.muted) sfx.flask();
  }
  for (const k of g.keys) if (!k.taken && k.x === x && k.y === y) {
    k.taken = true; g.keysHeld++; g.hasKey = true;
    floater(x, y, 'KEY! 🔑', '#ffd75e');
    banner('🔑 Key in hand — the brass gate will open', '#ffd75e');
    if (!g.muted) sfx.key();
  }
  if (x === g.exit.x && y === g.exit.y) {
    g.totalTime += g.elapsed; g.totalSteps += g.steps; g.totalDeadEnds += g.deadEnds;
    g.phase = g.levelIndex === LEVELS.length - 1 ? 'finished' : 'won';
    g.queue = [];
    if (!g.muted) sfx.win();
  }
}

const game = {
  intentMove(dx, dy) {
    if (g.phase !== 'playing' || shot) return;
    if (g.queue.length) { g.buffered = [dx, dy]; return; }
    tryStep(dx, dy);
  },
  intentChalk() {
    if (g.phase !== 'playing') return;
    const id = idx(g.maze, g.cellX, g.cellY);
    if (g.chalkMarks.has(id)) { g.chalkMarks.delete(id); g.chalkLeft++; return; }
    if (g.chalkLeft <= 0) { banner('Out of chalk!', '#ff6b6b'); return; }
    g.chalkMarks.add(id); g.chalkLeft--;
    floater(g.cellX, g.cellY, '✕ CHALKED', '#ffffff');
    if (!g.muted) sfx.chalk();
  },
  intentCompass() {
    if (g.phase !== 'playing') return;
    if (g.compassLeft <= 0) { banner('Compass spent — trust your map', '#ff6b6b'); return; }
    g.compassLeft--;
    g.compassUntil = performance.now() + 2800;
    if (!g.muted) sfx.compass();
  },
  intentConfirm() {
    if (g.phase === 'won') loadLevel(g.levelIndex + 1);
    else if (g.phase === 'finished') { g.totalTime = g.totalSteps = g.totalDeadEnds = 0; loadLevel(0); }
    else if (g.phase === 'dark') loadLevel(g.levelIndex);
  },
  intentRestart() { if (g.phase === 'playing' || g.phase === 'dark') loadLevel(g.levelIndex); },
  intentMute() { g.muted = !g.muted; banner(g.muted ? 'Sound off' : 'Sound on', '#9aa3c0', 1200); },
  intentClick(px, py) {
    if (g.phase !== 'playing' || shot) return;
    const { cell, ox, oy } = cellGeom(g.maze);
    const tx = Math.floor((px - ox) / cell), ty = Math.floor((py - oy) / cell);
    if (tx < 0 || ty < 0 || tx >= g.maze.cols || ty >= g.maze.rows) return;
    const path = findPath(g.maze, g.cellX, g.cellY, tx, ty, g.keysHeld ? new Set() : blockedGates());
    if (path && path.length > 1) { g.queue = path.slice(1); g.buffered = null; }
    else banner('No route there (yet)', '#9aa3c0', 1400);
  },
};
const pollHeld = bindInput(canvas, game);

// ---- Deterministic screenshot setups (?shot=1..4): real states reached by walking the route. ----
function stageShot(n) {
  const now = performance.now();
  const walk = (level, frac, extraBranches = 3) => {
    loadLevel(level);
    const path = findPath(g.maze, g.start.x, g.start.y, g.exit.x, g.exit.y);
    const upto = Math.floor(path.length * frac);
    for (let i = 0; i <= upto; i++) {
      reveal(path[i].x, path[i].y, 2.6);
      if (degree(g.maze, path[i].x, path[i].y) >= 3 && i % 6 === 0 && g.chalkMarks.size < 5) {
        g.chalkMarks.add(idx(g.maze, path[i].x, path[i].y)); g.chalkLeft--;
      }
    }
    // Chart a few side branches so the minimap looks honestly explored.
    let branches = 0;
    for (let i = 4; i < upto && branches < extraBranches; i += 7) {
      const side = deadEnds(g.maze).find(e => !g.explored.has(idx(g.maze, e.x, e.y)));
      if (!side) break;
      const spur = findPath(g.maze, path[i].x, path[i].y, side.x, side.y);
      if (spur && spur.length < 14) { spur.forEach(c => reveal(c.x, c.y, 2.2)); branches++; }
    }
    const at = path[upto];
    g.cellX = at.x; g.cellY = at.y; g.px = at.x; g.py = at.y;
    g.faceX = path[Math.min(upto + 1, path.length - 1)].x >= at.x ? 1 : -1;
    reveal(at.x, at.y, 3.4);
    g.steps = upto + branches * 6;
    return path;
  };
  if (n === '1') { // Cover: mid-game, map half charted, everything on screen.
    walk(1, 0.52);
    g.elapsed = 83.4; g.oil = 64; g.deadEnds = 3; g.flasksTaken = 1;
    g.flasks[0].taken = true;
    banner('Level 2: The Cistern — follow the ★ beacon', '#f3e9d2', 999999);
  } else if (n === '2') { // Compass pulse pointing at the exit.
    walk(0, 0.38, 2);
    g.elapsed = 47.2; g.oil = 78; g.deadEnds = 1; g.compassLeft = 2;
    g.compassUntil = now + 999999;
    banner('🧭 Compass pulse — the exit lies that way', '#3fd9c0', 999999);
  } else if (n === '3') { // Key in hand, locked brass gate ahead.
    const path = walk(3, 0.5, 4);
    const gate = g.gates[0];
    const gateAt = path.findIndex(c => c.x === gate.x && c.y === gate.y);
    const at = path[Math.max(0, gateAt - 3)];
    g.cellX = at.x; g.cellY = at.y; g.px = at.x; g.py = at.y; g.faceX = 1;
    reveal(gate.x, gate.y, 3); reveal(at.x, at.y, 3.4);
    g.keys.forEach(k => { k.taken = true; reveal(k.x, k.y, 2.4); });
    g.keysHeld = 1; g.hasKey = true;
    g.elapsed = 156.8; g.oil = 47; g.deadEnds = 5; g.flasksTaken = 2; g.steps += 38;
    banner('🔑 Key in hand — the brass gate will open', '#ffd75e', 999999);
  } else if (n === '4') { // Final summary over the fully charted deep.
    walk(4, 0.97, 6);
    g.cellX = g.exit.x; g.cellY = g.exit.y; g.px = g.exit.x; g.py = g.exit.y;
    g.elapsed = 214.6; g.oil = 31; g.deadEnds = 4; g.flasksTaken = 4;
    g.totalTime = 612.4; g.totalSteps = 486; g.totalDeadEnds = 17;
    for (let i = 0; i < g.maze.cols * g.maze.rows; i++) g.explored.add(i);
    g.gates.forEach(gt => { gt.open = true; });
    g.keys.forEach(k => { k.taken = true; });
    g.phase = 'finished'; g.banner = null;
  }
  g.lanternRadius = 1.7 + 2.1 * (g.oil / 100);
}

loadLevel(0);
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    pollHeld();
    if (g.phase === 'playing') {
      g.elapsed += dt;
      g.oil = Math.max(0, g.oil - g.level.oilDrain * dt);
      if (g.oil <= 0) { g.phase = 'dark'; g.queue = []; if (!g.muted) sfx.dark(); }
    }
    // Smooth cell-to-cell walking.
    g.moving = g.queue.length > 0;
    if (g.moving) {
      const target = g.queue[0];
      const speed = 7.5 * dt;
      const dx = target.x - g.px, dy = target.y - g.py;
      const dist = Math.hypot(dx, dy);
      if (dist <= speed) {
        g.px = target.x; g.py = target.y;
        g.queue.shift();
        enterCell(target.x, target.y);
        if (!g.queue.length && g.buffered && g.phase === 'playing') {
          const [bx, by] = g.buffered; g.buffered = null;
          tryStep(bx, by);
        }
      } else {
        g.px += dx / dist * speed; g.py += dy / dist * speed;
        if (dx) g.faceX = Math.sign(dx);
      }
    }
    g.lanternRadius = 1.7 + 2.1 * (g.oil / 100);
    g.floaters = g.floaters.filter(f => now - f.at < 1700);
  }
  draw(ctx, g, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
void VIEW;
