import { clamp, drawCloud, drawRobot, drawStars, drawTree, hash, INK, rect, SKIES } from './pixels.js';

const WALLS = [
  ['#D9614C', '#B34A39'], ['#F0C36B', '#CC9F4B'], ['#6FA8C9', '#5388A8'],
  ['#E9E3D2', '#C5BDA8'], ['#7DB38A', '#5F936C'], ['#B9787F', '#965C64'],
];
export const STREET = 16;
const GLASS = { day: '#35506F', night: '#22314F', lit: '#FFD75E' };

/** One building per active day, in date order. Taller means more messages. */
export function planCity(stats, w, h) {
  const n = stats.days.length;
  const width = clamp(Math.floor((w - 12) / n), 7, 24);
  const maxHeight = Math.floor(h * 0.42);
  const total = n * width;
  const start = total < w ? Math.floor((w - total) / 2) : 6;
  const buildings = stats.days.map((day, i) => ({
    x: start + i * width,
    w: width - 1,
    h: Math.max(8, Math.round(Math.sqrt(day.messages / stats.busiest.messages) * maxHeight)),
    seed: Number(day.date.slice(5, 7)) * 40 + Number(day.date.slice(8)),
    busiest: day === stats.busiest,
  }));
  return { buildings, length: Math.max(w, total + 12) };
}

export function drawBuilding(g, b, x, ground, sky, { flag = false, tick = 0 } = {}) {
  const [wall, shade] = WALLS[b.wall ?? Math.floor(hash(b.seed) * WALLS.length)];
  const top = ground - b.h;
  rect(g, wall, x, top, b.w, b.h);
  rect(g, shade, x + b.w - Math.max(1, Math.floor(b.w / 5)), top, Math.max(1, Math.floor(b.w / 5)), b.h);
  drawRoof(g, b, x, top, shade);
  for (let y = top + 3; y < ground - 5; y += 5) {
    for (let wx = x + 2; wx + 2 <= x + b.w - 1; wx += 4) {
      const lit = hash(b.seed * 13 + wx - x + (y - top) * 7) < sky.light;
      rect(g, lit ? GLASS.lit : sky.dark ? GLASS.night : GLASS.day, wx, y, 2, 3);
    }
  }
  if (b.w >= 8) rect(g, INK, x + Math.floor(b.w / 2) - 1, ground - 4, 3, 4);
  if (flag) {
    const pole = x + Math.floor(b.w / 2);
    rect(g, INK, pole, top - 18, 1, 18);
    rect(g, '#C93A27', pole + 1, top - 18, 10, 4);
    rect(g, '#C93A27', pole + 1, top - 14, tick % 6 < 3 ? 8 : 10, 2);
  }
}

function drawRoof(g, b, x, top, shade) {
  const kind = Math.floor(hash(b.seed + 50) * 4);
  if (b.busiest || kind === 0) return rect(g, shade, x - 1, top - 1, b.w + 2, 2);
  if (kind === 1) return rect(g, INK, x + Math.floor(b.w / 2), top - 7, 1, 7);
  if (kind === 2 && b.w >= 10) {
    rect(g, '#6B4A3A', x + 2, top - 6, 5, 4);
    rect(g, INK, x + 2, top - 2, 1, 2);
    return rect(g, INK, x + 6, top - 2, 1, 2);
  }
  return rect(g, shade, x + 2, top - 3, Math.max(2, b.w - 4), 3);
}

export function drawStreet(g, w, h, camera, dark, lines = true) {
  const ground = h - STREET;
  rect(g, dark ? '#7C8AA3' : '#C9D3D9', 0, ground, w, 4);
  rect(g, dark ? '#2A3550' : '#56657A', 0, ground + 4, w, STREET - 4);
  if (!lines) return;
  for (let x = -(Math.round(camera) % 16); x < w; x += 16) rect(g, '#F0C36B', x, ground + 9, 8, 1);
}

export function drawBackdrop(g, w, h, skyName, camera, tick, clouds = true) {
  const sky = SKIES[skyName];
  const ground = h - STREET;
  const wide = w > h;
  if (sky.dark) {
    drawStars(g, w, h, tick, wide ? { x: w * 0.64, y: 8, w: w * 0.36, h: h * 0.5 } : { x: 0, y: h * 0.36, w, h: h * 0.2 });
  } else if (clouds) {
    for (let i = 0; i < 3; i += 1) {
      const from = wide ? w * 0.42 : 0; // clear of the text on wide screens
      const span = w - from + 24;
      drawCloud(g, from - (wide ? 0 : 24) + ((i * span) / 3 + tick / 4 + 30) % span, h * (0.46 + 0.05 * i), '#F4FAFC');
    }
  }
  const far = sky.dark ? '#2C4576' : skyName === 'golden' ? '#D99A5B' : '#93BBCB';
  for (let i = 0; i < w / 14 + 4; i += 1) {
    const tall = 14 + hash(i + 7) * h * 0.13;
    rect(g, far, i * 14 - (camera * 0.2) % 14 - 14, ground - tall, 13, tall);
  }
}

export function drawCity(g, { stats, w, h, skyName, pan = 0.5, focus = false, tick = 0, walker = true, poster = false }) {
  const sky = SKIES[skyName];
  const { buildings, length } = planCity(stats, w, h);
  const ground = h - STREET;
  const tallest = buildings.find((b) => b.busiest);
  const room = length - w;
  const camera = focus ? clamp(tallest.x + tallest.w / 2 - w / 2, 0, room) : room * pan;

  drawBackdrop(g, w, h, skyName, camera, tick, !poster);
  const first = buildings[0].x;
  const last = buildings.at(-1).x + buildings.at(-1).w;
  for (let x = first - 14; x > 0; x -= 14) drawTree(g, x - camera, ground, sky.dark);
  for (let x = last + 5; x < length - 8; x += 14) drawTree(g, x - camera, ground, sky.dark);
  buildings.forEach((b) => {
    const x = Math.round(b.x - camera);
    if (x > -b.w - 12 && x < w) drawBuilding(g, b, x, ground, sky, { flag: b.busiest && focus, tick });
  });
  drawStreet(g, w, h, camera, sky.dark, !poster);
  if (walker) drawRobot(g, w * 0.12 + (tick / 2) % (w * 0.76), ground - 11, Math.floor(tick / 2));
}
