import { drawBackdrop, drawBuilding, drawCity, drawStreet, STREET } from './city.js';
import { clamp, drawRobot, drawSky, drawStars, drawTree, hash, INK, PAPER, rect, SKIES } from './pixels.js';

const label = (text, x, y, size, color, maxWidth) => ({ text, x, y, size, color, maxWidth });

function city({ focus }) {
  return (g, view) => {
    drawCity(g, { ...view, focus });
    return [];
  };
}

/** A tower with 24 columns. Lit windows show how often you start at that hour. */
function hours(g, { stats, w, h, skyName, tick }) {
  drawBackdrop(g, w, h, skyName, 0, tick);
  const ground = h - STREET;
  const column = clamp(Math.floor((w - 12) / 24), 4, 9);
  const floors = clamp(Math.floor((h * 0.4) / 6), 6, 14);
  const width = column * 24 + 3;
  const x = Math.floor((w - width) / 2);
  const top = ground - floors * 6 - 4;
  rect(g, '#31456B', x, top, width, ground - top);
  rect(g, '#465E8C', x - 2, top - 3, width + 4, 3);
  const max = Math.max(...stats.hours);
  stats.hours.forEach((n, hour) => {
    const lit = n ? Math.max(1, Math.round((n / max) * floors)) : 0;
    for (let f = 0; f < floors; f += 1) {
      const on = f < lit;
      const color = !on ? '#22314F' : hour === stats.peakHour ? '#FF8A5C' : '#FFD75E';
      rect(g, color, x + 2 + hour * column, ground - 6 - f * 6, column - 1, 4);
    }
  });
  drawStreet(g, w, h, 0, true);
  return [0, 6, 12, 18].map((hour) =>
    label(['12 AM', '6 AM', '12 PM', '6 PM'][hour / 6], x + 2 + hour * column + column / 2, top - 9, 8, PAPER));
}

/** Up to three towers, as tall as each model's share. */
function models(g, { stats, w, h, skyName, tick }) {
  drawBackdrop(g, w, h, skyName, 0, tick);
  const ground = h - STREET;
  const shown = stats.models.slice(0, 3);
  const slot = Math.min(76, Math.floor((w - 8) / shown.length));
  const left = Math.floor((w - slot * shown.length) / 2);
  const labels = shown.flatMap((m, i) => {
    const tall = Math.max(8, Math.round(m.share * h * 0.32));
    const x = left + i * slot + 3;
    const width = slot - 6;
    drawBuilding(g, { w: width, h: tall, seed: i + 3, wall: [0, 2, 4][i], busiest: true }, x, ground, SKIES[skyName]);
    rect(g, INK, x + 4, ground - tall - 5, 1, 4);
    rect(g, INK, x + width - 5, ground - tall - 5, 1, 4);
    rect(g, INK, x - 1, ground - tall - 27, width + 2, 23);
    rect(g, i ? '#D5E4EC' : '#FFD75E', x, ground - tall - 26, width, 21);
    const pct = m.share < 0.01 ? 'under 1%' : `${Math.round(m.share * 100)}%`;
    return [label(m.name, x + width / 2, ground - tall - 20, 8, INK, width - 2),
      label(pct, x + width / 2, ground - tall - 11, 8, INK, width - 2)];
  });
  drawStreet(g, w, h, 0, true);
  return labels;
}

function chats(g, view) {
  drawCity(g, { ...view, walker: false });
  const { w, h, tick } = view;
  for (let i = 0; i < Math.max(4, w / 40); i += 1) {
    const x = 8 + ((i * 41) % Math.max(1, w - 34));
    const y = h * 0.44 + hash(i + 3) * h * 0.12 + (Math.floor(tick / 5 + i) % 2);
    rect(g, i % 2 ? '#FFD75E' : PAPER, x, y, 20, 10);
    rect(g, i % 2 ? '#FFD75E' : PAPER, x + 4, y + 10, 3, 3);
    for (let d = 0; d < 3; d += 1) rect(g, INK, x + 5 + d * 4, y + 4, 2, 2);
  }
  return [];
}

/** Inside one lit window: the robot's desk late at night. */
function office(g, { w, h, tick }) {
  rect(g, '#2B3F6B', 0, 0, w, h);
  const floor = h - 26;
  rect(g, '#7A4E3D', 0, floor, w, 26);
  for (let y = floor + 6; y < h; y += 7) rect(g, '#64402F', 0, y, w, 1);
  rect(g, '#1B2F5B', 0, floor - 3, w, 3);
  const x = Math.floor(w / 2 - 56);

  rect(g, PAPER, x + 4, floor - 84, 48, 42);
  g.save();
  g.beginPath();
  g.rect(x + 6, floor - 82, 44, 38);
  g.clip();
  rect(g, '#0F1B3D', x + 6, floor - 82, 44, 38);
  g.translate(x + 6, floor - 82);
  drawStars(g, 44, 38, tick);
  for (let i = 0; i < 6; i += 1) {
    const tall = 8 + hash(i + 2) * 16;
    rect(g, '#31456B', i * 8, 38 - tall, 7, tall);
    rect(g, '#FFD75E', i * 8 + 2, 41 - tall, 2, 2);
  }
  g.restore();
  rect(g, PAPER, x + 27, floor - 82, 2, 38);

  rect(g, '#B9787F', x + 70, floor - 74, 30, 3);
  ['#D9614C', '#F0C36B', '#6FA8C9', '#7DB38A', '#E9E3D2'].forEach((c, i) => rect(g, c, x + 72 + i * 5, floor - 86 + (i % 3), 4, 12 - (i % 3)));

  drawRobot(g, x + 34, floor - 39 + (tick % 10 < 5 ? 0 : 1));
  rect(g, INK, x + 58, floor - 43, 26, 18);
  rect(g, '#8FE0D8', x + 60, floor - 41, 22, 14);
  for (let i = 0; i < 4; i += 1) rect(g, INK, x + 62, floor - 39 + i * 3, 5 + ((Math.floor(tick / 4) + i * 5) % 12), 1);
  rect(g, INK, x + 69, floor - 25, 4, 2);
  rect(g, '#D79B62', x + 14, floor - 23, 92, 4);
  rect(g, '#A9713F', x + 18, floor - 19, 4, 19);
  rect(g, '#A9713F', x + 98, floor - 19, 4, 19);
  rect(g, '#C93A27', x + 20, floor - 28, 5, 5);
  rect(g, '#C93A27', x + 25, floor - 27, 2, 2);
  for (let i = 0; i < 7; i += 1) rect(g, i % 2 ? '#D5E4EC' : PAPER, x + 88 + (i % 3), floor - 25 - i * 2, 13, 2);
  return [];
}

/** A road sign on the way to your closest country. */
function road(g, { w, h, skyName, tick, country }) {
  drawBackdrop(g, w, h, skyName, 0, tick, w > h);
  const ground = h - STREET;
  for (let x = 0; x < w; x += 2) {
    const hill = 14 + Math.sin(x / 26) * 6 + Math.sin(x / 11) * 2;
    rect(g, '#7DB38A', x, ground - hill, 2, hill);
  }
  drawStreet(g, w, h, tick, false);
  const width = Math.min(w - 12, 150);
  const x = Math.floor((w - width) / 2);
  const y = ground - 66;
  rect(g, '#5B6B80', x + 14, y + 36, 4, 32);
  rect(g, '#5B6B80', x + width - 18, y + 36, 4, 32);
  rect(g, PAPER, x, y, width, 38);
  rect(g, '#1F6E54', x + 2, y + 2, width - 4, 34);
  drawTree(g, x - 12, ground, false);
  drawTree(g, x + width + 4, ground, false);
  drawRobot(g, w / 2 - 6, ground - 14);
  return [label(country, w / 2, y + 19, 18, PAPER, width - 14)];
}

export const SCENES = { city: city({ focus: false }), busiest: city({ focus: true }), hours, models, chats, office, road };

/** Draws one scene into a small buffer and returns the text to put on top. */
export function drawScene(g, view) {
  drawSky(g, view.w, view.h, view.fromSky ?? view.skyName, view.skyName, view.fade ?? 1);
  return SCENES[view.scene](g, view);
}

export function drawLabels(ctx, labels, scale) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  labels.forEach((l) => {
    let size = l.size * scale;
    ctx.font = `${size}px Jersey, Pixelify, sans-serif`;
    const width = ctx.measureText(l.text).width;
    if (l.maxWidth && width > l.maxWidth * scale) size *= (l.maxWidth * scale) / width;
    ctx.font = `${size}px Jersey, Pixelify, sans-serif`;
    ctx.fillStyle = l.color;
    ctx.fillText(l.text, l.x * scale, l.y * scale);
  });
}
