import { interpolate } from 'remotion';
import { smooth, clamp, line, glow, flare, tracked, title, path, dust, hud, signal } from './art.mjs';
import { eclipse } from './eclipse.mjs';
export const silent = Array(48).fill(0);
export const defaults = {
  text: 'ECLIPSE',
  subtitle: '日 蚀',
  x: 0.5,
  y: 0.5,
  size: 130,
  opacity: 1,
  color: '#6bcfff',
  start: 0,
  seed: 27,
  from: 0,
  to: 100,
  prefix: '',
  suffix: '',
  points: [
    [0.1, 0.69],
    [0.28, 0.46],
    [0.42, 0.57],
    [0.57, 0.28],
    [0.8, 0.42],
    [0.92, 0.21],
  ],
};
export function paint(c, opts, frame, cache, make, bands = silent) {
  const { width, height, fps, duration, layers, background } = opts;
  const t = frame / fps,
    s = height / 1080,
    w = width / s;
  c.save();
  c.clearRect(0, 0, width, height);
  if (background !== 'transparent') {
    c.fillStyle = background;
    c.fillRect(0, 0, width, height);
  }
  c.scale(s, s);
  const energy = clamp(bands.slice(0, 12).reduce((a, b) => a + b, 0) / 9);
  for (const spec of layers) {
    const l = { ...defaults, ...spec },
      dt = t - l.start,
      span = l.duration ?? duration - l.start,
      p = dt / span;
    if (p < 0 || p >= 1) continue;
    c.save();
    c.translate(l.x * w, l.y * 1080);
    c.globalAlpha = l.opacity;
    if (l.type === 'eclipse') {
      c.translate(w * (0.5 - l.x), 1080 * (0.5 - l.y));
      eclipse(c, l, p * 16, w, energy, cache, make);
      c.globalAlpha = 1 - smooth(-0.1, 0.62, p * 16) + smooth(14.55, 15.98, p * 16);
      c.fillStyle = '#010309';
      c.fillRect(-w / 2, -540, w, 1080);
    } else {
      const alpha = 1 - smooth(0.91, 1, p);
      const sz = l.size / 130;
      c.globalAlpha *= alpha;
      switch (l.type) {
        case 'title':
          title(c, l, dt, w, fps);
          break;
        case 'path':
          path(c, l, p, w);
          break;
        case 'particles':
          dust(c, l, dt, w);
          break;
        case 'hud':
          hud(c, l, dt);
          break;
        case 'counter': {
          const num = Math.round(interpolate(smooth(0, 0.79, p), [0, 1], [l.from, l.to]));
          tracked(c, l.prefix + num + l.suffix, 0, 0, l.size, 5, l.color, w * 0.94, 600);
          line(c, -l.size * 1.6, l.size * 0.72, l.size * (p * 3.2 - 1.6), l.size * 0.72, l.color, 4);
          break;
        }
        case 'glow': {
          const cx = (p - 0.5) * w;
          glow(c, cx, 0, 16 * sz, 885, l.color, 0.53);
          flare(c, cx, 0, sz * (0.82 + 0.68 * energy), l.color);
          break;
        }
        case 'spectrum':
          signal(c, l, bands, w);
          break;
      }
    }
    c.restore();
  }
  c.restore();
}
