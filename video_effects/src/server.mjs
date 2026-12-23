import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { render, status, soundtrack } from './render.mjs';
const server = new McpServer({ name: 'video_effects', version: '1.1.0' });
const unit = z.number().min(0).max(1),
  path = z.string().min(1).max(2048).describe('Absolute local path');
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const duration = z.number().positive().max(60);
const layer = z.strictObject({
  type: z.enum(['title', 'counter', 'hud', 'path', 'glow', 'particles', 'spectrum', 'eclipse']),
  text: z.string().max(96).optional(),
  subtitle: z.string().max(26).optional(),
  start: z.number().min(0).max(60).optional(),
  duration: duration.optional(),
  x: unit.optional(),
  y: unit.optional(),
  opacity: unit.optional(),
  color: hex.optional(),
  size: z.number().min(4).max(600).describe('Pixels at 1080px height').optional(),
  seed: z.number().int().min(0).max(2147483647).optional(),
  from: z.number().min(-1e12).max(1e12).optional(),
  to: z.number().min(-1e12).max(1e12).optional(),
  prefix: z.string().max(32).optional(),
  suffix: z.string().max(32).optional(),
  points: z.array(z.array(unit).length(2)).min(2).max(1024).describe('Normalized [x,y] points').optional(),
});
const dims = {
  width: z.number().int().min(64).max(3840).default(1920),
  height: z.number().int().min(64).max(3840).default(1080),
  fps: z.number().int().min(1).max(60).default(30),
  outputPath: path.describe('New absolute output path, never overwritten'),
};
const scene = { ...dims, duration: duration.default(5), layers: z.array(layer).min(1).max(24) };
const inputs = {
  ...scene,
  background: z.union([hex, z.literal('transparent')]).default('#030711'),
  audioPath: path.optional(),
};
let busy = false;
function tool(name, description, inputSchema, fn) {
  server.registerTool(
    name,
    {
      description,
      inputSchema,
      annotations: {
        readOnlyHint: name === 'video_effects_status',
        destructiveHint: false,
        openWorldHint: false,
      },
    },
    async (args, { signal }) => {
      if (busy) return { isError: true, content: [{ type: 'text', text: 'A render is already running.' }] };
      busy = true;
      try {
        const result = await fn(args, signal);
        return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result };
      } catch (e) {
        return { isError: true, content: [{ type: 'text', text: e.message }] };
      } finally {
        busy = false;
      }
    },
  );
}
tool(
  'video_effects_status',
  'Check Remotion, Canvas, FFmpeg encoders, demo soundtrack and supported layers.',
  {},
  status,
);
tool(
  'render_demo',
  'Render the 16-second Eclipse sequence with its built-in soundtrack. Use .mp4.',
  {
    ...dims,
    text: z.string().min(1).max(28).default('ECLIPSE'),
    subtitle: z.string().max(26).default('日 蚀'),
  },
  (o, s) =>
    render(
      {
        ...o,
        duration: 16,
        background: '#030711',
        layers: [{ type: 'eclipse', text: o.text, subtitle: o.subtitle }],
        audioPath: soundtrack,
      },
      s,
    ),
);
tool(
  'render_preview',
  'Write one PNG at a time in seconds, including alpha and audio-reactive effects.',
  { ...inputs, at: z.number().min(0).default(0) },
  render,
);
tool(
  'render_effect',
  'Render ordered layers into MP4 or ProRes 4444 MOV. For alpha set background to transparent and use .mov. Supply audioPath for spectrum. Times in seconds, positions normalized.',
  inputs,
  render,
);
tool(
  'composite_video',
  'Overlay timed effects on a local video, preserving the first audio track. Output MP4. Duration must fit the source. Fit inside width/height without cropping.',
  { ...scene, sourcePath: path },
  (o, s) => render({ ...o, background: 'transparent' }, s),
);
await server.connect(new StdioServerTransport());
