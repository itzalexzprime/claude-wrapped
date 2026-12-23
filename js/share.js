import { drawScene } from './scenes.js';
import { INK } from './pixels.js';
import { formatDay, formatHour, number } from './stats.js';

const W = 1080;
const H = 1350;
const PIXEL = 5;

/** Draws the picture people post: their skyline with the main numbers. */
export async function makeCard({ stats, answers, title, country }) {
  await Promise.all(['40px Jersey', '40px Pixelify'].map((f) => document.fonts.load(f, `${answers.city}0`))).catch(() => {}); // falls back to a system font
  const buffer = document.createElement('canvas');
  buffer.width = W / PIXEL;
  buffer.height = H / PIXEL;
  drawScene(buffer.getContext('2d'), {
    scene: 'busiest', stats, w: buffer.width, h: buffer.height, skyName: 'golden', tick: 0, poster: true,
  });

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(buffer, 0, 0, W, H);

  const write = (text, x, y, size, max = W - 128, family = 'Jersey, Pixelify') => {
    ctx.fillStyle = INK;
    ctx.textBaseline = 'alphabetic';
    ctx.font = `${size}px ${family}, sans-serif`;
    const width = ctx.measureText(text).width;
    if (width > max) ctx.font = `${Math.floor((size * max) / width)}px ${family}, sans-serif`;
    ctx.fillText(text, x, y);
  };
  write(`${answers.city}, ${stats.year}`, 64, 140, 116);
  write(title, 64, 208, 56);

  const facts = [
    [number(stats.total), 'messages with Claude'],
    [formatDay(stats.busiest.date), 'tallest building'],
    stats.peakHour === null ? [`${stats.streak}`, 'days in a row'] : [formatHour(stats.peakHour), 'favourite hour'],
    [country, 'closest country'],
  ];
  facts.forEach(([value, name], i) => {
    const x = 64 + (i % 2) * 490;
    const y = 330 + Math.floor(i / 2) * 150;
    write(value, x, y, 84, 450);
    write(name, x, y + 40, 32, 450, 'Pixelify');
  });
  ctx.fillStyle = '#F4FAFC';
  ctx.font = '30px Pixelify, sans-serif';
  ctx.fillText(`${answers.plan} plan`, 64, H - 20);
  ctx.textAlign = 'right';
  ctx.fillText('itzalexzprime.github.io/claude-wrapped', W - 64, H - 20);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The picture could not be made. Try again.'))), 'image/png');
  });
}
