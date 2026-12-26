import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const projectRoot = process.cwd();
const exportDir = path.join(projectRoot, "export");
const framesDir = path.join(projectRoot, ".render_frames");
const masterWav = path.join(exportDir, "master_mix.wav");
const finalMp4 = path.join(exportDir, "dead_channel_04_final.mp4");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".woff2": "font/woff2",
};

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
      let relPath = decodeURIComponent(reqUrl.pathname);
      if (relPath === "/") relPath = "/index.html";

      const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
      const filePath = path.join(rootDir, safePath);

      if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end(`Not found: ${relPath}`);
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": mimeTypes[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

function findLocalChrome() {
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", args, { stdio: "inherit" });
    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}`));
    });
  });
}

async function main() {
  const checkOnly = process.argv.includes("--check-only");
  fs.mkdirSync(exportDir, { recursive: true });
  if (!checkOnly) {
    fs.rmSync(framesDir, { recursive: true, force: true });
    fs.mkdirSync(framesDir, { recursive: true });
  }

  const { server, port } = await startStaticServer(projectRoot);
  const url = `http://127.0.0.1:${port}/index.html?render=1`;

  const launchOpts = {
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--use-gl=angle",
      "--use-angle=swiftshader-webgl",
      "--enable-webgl",
      "--enable-unsafe-swiftshader",
      "--disable-gpu-sandbox",
      "--headless=new",
      "--autoplay-policy=no-user-gesture-required",
    ],
  };

  if (process.env.PLAYWRIGHT_USE_SYSTEM_CHROME === "1") {
    const exe = findLocalChrome();
    if (exe) {
      launchOpts.executablePath = exe;
      console.log(`Using system browser: ${exe}`);
    }
  }

  const browser = await chromium.launch(launchOpts);
  const loadErrors = [];

  try {
    const context = await browser.newContext({
      viewport: { width: 1080, height: 1920 },
      deviceScaleFactor: 1,
    });

    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    page.setDefaultNavigationTimeout(60000);

    // Block external network requests so offline/CI renders never hang
    await page.route("**/*", (route) => {
      const reqUrl = route.request().url();
      if (
        reqUrl.startsWith("http://127.0.0.1") ||
        reqUrl.startsWith("http://localhost") ||
        reqUrl.startsWith("data:") ||
        reqUrl.startsWith("blob:")
      ) {
        return route.continue();
      }
      return route.abort();
    });

    page.on("pageerror", (err) => {
      console.error("[pageerror]", err);
      loadErrors.push(`pageerror: ${err.message || err}`);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        console.error("[console.error]", msg.text());
        loadErrors.push(`console.error: ${msg.text()}`);
      }
    });
    page.on("requestfailed", (req) => {
      const reqUrl = req.url();
      if (reqUrl.includes("favicon.ico")) return;
      const reason = req.failure()?.errorText || "failed";
      console.error(`[requestfailed] ${reqUrl} (${reason})`);
      loadErrors.push(`requestfailed: ${reqUrl} (${reason})`);
    });
    page.on("response", (res) => {
      const resUrl = res.url();
      if (resUrl.includes("favicon.ico")) return;
      if (res.status() >= 400) {
        console.error(`[http ${res.status()}] ${resUrl}`);
        loadErrors.push(`http ${res.status()}: ${resUrl}`);
      }
    });

    console.log(`Navigating to ${url}`);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });

    // Wait for player init to either succeed (__READY__) or fail (__RENDER_ERROR__)
    await page.waitForFunction(
      () => window.__READY__ === true || Boolean(window.__RENDER_ERROR__),
      { timeout: 30000 }
    );

    const renderError = await page.evaluate(() => window.__RENDER_ERROR__ || null);
    const isReady = await page.evaluate(() => window.__READY__ === true);
    const renderModeOn = await page.evaluate(() => document.body.classList.contains("render-mode"));

    if (renderError) {
      throw new Error(`Player failed to initialize (__RENDER_ERROR__): ${renderError}`);
    }
    if (!isReady) {
      throw new Error("Player did not set window.__READY__ = true");
    }
    if (!renderModeOn) {
      throw new Error("render-mode class is not active on <body> for ?render=1");
    }
    if (loadErrors.length > 0) {
      throw new Error(`Aborting render due to page/network errors:\n  - ${loadErrors.join("\n  - ")}`);
    }

    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });

    const durationSec = await page.evaluate(() => {
      if (typeof window.__DURATION_SEC__ === "number") return window.__DURATION_SEC__;
      if (typeof window.__DURATION__ === "number") return window.__DURATION__;
      if (window.__CUT_SHEET__?.duration_sec) return window.__CUT_SHEET__.duration_sec;
      return 54.0;
    });

    const fps = await page.evaluate(() => {
      if (typeof window.__FPS__ === "number") return window.__FPS__;
      if (window.__CUT_SHEET__?.canvas?.fps) return window.__CUT_SHEET__.canvas.fps;
      if (window.__CUT_SHEET__?.fps) return window.__CUT_SHEET__.fps;
      return 30;
    });

    const totalFrames = Math.ceil(durationSec * fps);
    console.log(`Player ready: ${durationSec}s @ ${fps}fps (${totalFrames} frames), render-mode=${renderModeOn}`);

    if (checkOnly) {
      console.log("CHECK PASSED: All compositions loaded cleanly with zero errors.");
      await context.close();
      return;
    }

    console.log(`Rendering ${totalFrames} frames (${durationSec}s @ ${fps}fps)...`);
    for (let frame = 0; frame < totalFrames; frame++) {
      const t = frame / fps;
      await page.evaluate(async (timeSec) => {
        if (typeof window.__SEEK__ === "function") {
          await window.__SEEK__(timeSec);
        }
      }, t);

      const framePath = path.join(framesDir, `frame_${String(frame).padStart(5, "0")}.png`);
      await page.screenshot({ path: framePath, type: "png" });

      if (frame % 150 === 0 || frame === totalFrames - 1) {
        console.log(`Frame ${frame + 1}/${totalFrames}`);
      }
    }

    await context.close();

    if (fs.existsSync(masterWav)) {
      console.log(`Muxing frames + ${masterWav} -> ${finalMp4}`);
      await runFfmpeg([
        "-y",
        "-hide_banner",
        "-framerate", String(fps),
        "-i", path.join(framesDir, "frame_%05d.png"),
        "-i", masterWav,
        "-map", "0:v:0",
        "-map", "1:a:0",
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-crf", "18",
        "-preset", "veryfast",
        "-c:a", "aac",
        "-b:a", "192k",
        "-ar", "48000",
        "-movflags", "+faststart",
        "-shortest",
        finalMp4,
      ]);
      console.log(`[DONE] Rendered ${finalMp4}`);
    } else {
      console.warn(`[WARN] ${masterWav} not found; skipping mux step.`);
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error("[RENDER FAILED]", err);
  process.exit(1);
});
