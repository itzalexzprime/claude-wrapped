import { drawLabels, drawScene } from './scenes.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const FRAME = 1000 / 12; // pixel art looks right at a low frame rate
const FADE = 500;
const PAN = 9000;

/** Full screen canvas that shows one scene at a time. */
export function createStage(canvas) {
  const ctx = canvas.getContext('2d');
  const buffer = document.createElement('canvas');
  const g = buffer.getContext('2d');
  let view = null;
  let previousSky = null;
  let startedAt = 0;
  let lastFrame = 0;

  function resize() {
    const density = Math.min(3, devicePixelRatio || 1);
    const pixel = Math.max(1, Math.round((innerWidth < 700 ? 3 : innerWidth < 1500 ? 4 : 5) * density));
    canvas.width = Math.round(innerWidth * density);
    canvas.height = Math.round(innerHeight * density);
    buffer.width = Math.ceil(canvas.width / pixel);
    buffer.height = Math.ceil(canvas.height / pixel);
    canvas.dataset.pixel = pixel;
    paint(performance.now());
  }

  function paint(now) {
    if (!view) return;
    const age = now - startedAt;
    const still = calm.matches;
    const pan = still ? 0.5 : Math.min(1, age / PAN);
    const labels = drawScene(g, {
      ...view,
      w: buffer.width,
      h: buffer.height,
      tick: still ? 0 : Math.floor(now / FRAME),
      pan: 1 - (1 - pan) ** 2,
      fromSky: previousSky,
      fade: still ? 1 : Math.min(1, age / FADE),
    });
    const pixel = Number(canvas.dataset.pixel);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buffer, 0, 0, buffer.width * pixel, buffer.height * pixel);
    drawLabels(ctx, labels, pixel);
  }

  function loop(now) {
    if (!calm.matches && now - lastFrame >= FRAME) {
      lastFrame = now;
      paint(now);
    }
    requestAnimationFrame(loop);
  }

  addEventListener('resize', resize);
  resize();
  requestAnimationFrame(loop);

  return {
    show(next) {
      previousSky = view?.skyName ?? next.skyName;
      view = next;
      startedAt = performance.now();
      paint(startedAt);
    },
  };
}
