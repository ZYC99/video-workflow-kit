import { execFileSync } from 'node:child_process';
import { silent } from './paint.mjs';

export const ffmpeg = process.env.VIDEO_EFFECTS_FFMPEG || 'ffmpeg';
export const ffprobe = process.env.VIDEO_EFFECTS_FFPROBE || 'ffprobe';
export const local = [
  '-protocol_whitelist',
  'file,pipe',
  '-format_whitelist',
  'mov,matroska,webm,mp3,wav,flac,aac,ogg,aiff,avi',
];
export function run(cmd, args) {
  return execFileSync(cmd, args, {
    windowsHide: true,
    timeout: 60000,
    maxBuffer: 8 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}
export function probe(path) {
  const info = JSON.parse(
    run(ffprobe, [
      '-v',
      'error',
      ...local,
      '-show_entries',
      'stream=codec_type,codec_name,width,height,duration,pix_fmt,nb_frames:format=duration',
      '-of',
      'json',
      path,
    ]),
  );
  const video = info.streams.find((s) => s.codec_type === 'video' && s.codec_name !== 'mjpeg');
  return {
    video,
    audio: info.streams.find((s) => s.codec_type === 'audio'),
    duration: Number(video?.duration ?? info.format.duration),
  };
}

// Short-time Goertzel filter bank with logarithmic centres and an exponential release.
export function analyze(file, duration, fps) {
  const count = Math.round(duration * fps);
  if (!file) return Array(count).fill(silent);
  const rate = 12000,
    N = 600;
  const bytes = run(ffmpeg, [
    '-v',
    'error',
    '-nostdin',
    ...local,
    '-i',
    file,
    '-map',
    '0:a:0',
    '-t',
    String(duration),
    '-ar',
    String(rate),
    '-ac',
    '1',
    '-f',
    'f32le',
    'pipe:1',
  ]);
  const pcm = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  const coeffs = silent.map((_, i) => 2 * Math.cos((2 * Math.PI * 40 * (5400 / 40) ** (i / 47)) / rate));
  const window = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  let peak = 0,
    prev = silent;
  const values = Array.from({ length: count }, (_, f) => {
    const start = Math.round((f * rate) / fps) - N / 2;
    const row = window.map((v, i) => v * (pcm[start + i] ?? 0));
    return coeffs.map((k) => {
      let a = 0,
        b = 0;
      for (let i = 0; i < N; i++) {
        const v = row[i] + k * a - b;
        b = a;
        a = v;
      }
      const level = Math.sqrt(Math.max(0, a * a + b * b - k * a * b));
      peak = Math.max(level, peak);
      return level;
    });
  });
  const decay = Math.exp(-9 / fps);
  return values.map((row) => {
    prev = row.map((v, i) =>
      Math.max(prev[i] * decay, Math.log1p((40 * v) / Math.max(0.02, peak)) / Math.log(41)),
    );
    return prev;
  });
}
