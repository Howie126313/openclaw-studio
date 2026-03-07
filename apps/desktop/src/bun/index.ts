import { BrowserWindow, ApplicationMenu } from "electrobun/bun";
import { join, resolve } from "path";
import { existsSync } from "fs";

const APP_PORT = 15180;
const API_PORT = 5181;
const API_ORIGIN = `http://127.0.0.1:${API_PORT}`;

// Resolve the web dist directory (postBuild copies it next to bun/)
const bundledDistDir = resolve(import.meta.dir, "..", "web-dist");

// Walk up from the app bundle to find the monorepo root.
// Use package.json with workspace config as the unique marker
// (distinguishes from the app bundle which also contains server/api.mjs).
function findMonorepoRoot(): string | null {
  let dir = import.meta.dir;
  for (let i = 0; i < 12; i++) {
    dir = resolve(dir, "..");
    const pkgPath = join(dir, "package.json");
    if (existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(require("fs").readFileSync(pkgPath, "utf-8"));
        if (pkg.workspaces && pkg.name === "openclaw-studio") {
          return dir;
        }
      } catch {}
    }
  }
  return null;
}

const monorepoRoot = findMonorepoRoot();
const distDir = existsSync(bundledDistDir)
  ? bundledDistDir
  : monorepoRoot
    ? join(monorepoRoot, "apps", "web", "dist")
    : bundledDistDir;

// API server: prefer the original monorepo location (it has node_modules)
const serverScript = monorepoRoot
  ? join(monorepoRoot, "server", "api.mjs")
  : resolve(import.meta.dir, "..", "server", "api.mjs");

console.log("[Desktop] Dist dir:", distDir);
console.log("[Desktop] Server script:", serverScript);

// --- Start API Server ---
async function isAPIRunning(): Promise<boolean> {
  try {
    const res = await fetch(`${API_ORIGIN}/api/health`);
    return res.ok;
  } catch {
    return false;
  }
}

let apiProcess: ReturnType<typeof Bun.spawn> | null = null;

const apiAlreadyRunning = await isAPIRunning();
if (apiAlreadyRunning) {
  console.log("[Desktop] API server already running on port", API_PORT);
} else {
  console.log("[Desktop] Starting API server...");
  apiProcess = Bun.spawn(["node", serverScript], {
    stdout: "inherit",
    stderr: "inherit",
    cwd: monorepoRoot || undefined,
    env: { ...process.env },
  });
}

async function waitForAPI(maxRetries = 20, intervalMs = 500): Promise<boolean> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      const res = await fetch(`${API_ORIGIN}/api/health`);
      if (res.ok) {
        console.log("[Desktop] API server ready");
        return true;
      }
    } catch {
      // not ready yet
    }
    await Bun.sleep(intervalMs);
  }
  console.warn("[Desktop] API server may not be fully ready (continuing anyway)");
  return false;
}

// --- Static File Server + API Proxy ---
function getMimeType(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase();
  const mimeMap: Record<string, string> = {
    html: "text/html; charset=utf-8",
    js: "application/javascript",
    mjs: "application/javascript",
    css: "text/css",
    json: "application/json",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    svg: "image/svg+xml",
    ico: "image/x-icon",
    woff: "font/woff",
    woff2: "font/woff2",
    ttf: "font/ttf",
    eot: "application/vnd.ms-fontobject",
    webp: "image/webp",
    wasm: "application/wasm",
  };
  return mimeMap[ext || ""] || "application/octet-stream";
}

const server = Bun.serve({
  port: APP_PORT,
  hostname: "127.0.0.1",
  idleTimeout: 60,

  async fetch(req) {
    const url = new URL(req.url);

    // Proxy /api/* requests to the API server
    if (url.pathname.startsWith("/api/") || url.pathname === "/api") {
      try {
        const apiUrl = `${API_ORIGIN}${url.pathname}${url.search}`;
        const proxyRes = await fetch(apiUrl, {
          method: req.method,
          headers: req.headers,
          body: req.method !== "GET" && req.method !== "HEAD" ? req.body : undefined,
        });
        return new Response(proxyRes.body, {
          status: proxyRes.status,
          statusText: proxyRes.statusText,
          headers: proxyRes.headers,
        });
      } catch {
        return new Response(JSON.stringify({ error: "API proxy error" }), {
          status: 502,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    // Serve static files from dist (non-HTML assets only for direct match)
    const isRoot = url.pathname === "/";
    const filePath = join(distDir, isRoot ? "index.html" : url.pathname);
    const file = Bun.file(filePath);

    if (await file.exists()) {
      const ct = getMimeType(filePath);
      const isHtml = ct.startsWith("text/html");

      if (isHtml) {
        let html = await file.text();
        if (!html.includes("__OPENCLAW_ENV")) {
          html = html.replace("<head>", `<head><script>window.__OPENCLAW_ENV='desktop';</script>`);
        }
        return new Response(html, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-cache, no-store, must-revalidate",
          },
        });
      }

      return new Response(file, {
        headers: {
          "Content-Type": ct,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }

    // SPA fallback: return index.html with desktop env marker
    const indexFile = Bun.file(join(distDir, "index.html"));
    let html = await indexFile.text();
    if (!html.includes("__OPENCLAW_ENV")) {
      html = html.replace("<head>", `<head><script>window.__OPENCLAW_ENV='desktop';</script>`);
    }
    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  },
});

console.log(`[Desktop] Static server listening on http://127.0.0.1:${server.port}`);

// --- Wait for API, then open window ---
await waitForAPI();

// --- Application Menu ---
ApplicationMenu.setApplicationMenu([
  {
    submenu: [{ label: "Quit OpenClaw Studio", role: "quit" }],
  },
  {
    label: "Edit",
    submenu: [
      { role: "undo" },
      { role: "redo" },
      { type: "separator" },
      { role: "cut" },
      { role: "copy" },
      { role: "paste" },
      { role: "pasteAndMatchStyle" },
      { role: "delete" },
      { role: "selectAll" },
    ],
  },
]);

// --- Browser Window ---
const isMac = process.platform === "darwin";
const win = new BrowserWindow({
  title: "OpenClaw Studio",
  url: `http://127.0.0.1:${server.port}`,
  frame: {
    width: 1440,
    height: 900,
    x: 100,
    y: 100,
  },
  ...(isMac ? { titleBarStyle: "hiddenInset" } : {}),
});

// Cleanup on window close
win.on("close", () => {
  console.log("[Desktop] Window closed, cleaning up...");
  if (apiProcess) apiProcess.kill();
  server.stop();
});

console.log("[Desktop] OpenClaw Studio is running!");
