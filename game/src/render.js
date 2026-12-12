// render.js — every pixel: lamplit maze, fog, exit beacon, filling minimap, HUD and overlays.
import { DIRS, idx } from './maze-gen.js';

export const VIEW = { w: 1280, h: 800, mazeX: 24, mazeY: 84, mazeW: 852, mazeH: 692, sideX: 896, sideW: 360 };
const INK = '#f3e9d2', DIM = '#9aa3c0', AMBER = '#ffb347', GOLD = '#ffd75e', TEAL = '#3fd9c0', RED = '#ff6b6b';

export function cellGeom(m) {
  const cell = Math.min(VIEW.mazeW / m.cols, VIEW.mazeH / m.rows);
  return { cell, ox: VIEW.mazeX + (VIEW.mazeW - cell * m.cols) / 2, oy: VIEW.mazeY + (VIEW.mazeH - cell * m.rows) / 2 };
}
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; };
export const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s % 1) * 10)}`;

function panel(ctx, x, y, w, h, fill = '#141a2e') {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = '#2c3350'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, font, color = INK, align = 'left') {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function drawMaze(ctx, g, now) {
  const m = g.maze, { cell, ox, oy } = cellGeom(m);
  panel(ctx, VIEW.mazeX - 6, VIEW.mazeY - 6, VIEW.mazeW + 12, VIEW.mazeH + 12, '#0d1120');
  // Floors: explored cells are warm parchment-stone, unmapped cells stay cold and dim.
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const seen = g.explored.has(idx(m, x, y));
    const px = ox + x * cell, py = oy + y * cell;
    ctx.fillStyle = seen ? ((x + y) % 2 ? '#3d3654' : '#443d5e') : ((x + y) % 2 ? '#161c30' : '#1a2138');
    ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
    if (seen && hash(x, y) > 0.55) { // stone speckle
      ctx.fillStyle = 'rgba(243,233,210,0.10)';
      ctx.beginPath(); ctx.arc(px + cell * (0.25 + hash(y, x) * 0.5), py + cell * (0.3 + hash(x, x + y) * 0.4), Math.max(1.2, cell * 0.045), 0, 7); ctx.fill();
    }
  }
  // Start marker.
  ctx.strokeStyle = 'rgba(63,217,192,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ox + (g.start.x + .5) * cell, oy + (g.start.y + .5) * cell, cell * 0.3, 0, 7); ctx.stroke();
  text(ctx, 'S', ox + (g.start.x + .5) * cell, oy + (g.start.y + .62) * cell, `700 ${cell * 0.42}px Georgia,serif`, TEAL, 'center');
  // Chalk marks the player left behind.
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, cell * 0.09); ctx.lineCap = 'round';
  for (const c of g.chalkMarks) {
    const px = ox + (c % m.cols + .5) * cell, py = oy + (((c / m.cols) | 0) + .5) * cell, r = cell * 0.24;
    ctx.beginPath();
    ctx.moveTo(px - r, py - r); ctx.lineTo(px + r, py + r);
    ctx.moveTo(px + r, py - r); ctx.lineTo(px - r, py + r);
    ctx.stroke();
  }
  // Oil flasks.
  for (const f of g.flasks) {
    if (f.taken) continue;
    const px = ox + (f.x + .5) * cell, py = oy + (f.y + .5) * cell;
    const bob = Math.sin(now / 380 + f.x) * cell * 0.04;
    ctx.fillStyle = 'rgba(63,217,192,0.22)';
    ctx.beginPath(); ctx.arc(px, py + bob, cell * 0.34, 0, 7); ctx.fill();
    ctx.fillStyle = TEAL;
    ctx.beginPath(); ctx.roundRect(px - cell * .13, py - cell * .2 + bob, cell * .26, cell * .42, cell * .09); ctx.fill();
    ctx.fillStyle = '#0d3b34'; ctx.fillRect(px - cell * .07, py - cell * .3 + bob, cell * .14, cell * .12);
    text(ctx, '+OIL', px, py + cell * .48, `700 ${Math.max(9, cell * .26)}px system-ui,sans-serif`, TEAL, 'center');
  }
  // Keys.
  for (const k of g.keys) {
    if (k.taken) continue;
    const px = ox + (k.x + .5) * cell, py = oy + (k.y + .5) * cell;
    ctx.strokeStyle = GOLD; ctx.lineWidth = Math.max(2.5, cell * 0.1);
    ctx.beginPath(); ctx.arc(px - cell * .14, py, cell * .17, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + cell * .34, py);
    ctx.moveTo(px + cell * .24, py); ctx.lineTo(px + cell * .24, py + cell * .18);
    ctx.moveTo(px + cell * .34, py); ctx.lineTo(px + cell * .34, py + cell * .22); ctx.stroke();
    text(ctx, 'KEY', px, py + cell * .5, `800 ${Math.max(9, cell * .27)}px system-ui,sans-serif`, GOLD, 'center');
  }
  // Exit door (drawn before walls so its frame sits inside the cell).
  const ex = ox + (g.exit.x + .5) * cell, ey = oy + (g.exit.y + .5) * cell;
  const pulse = 0.75 + Math.sin(now / 300) * 0.25;
  ctx.fillStyle = `rgba(255,215,94,${0.20 * pulse})`;
  ctx.beginPath(); ctx.arc(ex, ey, cell * 0.85, 0, 7); ctx.fill();
  ctx.fillStyle = '#8a5a12';
  ctx.beginPath(); ctx.roundRect(ex - cell * .34, ey - cell * .44, cell * .68, cell * .88, cell * .3); ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.roundRect(ex - cell * .26, ey - cell * .37, cell * .52, cell * .74, cell * .24); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.roundRect(ex - cell * .15, ey - cell * .28, cell * .3, cell * .56, cell * .15); ctx.fill();
  const exitLabelY = ey - cell * .62 < VIEW.mazeY + 22 ? ey + cell * .82 : ey - cell * .62;
  const exitLabelX = Math.max(VIEW.mazeX + 44, Math.min(VIEW.mazeX + VIEW.mazeW - 44, ex));
  // Walls: bright where mapped, slate where not — the maze always reads, the map is what you earn.
  ctx.lineCap = 'round';
  for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
    const w = m.walls[idx(m, x, y)], px = ox + x * cell, py = oy + y * cell;
    const seen = g.explored.has(idx(m, x, y));
    ctx.strokeStyle = seen ? '#8d7fc9' : '#39466e';
    ctx.lineWidth = Math.max(3, cell * 0.16);
    ctx.beginPath();
    if (w & 1) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (w & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (x === m.cols - 1 && (w & 2)) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    if (y === m.rows - 1 && (w & 4)) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    ctx.stroke();
    if (seen) { // lit top edge
      ctx.strokeStyle = 'rgba(255,214,150,0.35)'; ctx.lineWidth = Math.max(1.2, cell * 0.05);
      ctx.beginPath();
      if (w & 1) { ctx.moveTo(px, py - cell * .05); ctx.lineTo(px + cell, py - cell * .05); }
      if (w & 8) { ctx.moveTo(px - cell * .05, py); ctx.lineTo(px - cell * .05, py + cell); }
      ctx.stroke();
    }
  }
  // Locked gates: barred brass doors sitting on their cell.
  for (const gate of g.gates) {
    if (gate.open) continue;
    const px = ox + gate.x * cell, py = oy + gate.y * cell;
    ctx.fillStyle = 'rgba(120,40,40,0.85)';
    ctx.beginPath(); ctx.roundRect(px + cell * .08, py + cell * .08, cell * .84, cell * .84, 4); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = Math.max(2, cell * 0.08);
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(px + cell * .08 + i * cell * .21, py + cell * .1);
      ctx.lineTo(px + cell * .08 + i * cell * .21, py + cell * .9); ctx.stroke();
    }
    text(ctx, '🔒', px + cell / 2, py + cell * .62, `${cell * .44}px system-ui,sans-serif`, '#fff', 'center');
  }
  // Fog + lantern light.
  const ppx = ox + (g.px + .5) * cell, ppy = oy + (g.py + .5) * cell;
  const radius = cell * g.lanternRadius * (1 + Math.sin(now / 90) * 0.015);
  const fog = ctx.createRadialGradient(ppx, ppy, radius * 0.35, ppx, ppy, radius * 2.6);
  fog.addColorStop(0, 'rgba(5,7,18,0)');
  fog.addColorStop(0.55, 'rgba(5,7,18,0.28)');
  fog.addColorStop(1, 'rgba(4,6,16,0.62)');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(VIEW.mazeX - 6, VIEW.mazeY - 6, VIEW.mazeW + 12, VIEW.mazeH + 12, 12); ctx.clip();
  ctx.fillStyle = fog; ctx.fillRect(VIEW.mazeX - 6, VIEW.mazeY - 6, VIEW.mazeW + 12, VIEW.mazeH + 12);
  const warm = ctx.createRadialGradient(ppx, ppy, 0, ppx, ppy, radius);
  warm.addColorStop(0, 'rgba(255,180,80,0.34)');
  warm.addColorStop(0.6, 'rgba(255,150,60,0.13)');
  warm.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = warm; ctx.fillRect(ppx - radius, ppy - radius, radius * 2, radius * 2);
  // Exit beacon pierces the fog — a pillar of light worth walking toward.
  const beam = ctx.createLinearGradient(0, ey - cell * 3.4, 0, ey);
  beam.addColorStop(0, 'rgba(255,215,94,0)');
  beam.addColorStop(1, `rgba(255,215,94,${0.5 * pulse})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(ex - cell * .1, ey); ctx.lineTo(ex - cell * .55, ey - cell * 3.4);
  ctx.lineTo(ex + cell * .55, ey - cell * 3.4); ctx.lineTo(ex + cell * .1, ey);
  ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
  text(ctx, '★ EXIT', exitLabelX, exitLabelY, `900 ${Math.max(12, cell * .42)}px system-ui,sans-serif`, GOLD, 'center');
  // Compass pulse arrow.
  if (g.compassUntil > now) {
    const ang = Math.atan2(ey - ppy, ex - ppx);
    const len = cell * 1.9, ax = ppx + Math.cos(ang) * len, ay = ppy + Math.sin(ang) * len;
    ctx.strokeStyle = TEAL; ctx.fillStyle = TEAL; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ppx + Math.cos(ang) * cell * .6, ppy + Math.sin(ang) * cell * .6); ctx.lineTo(ax, ay); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax + Math.cos(ang) * 18, ay + Math.sin(ang) * 18);
    ctx.lineTo(ax + Math.cos(ang + 2.5) * 15, ay + Math.sin(ang + 2.5) * 15);
    ctx.lineTo(ax + Math.cos(ang - 2.5) * 15, ay + Math.sin(ang - 2.5) * 15);
    ctx.closePath(); ctx.fill();
    const ringR = ((now % 900) / 900) * cell * 3;
    ctx.strokeStyle = `rgba(63,217,192,${0.55 * (1 - ringR / (cell * 3))})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ppx, ppy, ringR, 0, 7); ctx.stroke();
    text(ctx, 'COMPASS → EXIT', ppx, ppy - cell * 1.15, '800 17px system-ui,sans-serif', TEAL, 'center');
  }
  // The cartographer: teal cloak, pale face, amber lantern held ahead.
  const bobY = g.moving ? Math.sin(now / 70) * cell * 0.03 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(ppx, ppy + cell * .34, cell * .3, cell * .1, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#1f7a6d';
  ctx.beginPath(); ctx.arc(ppx, ppy + bobY, cell * .34, 0, 7); ctx.fill();
  ctx.fillStyle = '#2ea893';
  ctx.beginPath(); ctx.arc(ppx, ppy - cell * .06 + bobY, cell * .27, 0, 7); ctx.fill();
  ctx.fillStyle = '#f6d7b0';
  ctx.beginPath(); ctx.arc(ppx + g.faceX * cell * .1, ppy - cell * .08 + bobY, cell * .16, 0, 7); ctx.fill();
  ctx.fillStyle = '#20304a';
  ctx.beginPath(); ctx.arc(ppx + g.faceX * cell * .1, ppy - cell * .17 + bobY, cell * .17, Math.PI, 0); ctx.fill();
  const lx = ppx + g.faceX * cell * .42, ly = ppy + cell * .12 + bobY;
  ctx.fillStyle = 'rgba(255,179,71,0.35)';
  ctx.beginPath(); ctx.arc(lx, ly, cell * .3, 0, 7); ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.roundRect(lx - cell * .09, ly - cell * .13, cell * .18, cell * .26, 3); ctx.fill();
  ctx.fillStyle = '#fff2cf';
  ctx.beginPath(); ctx.arc(lx, ly, cell * .055, 0, 7); ctx.fill();
  // Floating feedback (+OIL, DEAD END −4 OIL, KEY!, …).
  for (const f of g.floaters) {
    const age = (now - f.at) / 1600;
    if (age > 1) continue;
    ctx.globalAlpha = 1 - age;
    text(ctx, f.str, ox + (f.x + .5) * cell, oy + (f.y + .5) * cell - age * 46, '900 20px system-ui,sans-serif', f.color, 'center');
    ctx.globalAlpha = 1;
  }
}

function drawMinimap(ctx, g, x, y, w) {
  const m = g.maze;
  const cell = Math.min(w / m.cols, 188 / m.rows);
  const mw = cell * m.cols, mh = cell * m.rows;
  const ox = x + (w - mw) / 2, oy = y;
  panel(ctx, x - 8, y - 30, w + 16, mh + 42, '#101527');
  const pct = Math.round(100 * g.explored.size / (m.cols * m.rows));
  text(ctx, `YOUR MAP — ${pct}% CHARTED`, x, y - 10, '800 15px system-ui,sans-serif', AMBER);
  ctx.fillStyle = '#0a0e1c'; ctx.fillRect(ox, oy, mw, mh);
  for (let cy = 0; cy < m.rows; cy++) for (let cx = 0; cx < m.cols; cx++) {
    if (!g.explored.has(idx(m, cx, cy))) continue;
    ctx.fillStyle = '#e8d9ae';
    ctx.fillRect(ox + cx * cell, oy + cy * cell, cell, cell);
  }
  ctx.strokeStyle = '#5a4a2a'; ctx.lineWidth = Math.max(1, cell * 0.16); ctx.lineCap = 'round';
  ctx.beginPath();
  for (let cy = 0; cy < m.rows; cy++) for (let cx = 0; cx < m.cols; cx++) {
    if (!g.explored.has(idx(m, cx, cy))) continue;
    const wv = m.walls[idx(m, cx, cy)], px = ox + cx * cell, py = oy + cy * cell;
    if (wv & 1) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (wv & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
    if (cx === m.cols - 1 && (wv & 2)) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    if (cy === m.rows - 1 && (wv & 4)) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
  }
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const c of g.chalkMarks) ctx.fillRect(ox + (c % m.cols) * cell + cell * .3, oy + ((c / m.cols) | 0) * cell + cell * .3, Math.max(2, cell * .4), Math.max(2, cell * .4));
  for (const gate of g.gates) if (!gate.open) {
    ctx.fillStyle = RED; ctx.fillRect(ox + gate.x * cell, oy + gate.y * cell, cell, cell);
  }
  // Exit star is always charted — the beacon can be seen from anywhere.
  const ex = ox + (g.exit.x + .5) * cell, ey = oy + (g.exit.y + .5) * cell;
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(4, cell * .62), 0, 7); ctx.fill();
  text(ctx, '★', ex, ey + Math.max(4, cell * .45), `900 ${Math.max(10, cell * 1.15)}px system-ui,sans-serif`, '#7a5200', 'center');
  const ppx = ox + (g.px + .5) * cell, ppy = oy + (g.py + .5) * cell;
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath(); ctx.arc(ppx, ppy, Math.max(4, cell * .55), 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ppx, ppy, Math.max(4, cell * .55), 0, 7); ctx.stroke();
  return mh + 42;
}

function drawSidebar(ctx, g) {
  const x = VIEW.sideX, w = VIEW.sideW;
  panel(ctx, x - 6, VIEW.mazeY - 6, w + 12, VIEW.mazeH + 12, '#121830');
  const ix = x + 14, iw = w - 28;
  text(ctx, `LEVEL ${g.levelIndex + 1} / 5`, ix, VIEW.mazeY + 30, '800 15px system-ui,sans-serif', TEAL);
  text(ctx, g.level.name, ix, VIEW.mazeY + 62, '700 27px Georgia,serif', INK);
  text(ctx, `${g.maze.cols}×${g.maze.rows} maze · reach the ★ EXIT`, ix, VIEW.mazeY + 86, '600 15px system-ui,sans-serif', DIM);
  // Timer + steps: the run is timed and counted, big enough to read shrunk.
  const statY = VIEW.mazeY + 98;
  panel(ctx, ix, statY, iw / 2 - 6, 66, '#0d1226');
  panel(ctx, ix + iw / 2 + 6, statY, iw / 2 - 6, 66, '#0d1226');
  text(ctx, '⏱ TIME', ix + 14, statY + 26, '800 14px system-ui,sans-serif', DIM);
  text(ctx, fmtTime(g.elapsed), ix + 14, statY + 57, '900 34px system-ui,sans-serif', INK);
  text(ctx, '👣 STEPS', ix + iw / 2 + 20, statY + 26, '800 14px system-ui,sans-serif', DIM);
  text(ctx, String(g.steps), ix + iw / 2 + 20, statY + 57, '900 34px system-ui,sans-serif', INK);
  // Lantern oil.
  const oilY = statY + 80;
  text(ctx, `🏮 LANTERN OIL`, ix, oilY + 16, '800 15px system-ui,sans-serif', AMBER);
  text(ctx, `${Math.ceil(g.oil)}%`, ix + iw, oilY + 16, '900 19px system-ui,sans-serif', g.oil < 25 ? RED : AMBER, 'right');
  panel(ctx, ix, oilY + 24, iw, 20, '#0d1226');
  const grad = ctx.createLinearGradient(ix, 0, ix + iw, 0);
  grad.addColorStop(0, '#ff8c42'); grad.addColorStop(1, GOLD);
  ctx.fillStyle = g.oil < 25 ? RED : grad;
  ctx.beginPath(); ctx.roundRect(ix + 3, oilY + 27, Math.max(0, (iw - 6) * g.oil / 100), 14, 7); ctx.fill();
  text(ctx, `dead ends ${g.deadEnds} (−4 oil each) · flasks ${g.flasksTaken}`, ix, oilY + 62, '600 14.5px system-ui,sans-serif', DIM);
  // Tools.
  const toolY = oilY + 72;
  const tools = [
    ['✕ CHALK', `${g.chalkLeft} left`, 'Space'],
    ['🧭 COMPASS', `${g.compassLeft} pulses`, 'C'],
    ['🔑 KEY', g.hasKey ? 'in hand!' : (g.gates.some(gt => !gt.open) ? 'find it' : '—'), ''],
  ];
  tools.forEach(([label, val, key], i) => {
    const tx = ix + i * (iw / 3 + 2);
    panel(ctx, tx, toolY, iw / 3 - 6, 56, '#0d1226');
    text(ctx, label, tx + 9, toolY + 24, '800 13.5px system-ui,sans-serif', INK);
    text(ctx, val, tx + 9, toolY + 46, '700 15px system-ui,sans-serif', label.includes('KEY') && g.hasKey ? GOLD : TEAL);
    if (key) text(ctx, key, tx + iw / 3 - 16, toolY + 46, '700 12px system-ui,sans-serif', DIM, 'right');
  });
  const mapH = drawMinimap(ctx, g, ix, toolY + 94, iw);
  const ly = toolY + 94 + mapH + 20;
  text(ctx, 'HOW TO PLAY', ix, ly, '800 14px system-ui,sans-serif', AMBER);
  const lines = [
    'Arrows / WASD walk · click a cell to pathfind',
    'Space chalk-marks a junction · C compass pulse',
    'Oil drains as you walk — dead ends cost extra;',
    'grab teal flasks, find keys, open brass gates. R/M',
  ];
  lines.forEach((l, i) => text(ctx, l, ix, ly + 23 + i * 20, '500 14.5px system-ui,sans-serif', DIM));
}

function drawOverlay(ctx, g, now) {
  if (g.banner && g.banner.until > now) {
    const w = ctx.measureText(g.banner.str).width;
    ctx.font = '800 20px system-ui,sans-serif';
    const bw = ctx.measureText(g.banner.str).width + 44;
    panel(ctx, VIEW.mazeX + (VIEW.mazeW - bw) / 2, VIEW.mazeY + 18, bw, 44, 'rgba(13,18,38,0.92)');
    text(ctx, g.banner.str, VIEW.mazeX + VIEW.mazeW / 2, VIEW.mazeY + 48, '800 20px system-ui,sans-serif', g.banner.color, 'center');
    void w;
  }
  if (g.phase !== 'won' && g.phase !== 'finished' && g.phase !== 'dark') return;
  ctx.fillStyle = 'rgba(6,8,20,0.36)';
  ctx.fillRect(VIEW.mazeX - 6, VIEW.mazeY - 6, VIEW.mazeW + 12, VIEW.mazeH + 12);
  const cx = VIEW.mazeX + VIEW.mazeW / 2, cy = VIEW.mazeY + VIEW.mazeH / 2;
  panel(ctx, cx - 300, cy - 190, 600, 380, 'rgba(18,24,48,0.97)');
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(cx - 300, cy - 190, 600, 380, 12); ctx.stroke();
  if (g.phase === 'dark') {
    text(ctx, '🏮 THE FLAME DIED', cx, cy - 110, '900 42px Georgia,serif', RED, 'center');
    text(ctx, 'Your lantern ran dry in the dark.', cx, cy - 62, '600 20px system-ui,sans-serif', INK, 'center');
    text(ctx, 'Dead ends burn oil — chalk your turns,', cx, cy - 28, '500 18px system-ui,sans-serif', DIM, 'center');
    text(ctx, 'and detour for teal flasks.', cx, cy, '500 18px system-ui,sans-serif', DIM, 'center');
    text(ctx, 'Press ENTER to relight and retry', cx, cy + 84, '800 21px system-ui,sans-serif', AMBER, 'center');
    return;
  }
  const fin = g.phase === 'finished';
  text(ctx, fin ? '★ THE DEEP IS CHARTED ★' : '★ EXIT REACHED ★', cx, cy - 118, '900 40px Georgia,serif', GOLD, 'center');
  text(ctx, fin ? 'All 5 mazes mapped by lamplight.' : `${g.level.name} — mapped and escaped.`, cx, cy - 76, '600 20px system-ui,sans-serif', INK, 'center');
  const rows = fin
    ? [['⏱ Total time', fmtTime(g.totalTime)], ['👣 Total steps', g.totalSteps], ['✕ Dead ends', g.totalDeadEnds], ['🗺 Mazes charted', '5 / 5']]
    : [['⏱ Time', fmtTime(g.elapsed)], ['👣 Steps', g.steps], ['✕ Dead ends', g.deadEnds], ['🏮 Oil left', `${Math.ceil(g.oil)}%`]];
  rows.forEach(([k, v], i) => {
    const ry = cy - 30 + i * 44;
    text(ctx, k, cx - 190, ry, '700 21px system-ui,sans-serif', DIM);
    text(ctx, String(v), cx + 190, ry, '900 25px system-ui,sans-serif', INK, 'right');
  });
  text(ctx, fin ? 'Press ENTER to chart them all again' : `Press ENTER — Level ${g.levelIndex + 2} awaits`, cx, cy + 158, '800 21px system-ui,sans-serif', AMBER, 'center');
}

export function draw(ctx, g, now) {
  ctx.fillStyle = '#0b0e1a'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, '🏮 LANTERN CARTOGRAPHER', 24, 46, '900 34px Georgia,serif', INK);
  text(ctx, 'map the maze by lamplight — wrong turns burn oil', 568, 45, 'italic 600 17px Georgia,serif', DIM);
  text(ctx, `LEVEL ${g.levelIndex + 1}/5`, VIEW.w - 24, 46, '900 24px system-ui,sans-serif', AMBER, 'right');
  drawMaze(ctx, g, now);
  drawSidebar(ctx, g);
  drawOverlay(ctx, g, now);
}
