// Low resolution drawing helpers. Everything here works in whole pixels.
export const INK = '#14213D';
export const PAPER = '#F4FAFC';

export const SKIES = {
  morning: { stops: ['#7FC8E8', '#B9E3EC', '#F7EBC6'], light: 0.05, dark: false },
  noon: { stops: ['#5DB8E8', '#96D4EF', '#D5EEF4'], light: 0, dark: false },
  golden: { stops: ['#F5B566', '#F8CD80', '#FCEBB4'], light: 0.25, dark: false },
  dusk: { stops: ['#263F70', '#3F5C8C', '#EE9F88'], light: 0.6, dark: true },
  evening: { stops: ['#1B2F5B', '#2B4C7E', '#6A86B0'], light: 0.75, dark: true },
  night: { stops: ['#0F1B3D', '#1B2F5B', '#2C4576'], light: 0.5, dark: true },
  dawn: { stops: ['#A9D3E6', '#D3E6E3', '#FBD9AE'], light: 0.15, dark: false },
};

export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
export const rect = (g, color, x, y, w, h) => {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const BANDS = 12;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function bandColors(stops) {
  const colors = stops.map(rgb);
  return Array.from({ length: BANDS + 1 }, (_, i) => {
    const at = (i / BANDS) * (colors.length - 1);
    const from = Math.min(colors.length - 2, Math.floor(at));
    return colors[from].map((c, k) => Math.round(c + (colors[from + 1][k] - c) * (at - from)));
  });
}

/** Sky as dithered bands. `next` dissolves in pixel by pixel as t goes 0 to 1. */
export function drawSky(g, w, h, name, next = name, t = 1) {
  const image = g.createImageData(w, h);
  const from = bandColors(SKIES[name].stops);
  const to = bandColors(SKIES[next].stops);
  for (let y = 0; y < h; y += 1) {
    const depth = Math.min(1, y / (h * 0.85)) * (BANDS - 1);
    for (let x = 0; x < w; x += 1) {
      const threshold = BAYER[(y % 4) * 4 + (x % 4)];
      const c = (threshold < t ? to : from)[Math.floor(depth + threshold)];
      const i = (y * w + x) * 4;
      image.data[i] = c[0];
      image.data[i + 1] = c[1];
      image.data[i + 2] = c[2];
      image.data[i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
}

/** Stars stay out of the area where the page puts its text. */
export function drawStars(g, w, h, tick, area = { x: 0, y: 0, w, h }) {
  for (let i = 0; i < w / 5; i += 1) {
    const bright = (i + Math.floor(tick / 6)) % 9 !== 0;
    rect(g, bright ? '#DCE8F7' : '#7F97BF', area.x + hash(i) * area.w, area.y + hash(i + 90) * area.h, 1, 1);
  }
}

export function drawCloud(g, x, y, color) {
  rect(g, color, x + 4, y, 10, 2);
  rect(g, color, x + 1, y + 2, 18, 2);
  rect(g, color, x, y + 4, 24, 2);
}

export function drawTree(g, x, ground, dark) {
  const [leaf, shade] = dark ? ['#2E6B5B', '#235246'] : ['#4F9D69', '#3B7F55'];
  rect(g, '#6B4A3A', x + 3, ground - 4, 2, 4);
  rect(g, leaf, x + 1, ground - 10, 6, 6);
  rect(g, leaf, x, ground - 8, 8, 3);
  rect(g, shade, x + 4, ground - 6, 4, 2);
}

/** The city's resident. 12 wide, 16 tall. */
export function drawRobot(g, x, y, step = 0) {
  rect(g, '#C93A27', x + 5, y, 2, 2);
  rect(g, INK, x + 5, y + 2, 1, 1);
  rect(g, '#3FA7A0', x + 1, y + 3, 10, 7);
  rect(g, INK, x + 2, y + 5, 8, 3);
  rect(g, '#FFD75E', x + 3, y + 6, 1, 1);
  rect(g, '#FFD75E', x + 8, y + 6, 1, 1);
  rect(g, '#2E7F7A', x + 2, y + 10, 8, 4);
  rect(g, '#3FA7A0', x, y + 10, 2, 3);
  rect(g, '#3FA7A0', x + 10, y + 10, 2, 3);
  rect(g, INK, x + 3, y + 14, 2, step % 2 ? 1 : 2);
  rect(g, INK, x + 7, y + 14, 2, step % 2 ? 2 : 1);
}
