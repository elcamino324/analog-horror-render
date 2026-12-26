#!/usr/bin/env node
/**
 * Deterministic Headless Renderer — DEAD CHANNEL 04
 * Captures every frame at exact 1080x1920, 30fps via Playwright and pipes
 * into FFmpeg alongside export/master_mix.wav (verified -16 LUFS).
 *
 * Usage:
 *   node helpers/render.mjs
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_MP4 = path.join(ROOT, 'export', 'dead_channel_04_final.mp4');
const MASTER_WAV = path.join(ROOT, 'export', 'master_mix.wav');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
      const fullPath = path.join(ROOT, rel);
      if (!fullPath.startsWith(ROOT) || !fs.existsSync(fullPath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

async function main() {
  if (!fs.existsSync(MASTER_WAV)) {
    throw new Error(`Missing ${MASTER_WAV}. Run: python helpers/build_audio.py first.`);
  }

  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    throw new Error('Playwright not installed. Run: npm install --no-save playwright && npx playwright install chromium');
  }

  const { server, port } = await startServer();
  const browser = await chromium.launch({ headless: true });

  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    await page.goto(`http://127.0.0.1:${port}/index.html?render=1`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__READY__ === true, { timeout: 15000 });

    const durationSec = await page.evaluate(() => window.__DURATION__);
    const fps = await page.evaluate(() => window.__FPS__);
    const totalFrames = Math.round(durationSec * fps);

    fs.mkdirSync(path.dirname(OUT_MP4), { recursive: true });
    const ff = spawn('ffmpeg', [
      '-y', '-hide_banner',
      '-f', 'image2pipe',
      '-vcodec', 'png',
      '-r', String(fps),
      '-i', '-',
      '-i', MASTER_WAV,
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      '-crf', '18',
      '-preset', 'medium',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-ar', '48000',
      '-movflags', '+faststart',
      '-shortest',
      OUT_MP4,
    ], { stdio: ['pipe', 'inherit', 'inherit'] });

    console.log(`[RENDER] ${totalFrames} frames @ ${fps}fps (${durationSec}s) -> ${OUT_MP4}`);
    for (let i = 0; i < totalFrames; i++) {
      const t = i / fps;
      await page.evaluate((timeSec) => window.__SEEK__(timeSec), t);
      const buf = await page.screenshot({ type: 'png' });
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if ((i + 1) % 150 === 0 || i + 1 === totalFrames) {
        console.log(`[RENDER] Frame ${i + 1}/${totalFrames}`);
      }
    }
    ff.stdin.end();
    await new Promise((resolve, reject) => {
      ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`FFmpeg exited ${code}`))));
    });
    console.log(`[DONE] Rendered ${OUT_MP4}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
