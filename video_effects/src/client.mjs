import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
export async function connect() {
  const client = new Client({ name: 'effects-cli', version: '1.1.0' });
  const io = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('./server.mjs', import.meta.url))],
    env: { ...process.env },
    stderr: 'inherit',
  });
  await client.connect(io);
  return client;
}
export async function call(client, name, args = {}) {
  const r = await client.callTool({ name, arguments: args }, undefined, { timeout: 1200000 });
  if (r.isError) throw Error(r.content[0].text);
  return r.structuredContent;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, a, b] = process.argv.slice(2);
  const client = await connect();
  try {
    let result;
    if (cmd === 'check')
      result = {
        tools: (await client.listTools()).tools.map((t) => t.name),
        ...(await call(client, 'video_effects_status')),
      };
    else if (cmd === 'demo')
      result = await call(client, 'render_demo', { outputPath: resolve(a || 'Eclipse.mp4') });
    else if (cmd === 'call')
      result = await call(client, a, JSON.parse(readFileSync(b, 'utf8').replace(/^\uFEFF/, '')));
    else throw Error('Use check | demo [file.mp4] | call <tool> <params.json>');
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await client.close();
  }
}
