// Frame functions shared by the Remotion composition and the native Canvas renderer.
import { spring, interpolate } from 'remotion';
export const { PI, sin, cos, pow, sqrt, abs, exp } = Math;
export const T = 2 * PI,
  clamp = (x) => Math.max(0, Math.min(1, x)),
  mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const f = clamp((x - a) / (b - a));
  return f * f * (3 - 2 * f);
};
export const tween = (x, knots, values) =>
  interpolate(x, knots, values, {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: (f) => f * f * (3 - 2 * f),
  });
export function random(seed = 229) {
  let x = seed | 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) | 0;
    return (x >>> 0) / 4294967296;
  };
}
export function line(c, x, y, u, v, col, w = 1) {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.stroke();
}
export function ring(c, x, y, r, col, w = 1, a = 0, b = T) {
  if (r <= 0) return;
  c.strokeStyle = col;
  c.lineWidth = w;
  c.beginPath();
  c.arc(x, y, r, a, b);
  c.stroke();
}
export function glow(c, x, y, rx, ry, col, amp = 1) {
  if (amp <= 0 || rx < 0.01 || ry < 0.01) return;
  c.save();
  c.globalAlpha *= clamp(amp);
  c.translate(x, y);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [k, v] of [
    [0, 'ff'],
    [0.085, 'bc'],
    [0.26, '57'],
    [0.55, '18'],
    [1, '00'],
  ])
    g.addColorStop(k, col + v);
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
export function flare(c, x, y, s, col, amp = 1) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha *= clamp(amp);
  glow(c, x, y, 490 * s, 450 * s, col, 0.42);
  glow(c, x, y, 156 * s, 150 * s, col, 0.8);
  glow(c, x, y, 1100 * s, 4 * s, col, 0.74);
  glow(c, x, y, 595 * s, 20 * s, col, 0.38);
  glow(c, x, y, 67 * s, 60 * s, '#fff4cc', 1);
  glow(c, x, y, 220 * s, 3 * s, '#fffbe1', 1);
  glow(c, x, y, 17 * s, 41 * s, '#ffffff', 0.92);
  c.restore();
}
export function tracked(c, s, x, y, px, gap, col, max = 1750, weight = 500) {
  const chars = Array.from(s);
  c.save();
  c.font =
    weight +
    ' ' +
    px +
    'px "Arial", "Helvetica Neue", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = col;
  const width = chars.map((ch) => c.measureText(ch).width);
  const w = width.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  c.translate(x, y);
  c.scale(Math.min(1, max / Math.max(1, w)), 1);
  let at = -w / 2;
  chars.forEach((ch, i) => {
    c.fillText(ch, at + width[i] / 2, 0);
    at += width[i] + gap;
  });
  c.restore();
}
export function title(c, l, t, w, fps) {
  const entry = spring({
    fps,
    frame: Math.max(0, t * fps),
    config: { damping: 18, mass: 1, stiffness: 112 },
  });
  const gap = 12 + l.size * (0.04 + 0.26 * (1 - entry));
  c.save();
  c.globalAlpha *= smooth(0, 0.22, t);
  c.translate(0, (1 - entry) * l.size * 0.62);
  c.beginPath();
  c.rect(-w / 2, -l.size * 0.8, w, l.size * 1.65 * clamp(entry));
  c.clip();
  tracked(c, l.text, 0, 0, l.size, gap, l.color, w * 0.94, 600);
  c.restore();
}
export function path(c, l, t, w) {
  const pts = l.points.map(([x, y]) => [(x - 0.5) * w, (y - 0.5) * 1080]);
  let d = [0];
  for (let i = 1; i < pts.length; i++)
    d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  let to = smooth(0, 0.82, t) * d.at(-1),
    x,
    y;
  c.beginPath();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) {
    let k = clamp((to - d[i - 1]) / Math.max(0.001, d[i] - d[i - 1]));
    x = mix(pts[i - 1][0], pts[i][0], k);
    y = mix(pts[i - 1][1], pts[i][1], k);
    c.lineTo(x, y);
    if (k < 1) break;
  }
  for (let [lw, a] of [
    [19, '15'],
    [10, '3a'],
    [4, 'ff'],
  ]) {
    c.lineWidth = lw;
    c.strokeStyle = l.color + a;
    c.stroke();
  }
  glow(c, x, y, 53, 53, l.color);
  ring(c, x, y, 8, '#ffffff', 2);
}
export function hud(c, l, t) {
  const col = l.color,
    rad = l.size * 1.7;
  c.save();
  c.scale(rad / 240, rad / 240);
  for (let i = 0; i < 120; i++) {
    const a = (i * T) / 120,
      r = i % 10 === 0 ? 257 : i % 5 === 0 ? 250 : 245;
    line(
      c,
      236 * cos(a),
      236 * sin(a),
      r * cos(a),
      r * sin(a),
      col + (i % 5 ? '70' : 'df'),
      i % 10 ? 1.5 : 3,
    );
  }
  for (const [i, r] of [102, 191, 212, 229, 269].entries()) {
    const a = t * (i % 2 ? 1 : -1) * 0.66 + i * 2;
    ring(c, 0, 0, r, col + '38', 1);
    ring(c, 0, 0, r, col, i % 2 ? 4 : 1.5, a, a + T * 0.24);
  }
  for (let i = 0; i < 4; i++) {
    c.rotate(PI / 2);
    line(c, 27, 0, 76, 0, col, 2);
  }
  c.rotate(1.4 * t);
  for (let i = 0; i < 50; i++) {
    const a = -i * 0.014;
    line(c, 0, 0, 229 * cos(a), 229 * sin(a), col + (i ? '0a' : 'ee'), i ? 3 : 2);
  }
  glow(c, 226, 0, 30, 30, col, 0.9);
  c.restore();
}
export function dust(c, l, t, w) {
  let rand = random(l.seed),
    alpha = c.globalAlpha;
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 620; i++) {
    const a = rand() * T + t * 0.12,
      r = rand(),
      speed = 0.07 + 0.23 * rand(),
      p = (r + t * speed) % 1;
    const x = Math.cos(a) * w * 0.62 * p,
      y = Math.sin(a) * 700 * p,
      s = rand() * 3 + 0.8;
    c.fillStyle = l.color;
    c.globalAlpha = alpha * Math.sin(Math.PI * p) * 0.9;
    c.fillRect(x, y, s, s);
    if (i % 9 === 0) glow(c, x, y, 6 * s, 6 * s, l.color, 0.48);
  }
  c.restore();
}
export function signal(c, l, bands, w) {
  const bw = Math.min(w * 0.76, 1200) / bands.length;
  c.save();
  c.fillStyle = l.color;
  bands.forEach((e, i) => {
    let h = 3 + Math.pow(e, 0.83) * l.size * 2.6;
    c.fillRect((i - bands.length / 2) * bw, -h * 0.5, bw * 0.62, h);
  });
  c.restore();
}
