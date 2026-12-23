import { createCanvas } from '@napi-rs/canvas';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  linkSync,
  constants,
  copyFileSync,
} from 'node:fs';
import { dirname, join, isAbsolute, extname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { VERSION } from 'remotion';
import { paint } from './paint.mjs';
import { ffmpeg, ffprobe, probe, run, analyze, local } from './audio.mjs';

export const soundtrack = fileURLToPath(new URL('../assets/eclipse.m4a', import.meta.url));
export function status() {
  const encoders = String(run(ffmpeg, ['-hide_banner', '-encoders']));
  for (const codec of ['libx264', 'prores_ks', 'aac'])
    if (!encoders.match(new RegExp('\\b' + codec + '\\b'))) throw Error('Missing encoder ' + codec);
  const first = (cmd) => String(run(cmd, ['-version'])).split(/\r?\n/)[0];
  return {
    version: '1.1.0',
    platform: process.platform + '-' + process.arch,
    node: process.version,
    remotion: VERSION,
    ffmpeg: first(ffmpeg),
    ffprobe: first(ffprobe),
    canvas: createCanvas(2, 2).width === 2,
    scoreSeconds: probe(soundtrack).duration,
    layers: ['title', 'counter', 'path', 'hud', 'particles', 'glow', 'spectrum', 'eclipse'],
    formats: ['png', 'mp4', 'mov (ProRes 4444 alpha)'],
  };
}
function requireLocal(path) {
  if (!isAbsolute(path) || /^[\\/]{2}/.test(path) || path.includes('\0'))
    throw Error('Specify an absolute local path');
}
function input(path) {
  requireLocal(path);
  if (!lstatSync(path).isFile()) throw Error('Input must be a regular local file');
  return probe(path);
}
function publish(tmp, dst) {
  try {
    linkSync(tmp, dst);
  } catch (e) {
    if (!['EPERM', 'ENOTSUP', 'EACCES', 'EXDEV', 'ENOSYS'].includes(e.code)) throw e;
    copyFileSync(tmp, dst, constants.COPYFILE_EXCL);
  }
}
function validate(o, preview) {
  const { layers, duration, width, height, fps, background, sourcePath, outputPath: dst, audioPath } = o;
  requireLocal(dst);
  if (existsSync(dst)) throw Error('Output exists. Choose a new filename.');
  const ext = extname(dst).toLowerCase();
  if (!(preview ? ext === '.png' : sourcePath ? ext === '.mp4' : ['.mp4', '.mov'].includes(ext)))
    throw Error('Expected PNG preview, MP4 video/composite or MOV layer');
  if (width % 2 || height % 2 || width * height > 3840 * 2160)
    throw Error('Use even dimensions up to 8,294,400 pixels');
  if (Math.round(duration * fps) < 1 || Math.abs(Math.round(duration * fps) - duration * fps) > 0.0001)
    throw Error('duration × fps must be a whole number of frames');
  if (preview && o.at >= duration) throw Error('Preview time must be before the end');
  if (!preview && !sourcePath && background === 'transparent' && ext !== '.mov')
    throw Error('Transparent output requires .mov');
  if (sourcePath && background !== 'transparent') throw Error('Composites require transparent layers');
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i];
    if ((l.start ?? 0) >= duration || (l.start ?? 0) + (l.duration ?? 0) > duration + 0.00001)
      throw Error('Layer exceeds timeline');
    if (l.type === 'eclipse' && (i !== 0 || background === 'transparent' || (l.opacity ?? 1) !== 1))
      throw Error('Eclipse requires the first layer, opacity 1 and a solid background');
    if (l.type === 'title' && !l.text?.trim()) throw Error('Provide title text');
  }
  const source = sourcePath ? input(sourcePath) : undefined;
  if (
    sourcePath &&
    (!source.video || !Number.isFinite(source.duration) || duration > source.duration + 0.00001)
  )
    throw Error('Choose a video covering the full timeline');
  if (audioPath && !input(audioPath).audio) throw Error('Missing audio stream');
  const sound = audioPath || (source?.audio ? sourcePath : null);
  if (!sound && layers.some((l) => l.type === 'spectrum')) throw Error('Spectrum requires audio');
  return { sound, ext };
}
async function encode(o, tmp, ext, draw, sound, signal) {
  const { sourcePath: source, width, height, duration, fps } = o;
  const args = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-nostdin',
    '-n',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    width + 'x' + height,
    '-r',
    String(fps),
    '-i',
    'pipe:0',
  ];
  if (source) {
    args.push(
      ...local,
      '-i',
      source,
      '-filter_complex',
      '[1:v:0]setpts=PTS-STARTPTS,fps=' +
        fps +
        ',scale=' +
        width +
        ':' +
        height +
        ':force_original_aspect_ratio=decrease:force_divisible_by=2,pad=' +
        width +
        ':' +
        height +
        ':(ow-iw)/2:(oh-ih)/2,setsar=1[base];[base][0:v]overlay=0:0:shortest=1:format=auto,format=yuv420p[v]',
      '-map',
      '[v]',
    );
  } else {
    if (sound) args.push(...local, '-i', sound);
    args.push('-map', '0:v:0');
  }
  if (sound) args.push('-map', '1:a:0', '-c:a', 'aac', '-b:a', '224k', '-ar', '48000', '-af', 'apad');
  if (ext === '.mov')
    args.push('-c:v', 'prores_ks', '-profile:v', '4', '-pix_fmt', 'yuva444p10le', '-vendor', 'apl0');
  else
    args.push(
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '16',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
    );
  args.push('-map_metadata', '-1', '-t', String(duration), tmp);
  const child = spawn(ffmpeg, args, { stdio: ['pipe', 'ignore', 'pipe'], windowsHide: true, signal });
  let errors = '',
    failure;
  child.stderr.on('data', (d) => {
    errors = (errors + d).slice(-2048);
  });
  child.stdin.on('error', (e) => {
    failure = e;
  });
  child.on('error', (e) => {
    failure = e;
  });
  const done = new Promise((resolve) => child.once('close', resolve));
  try {
    for (let i = 0; i < Math.round(duration * fps); i++) {
      signal?.throwIfAborted();
      if (failure || child.stdin.destroyed) throw failure || Error('Encoder stopped');
      const frame = draw(i).getContext('2d').getImageData(0, 0, width, height);
      if (!child.stdin.write(Buffer.from(frame.data.buffer, frame.data.byteOffset, frame.data.byteLength))) {
        await once(child.stdin, 'drain', { signal });
      }
    }
    child.stdin.end();
    if ((await done) !== 0 || failure) throw failure || Error('Encoder stopped');
  } catch (e) {
    child.kill();
    await done;
    throw Error(errors.trim() || e.message);
  }
}

export async function render(o, signal) {
  const preview = o.at !== undefined,
    dst = o.outputPath;
  const { sound, ext } = validate(o, preview);
  const { width, height, duration, fps } = o;
  const bands = analyze(sound, duration, fps);
  const canvas = createCanvas(width, height),
    cache = new Map();
  function draw(i) {
    paint(canvas.getContext('2d'), o, i, cache, createCanvas, bands[i]);
    return canvas;
  }
  mkdirSync(dirname(dst), { recursive: true });
  const tmp = join(dirname(dst), '.videokit-' + randomUUID() + ext);
  try {
    const frame = preview ? Math.floor(o.at * fps) : null;
    let result;
    if (preview) {
      writeFileSync(tmp, draw(frame).toBuffer('image/png'), { flag: 'wx' });
      result = { frame };
    } else {
      await encode(o, tmp, ext, draw, sound, signal);
      const info = probe(tmp);
      if (
        info.video?.width !== width ||
        info.video.height !== height ||
        +info.video.nb_frames !== Math.round(duration * fps) ||
        !!sound !== !!info.audio ||
        (ext === '.mov' && !info.video.pix_fmt.startsWith('yuva'))
      )
        throw Error('Encoded video failed validation');
      result = {
        duration: info.duration,
        fps,
        frames: Number(info.video.nb_frames),
        codec: info.video.codec_name,
        pixelFormat: info.video.pix_fmt,
        audio: info.audio?.codec_name ?? null,
      };
    }
    signal?.throwIfAborted();
    publish(tmp, dst);
    return { outputPath: dst, width, height, ...result };
  } finally {
    rmSync(tmp, { force: true });
  }
}
