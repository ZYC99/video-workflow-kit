import {
  T,
  PI,
  cos,
  sin,
  abs,
  sqrt,
  exp,
  mix,
  smooth,
  tween,
  clamp,
  random,
  line,
  ring,
  glow,
  flare,
  tracked,
} from './art.mjs';

// Continuous value noise, generated once for a moving atmosphere and dust lanes.
function texture(make, seed, n = 1000, sky = true) {
  const r = random(seed),
    table = Float32Array.from({ length: 65536 }, () => r());
  function sample(x, y) {
    let i = Math.floor(x),
      j = Math.floor(y),
      a = x - i,
      b = y - j;
    a = a * a * (3 - 2 * a);
    b = b * b * (3 - 2 * b);
    const k = (i & 255) + ((j & 255) << 8);
    return mix(
      mix(table[k], table[(k + 1) & 65535], a),
      mix(table[(k + 256) & 65535], table[(k + 257) & 65535], a),
      b,
    );
  }
  function fbm(x, y) {
    let z = 0,
      g = 0.52;
    for (let k = 0; k < 7; k++) {
      z += g * sample(x, y);
      const a = x * 1.68 - 1.33 * y;
      y = x * 1.33 + y * 1.68 + 38;
      x = a + 8;
      g *= 0.53;
    }
    return z;
  }
  const h = sky ? Math.round(n * 0.665) : n,
    f = make(n, h),
    c = f.getContext('2d'),
    im = c.createImageData(n, h),
    d = im.data;
  for (let j = 0, p = 0; j < h; j++)
    for (let i = 0; i < n; i++, p += 4) {
      const u = i / n,
        v = j / h,
        x = u - 0.5,
        y = v - 0.5;
      const a = fbm(4.8 * u + 13, 5.6 * v),
        b = fbm(6 * u + a * 1.9, 5 * v - a * 1.4 + 11);
      const m = fbm(u * 11 + b * 2, y * 14 + a * 3 + 3);
      const grain = (r() - 0.5) * 6;
      if (sky) {
        let band = y + 0.49 * x - 0.38 * (a - 0.52) + 0.05 * sin(x * 11),
          bloom = exp(-abs(band) * 5.1);
        const starDust = Math.pow(clamp((b + 0.55 * m - 0.47) * 1.33), 2.35) * bloom;
        const copper = smooth(-0.12, 0.18, x + 0.26 * (b - 0.5));
        const v1 = starDust * (0.75 + 0.35 * a) * 1.28;
        d[p] = 3 + v1 * (12 + copper * 121) + grain;
        d[p + 1] = 7 + v1 * (82 - copper * 14) + grain;
        d[p + 2] = 16 + v1 * (126 - copper * 90) + grain;
      } else {
        const radius = Math.hypot(x, y) * 2,
          edge = Math.pow(Math.min(radius, 1), 4);
        let q = (0.12 + a * a + b * m + 0.45 * abs(0.5 - m)) * (0.17 + edge);
        d[p] = 3 + q * 8 + grain * 0.45;
        d[p + 1] = 6 + q * 20 + grain * 0.45;
        d[p + 2] = 12 + q * 34 + grain * 0.45;
      }
      d[p + 3] = 255;
    }
  c.putImageData(im, 0, 0);
  return f;
}
function createScene(make, seed, text) {
  const rng = random(seed),
    stars = [],
    rocks = [],
    plumes = [];
  for (let i = 0; i < 2200; i++) stars.push([rng() - 0.5, rng() - 0.5, rng(), rng() * 6, rng() ** 5]);
  for (let i = 0; i < 4850; i++) {
    const a = rng() * T,
      p = rng(),
      band = rng(),
      q = rng();
    rocks.push([
      a,
      1.14 + Math.pow(p, 1.7) * 1.48 + (band < 0.32 ? 0.72 : 0),
      0.04 * (rng() - 0.5) + 0.015 * sin(5 * a),
      q ** 5,
      rng(),
    ]);
  }
  for (let i = 0; i < 360; i++) plumes.push([rng() * T, 0.03 + rng() ** 3 * 0.37, rng()]);
  const stencil = make(1580, 324),
    ctx = stencil.getContext('2d');
  tracked(ctx, text, 790, 161, 195, 46, '#ffffff', 1480, 500);
  const img = ctx.getImageData(0, 0, 1580, 324).data,
    points = [];
  for (let y = 0; y < 324; y += 4)
    for (let x = 0; x < 1580; x += 4) {
      if (img[(1580 * y + x) * 4 + 3] > 120) points.push([x - 790, y - 161, rng() * T, rng(), rng(), rng()]);
    }
  return {
    stars,
    rocks,
    plumes,
    points,
    sky: texture(make, seed + 12, 1344),
    sphere: texture(make, seed + 5, 920, false),
  };
}
function orbits(c, o, r, t, front, amp, energy) {
  if (amp <= 0) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.rotate(-0.52 + 0.28 * sin(t * 0.61) + t * 0.046);
  const tilt = 0.3 + 0.12 * cos(t * 0.79),
    base = front ? 0 : PI;
  c.scale(r / 280, r / 280);
  for (let j = 0; j < 36; j++) {
    const radius = 280 * (1.13 + j * 0.041 + (j > 13 ? 0.28 : 0) + (j > 25 ? 0.3 : 0));
    const u = t * (0.35 + 0.05 * (j % 3)) + j * 4.2;
    c.beginPath();
    c.ellipse(0, 0, radius, radius * tilt, 0, base, base + PI);
    c.globalAlpha = amp * (j % 6 ? 0.055 : 0.21);
    c.strokeStyle = j % 7 ? '#74cde8' : '#ebb781';
    c.lineWidth = 0.55 + (j % 7 === 0 ? 0.65 : 0);
    c.stroke();
    if (j % 3 === 0) {
      const a = u % T;
      if (sin(a) > 0 === front) {
        c.beginPath();
        c.ellipse(0, 0, radius, radius * tilt, 0, Math.max(base, a - 0.75), a);
        c.globalAlpha = amp * 0.56;
        c.strokeStyle = '#a5e6ff';
        c.lineWidth = 1.3;
        c.stroke();
        glow(c, radius * cos(a), radius * tilt * sin(a), 16, 12, '#60caf7', 0.96);
      }
    }
  }
  for (let j = 0; j < o.rocks.length; j++) {
    const [a, d, h, q, k] = o.rocks[j];
    const u = a + (t * 0.88 + smooth(5, 8.25, t) * 3.3) / Math.pow(d, 1.5);
    const z = sin(u);
    if (z >= 0 !== front) continue;
    const depth = 1 / (1 - z * d * 0.064),
      x = 280 * d * cos(u) * depth,
      y = 280 * d * (z * tilt + h) * depth;
    const s = (0.65 + q * 2.1) * depth;
    c.globalAlpha = amp * (0.18 + 0.72 * k) * (0.75 + 0.25 * sin(t * 4 + 16 * k)) * (0.77 + 0.22 * energy);
    c.fillStyle = k > 0.68 ? '#ffb970' : k > 0.4 ? '#c0edff' : '#58b5f0';
    c.fillRect(x, y, s, s * 0.85);
    if (q > 0.68 && j % 5 === 0) glow(c, x, y, s * 5, s * 5, c.fillStyle.slice(0, 7), 0.5);
  }
  c.restore();
}
function tint(a, b, phase) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(
          mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), smooth(0.28, 0.74, phase)),
        )
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
function disk(c, o, r, t, az, energy, phase) {
  const cool = '#35bdff',
    fire = '#ff8737',
    phaseCol = tint(cool, fire, phase);
  const x = r * cos(az),
    y = r * sin(az);
  c.save();
  c.globalCompositeOperation = 'lighter';
  glow(c, 0, 0, r * 2.6, r * 2.6, cool, 0.19);
  glow(c, x, y, 1.74 * r, 1.74 * r, phaseCol, 0.72);
  let g = c.createRadialGradient(0, 0, r * 0.96, 0, 0, r * 1.75);
  for (const [s, col] of [
    [0, '#fffce7'],
    [0.054, '#ffe7b7'],
    [0.069, '#ffba6f'],
    [0.12, '#ff7c3296'],
    [0.25, '#ff70384c'],
    [0.65, '#ff6c2d0e'],
    [1, '#ff701000'],
  ])
    g.addColorStop(s, col);
  c.globalAlpha = 0.1 + 0.88 * phase;
  c.fillStyle = g;
  c.fillRect(-r * 1.8, -r * 1.8, 3.6 * r, 3.6 * r);
  for (const [a, h, s] of o.plumes) {
    const angle = a + t * 0.055,
      shimmer = 0.84 + 0.16 * cos(5 * angle + t * 4 + s);
    const length = h * r * shimmer * (0.54 + energy * 0.28 + phase * 0.55);
    c.globalAlpha = 0.016 + phase * 0.12;
    c.lineWidth = 0.75 + (1.4 * s * r) / 355;
    c.strokeStyle = phaseCol;
    c.beginPath();
    c.moveTo(r * cos(angle), r * sin(angle));
    c.quadraticCurveTo(
      (r + length) * cos(angle + 0.022),
      (r + length) * sin(angle + 0.022),
      (r + 0.3 * length) * cos(angle + 0.061),
      (r + 0.3 * length) * sin(angle + 0.061),
    );
    c.stroke();
  }
  c.restore();
  c.save();
  c.beginPath();
  c.arc(0, 0, r, 0, T);
  c.clip();
  c.globalAlpha = 1;
  c.rotate(0.042 * t);
  c.drawImage(o.sphere, -r, -r, 2 * r, 2 * r);
  c.rotate(-0.042 * t);
  let dark = c.createRadialGradient(x * 0.84, y * 0.84, 0, 0, 0, r);
  dark.addColorStop(0, '#00020a25');
  dark.addColorStop(0.44, '#02040a9c');
  dark.addColorStop(1, '#01040bee');
  c.fillStyle = dark;
  c.fillRect(-r, -r, r * 2, r * 2);
  c.globalCompositeOperation = 'lighter';
  const edge = c.createRadialGradient(0, 0, r * 0.72, 0, 0, r);
  edge.addColorStop(0, '#09275e00');
  edge.addColorStop(0.72, '#2865a030');
  edge.addColorStop(0.94, '#79cfff7a');
  edge.addColorStop(1, '#c7edffea');
  c.globalAlpha = 0.77 - 0.52 * phase;
  c.fillStyle = edge;
  c.fillRect(-r, -r, 2 * r, 2 * r);
  c.restore();
  ring(c, 0, 0, r + 1, tint('#73cef4', '#ffe4b8', phase), 1.6);
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 1; i < 8; i++)
    ring(c, 0, 0, r + 0.8 * i, '#ffd39336', i * 1.45, az - 0.86 + i * 0.093, az + 0.86 - i * 0.093);
  ring(c, 0, 0, r + 2, '#fffbe8', 3.2, az - 0.74, az + 0.74);
  c.restore();
}
function calibration(c, t, r, opacity) {
  if (opacity < 0.01) return;
  c.save();
  c.globalAlpha = opacity;
  c.rotate(0.042 * t);
  for (let i = 0; i < 180; i++) {
    let a = (T * i) / 180;
    if (Math.cos(a * 3) < -0.48) continue;
    const b = r + (i % 15 === 0 ? 19 : i % 5 === 0 ? 11 : 5);
    line(c, r * cos(a), r * sin(a), b * cos(a), b * sin(a), i % 5 ? '#94dafe70' : '#ddf5ff', 1.35);
  }
  ring(c, 0, 0, r - 6, '#92defc75', 1, 0.03, 1.53);
  ring(c, 0, 0, r - 6, '#92defc75', 1, PI + 0.03, PI + 1.53);
  c.restore();
}
function gather(c, o, t, w, str, sub, energy) {
  const k = Math.min(w / 1850, 1);
  c.save();
  c.scale(k, k);
  c.globalCompositeOperation = 'lighter';
  const vanish = 1 - smooth(11, 12.9, t);
  const onset = smooth(7.81, 8.48, t);
  const size = 1 + 0.035 * Math.max(0, t - 11);
  for (let i = 0; i < o.points.length && vanish > 0.002; i++) {
    const [x, y, a, v, u, j] = o.points[i];
    const f = smooth(8.24 + 0.83 * v, 10.25 + 1.4 * j, t),
      r = 225 + onset * (150 + u * 745);
    const theta = a + v * t * 1.05 + (1 - f) * 1.25;
    const dx = x * size,
      dy = y * size - 12;
    const px = mix(cos(theta) * r, dx, f),
      py = mix(sin(theta) * r * 0.81, dy, f);
    const s = (1.2 + 2.3 * v) * (1 + 0.6 * (1 - f));
    c.globalAlpha = onset * vanish * (0.28 + 0.69 * u);
    c.fillStyle = j > 0.48 ? '#f9bf87' : '#85e1ff';
    c.fillRect(px, py, s, s);
    if (i % 18 === 0) glow(c, px, py, s * 6, s * 6, j > 0.48 ? '#ff8739' : '#4bbfff', 0.69);
  }
  c.globalAlpha = smooth(10.25, 11.62, t);
  c.scale(size, size);
  tracked(c, str, 0, -12, 195, 46, '#f5fbff', 1480, 500);
  c.globalAlpha = smooth(11.05, 12.16, t);
  tracked(c, sub, 0, 159, 35, 22, '#a7e0fb', 1230, 400);
  const x = tween(t, [10.1, 12.48], [-795, 810]);
  flare(c, x, -24, 0.78, '#66dfff', sin(PI * smooth(10.1, 12.48, t)) * 0.83);
  const len = 240 * smooth(11.35, 12.63, t);
  line(c, -168 - len, 160, -168, 160, '#88c6ed99');
  line(c, 168, 160, len + 168, 160, '#88c6ed99');
  c.restore();
}
export function eclipse(c, l, t, w, energy, cache, make) {
  const key = 'space-' + l.seed + l.text;
  if (!cache.has(key)) cache.set(key, createScene(make, l.seed, l.text));
  const o = cache.get(key);
  const m = Math.min(1, w / 1440);
  const ease = smooth(0, 4.9, t),
    end = smooth(8.1, 10.7, t);
  const r = m * tween(t, [0, 1.3, 4.8, 6.85, 7.91, 8.6, 10.4, 16], [1150, 967, 218, 265, 174, 313, 398, 362]);
  const x = m * tween(t, [0, 1.3, 4.9, 7, 9.2], [-480, -232, 118, -28, 0]),
    y = tween(t, [0, 1.3, 4.9, 8.3, 10, 16], [983, 812, 4, -10, -22, 0]);
  const flash = exp(-((t - 8.24) ** 2) * 26);
  const buildup = smooth(4, 7.75, t),
    az = tween(t, [0, 1.7, 4.7, 6.8, 8.1, 9.7, 16], [-1.18, -0.97, -0.53, -1.42, -3.14, -4.4, -5.8]);
  c.save();
  c.globalAlpha = smooth(-0.12, 0.65, t) * (1 - smooth(14.55, 15.96, t));
  c.fillStyle = '#030711';
  c.fillRect(-w / 2, -540, w, 1080);
  c.save();
  const startAlpha = c.globalAlpha;
  let sw = Math.max(1920, w) * (1.24 - 0.12 * ease + 0.09 * end);
  c.rotate(0.07 * sin(0.39 * t));
  c.translate(-67 + 8 * t, 0);
  c.drawImage(o.sky, -sw / 2, -sw * 0.3325, sw, sw * 0.665);
  c.restore();
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < o.stars.length; i++) {
    const [a, b, z, p, q] = o.stars[i],
      zoom = 1.14 + (0.12 - 0.08 * ease + 0.17 * end) * z;
    let u = w * a * zoom + (t - 6) * z * 6.6,
      v = 1180 * b * zoom - (t - 6) * z * 3;
    let s = 0.6 + q * 1.88;
    c.globalAlpha = startAlpha * (0.2 + 0.42 * z + 0.31 * Math.sin(p + 0.78 * t) ** 2);
    c.fillStyle = p > 4 ? '#ffdabc' : '#aee3ff';
    c.fillRect(u, v, s, s);
    if (q > 0.85 && i % 3 === 0) glow(c, u, v, 12, 12, '#89cfff', 0.5);
  }
  c.restore();
  c.save();
  c.translate(x, y);
  const intensity = 1 - 0.72 * end,
    orbitOpacity = smooth(1.13, 3.86, t) * (1 - smooth(8.36, 10.34, t));
  c.globalAlpha = startAlpha * intensity;
  calibration(c, t, r * 1.39, 0.71 * smooth(3.15, 5.11, t) * (1 - smooth(7.1, 8.3, t)));
  orbits(c, o, r, t, false, orbitOpacity, energy);
  disk(c, o, r, t, az, energy, buildup);
  orbits(c, o, r, t, true, orbitOpacity, energy);
  let f = 1.28 - 0.44 * ease + energy * 0.47 + flash * 2.4;
  flare(c, r * cos(az), r * sin(az), f, tint('#66ceff', '#ff7828', buildup), 1 - end * 0.86);
  c.restore();
  if (t > 7.75) {
    let d = smooth(7.92, 9.78, t);
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = startAlpha * (1 - d) * smooth(7.92, 8.3, t);
    ring(c, 0, 0, 194 + 1110 * d, '#ffc07e', 3);
    ring(c, 0, 0, 197 + 1140 * d, '#ffc07e75', 10);
    glow(c, 0, 0, w * 1.3, 1250, '#ffdcb2', flash);
    c.restore();
    c.save();
    c.globalAlpha = startAlpha * end * 0.61;
    c.fillStyle = '#030712';
    c.fillRect(-w / 2, -540, w, 1080);
    c.restore();
    gather(c, o, t, w, l.text, l.subtitle, energy);
  }
  c.restore();
}
