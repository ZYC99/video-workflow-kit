import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { connect, call } from '../src/client.mjs';
import { ffmpeg, analyze, probe, run } from '../src/audio.mjs';
import { soundtrack } from '../src/render.mjs';

test('MCP handshake, demo, transparent overlay, spectrum, preview and composite', async (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'VideoKit 测试 '));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const mcp = await connect();
  t.after(() => mcp.close());
  const tools = (await mcp.listTools()).tools.map((v) => v.name);
  assert.equal(tools.length, 5);
  assert.equal((await call(mcp, 'video_effects_status')).scoreSeconds, 16);
  const base = { width: 384, height: 216, fps: 10 };
  const sourcePath = join(tmp, '测试 eclipse.mp4');
  const demo = await call(mcp, 'render_demo', { ...base, outputPath: sourcePath });
  assert.equal(demo.frames, 160);
  assert.equal(demo.audio, 'aac');
  assert.equal(demo.duration, 16);
  const audio = analyze(soundtrack, 16, 30);
  assert.ok(Math.max(...audio[248]) > 0.25);
  assert.notDeepEqual(audio[248], audio[100]);
  const layers = [
    { type: 'title', text: '视频测试' },
    { type: 'path' },
    { type: 'hud', x: 0.25, size: 80 },
    { type: 'counter', y: 0.7, suffix: '%', start: 0.2 },
    { type: 'glow', y: 0.1 },
    { type: 'particles' },
  ];
  const opts = { ...base, duration: 1, layers, background: 'transparent' };
  const png = join(tmp, 'pre.png');
  await call(mcp, 'render_preview', { ...opts, outputPath: png, at: 0.7 });
  assert.equal(readFileSync(png).subarray(1, 4).toString(), 'PNG');
  const mov = join(tmp, 'alpha.mov');
  const alpha = await call(mcp, 'render_effect', { ...opts, outputPath: mov });
  assert.equal(alpha.frames, 10);
  assert.equal(alpha.codec, 'prores');
  const mask = run(ffmpeg, [
    '-v',
    'error',
    '-ss',
    '0.6',
    '-i',
    mov,
    '-vf',
    'alphaextract,format=gray',
    '-frames:v',
    '1',
    '-f',
    'rawvideo',
    'pipe:1',
  ]);
  assert.equal(mask.length, base.width * base.height);
  assert.ok(mask.some((v) => v === 0) && mask.some((v) => v > 245) && mask.some((v) => v > 30 && v < 180));
  const outputPath = join(tmp, 'out.mp4');
  const result = await call(mcp, 'composite_video', {
    ...base,
    sourcePath,
    outputPath,
    duration: 1,
    layers: [
      { type: 'spectrum', y: 0.8 },
      { type: 'title', text: 'HELLO' },
    ],
  });
  assert.equal(result.frames, 10);
  assert.equal(probe(outputPath).audio.codec_name, 'aac');
  const decode = (path) =>
    run(ffmpeg, [
      '-v',
      'error',
      '-ss',
      '0.6',
      '-i',
      path,
      '-frames:v',
      '1',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      'pipe:1',
    ]);
  const src = decode(sourcePath),
    overlay = decode(outputPath);
  assert.ok(src.filter((x, i) => Math.abs(overlay[i] - x) > 50).length > 100);
  const original = readFileSync(png);
  await assert.rejects(call(mcp, 'render_preview', { ...opts, outputPath: png }), /exists/);
  assert.deepEqual(readFileSync(png), original);
  await assert.rejects(
    call(mcp, 'render_effect', { ...opts, outputPath: join(tmp, 'bad.mp4') }),
    /transparent/i,
  );
  await assert.rejects(call(mcp, 'render_effect', { ...opts, outputPath: 'relative.mov' }), /absolute/);
  await assert.rejects(
    call(mcp, 'render_effect', {
      ...opts,
      outputPath: join(tmp, 'bad.mov'),
      audioPath: 'https://invalid.test/a.mp3',
    }),
    /absolute/,
  );
  assert.equal(readdirSync(tmp).length, 4);
});
