import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { chromium } from "playwright";

const projectRoot = process.cwd();
const exportDir = path.join(projectRoot, "export");
const framesDir = path.join(projectRoot, ".render_frames");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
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
        res.end("Not found");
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

async function main() {
  fs.mkdirSync(exportDir, { recursive: true });
  fs.mkdirSync(framesDir, { recursive: true });

  const { server, port } = await startStaticServer(projectRoot);
  const url = `http://127.0.0.1:${port}/index.html?render=1`;

  const browser = await chromium.launch({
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
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1080, height: 1920 },
      deviceScaleFactor: 1,
    });

    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    page.setDefaultNavigationTimeout(60000);

    // Block external network requests so offline/CI renders never hang on networkidle
    await page.route("**/*", (route) => {
      const reqUrl = route.request().url();
      if (reqUrl.startsWith("http://127.0.0.1") || reqUrl.startsWith("http://localhost") || reqUrl.startsWith("data:") || reqUrl.startsWith("blob:")) {
        return route.continue();
      }
      return route.abort();
    });

    page.on("pageerror", (err) => {
      console.error("[pageerror]", err);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        console.error("[console.error]", msg.text());
      }
    });

    console.log(`Navigating to ${url}`);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });

    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    });

    const durationSec = await page.evaluate(() => {
      if (typeof window.__DURATION_SEC__ === "number") return window.__DURATION_SEC__;
      if (window.__CUT_SHEET__?.duration_sec) return window.__CUT_SHEET__.duration_sec;
      return 54.0;
    });

    const fps = await page.evaluate(() => {
      if (typeof window.__FPS__ === "number") return window.__FPS__;
      if (window.__CUT_SHEET__?.fps) return window.__CUT_SHEET__.fps;
      return 30;
    });

    const totalFrames = Math.ceil(durationSec * fps);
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
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});