import { cpSync, existsSync, readdirSync, mkdirSync } from "fs";
import { resolve, join } from "path";

const buildDir = process.env.ELECTROBUN_BUILD_DIR;

if (!buildDir) {
  console.error("[post-build] ELECTROBUN_BUILD_DIR not set");
  process.exit(1);
}

const IS_WIN = process.platform === "win32";

function findAppResources(dir: string): string | null {
  try {
    const entries = readdirSync(dir);

    // macOS: look for .app bundle
    for (const entry of entries) {
      if (entry.endsWith(".app")) {
        const resourcesApp = join(dir, entry, "Contents", "Resources", "app");
        if (existsSync(resourcesApp)) return resourcesApp;
      }
    }

    // Windows / Linux: look for an 'app' directory directly, or a resources/app pattern
    const winAppDir = join(dir, "app");
    if (existsSync(winAppDir)) return winAppDir;

    const resourcesAppDir = join(dir, "resources", "app");
    if (existsSync(resourcesAppDir)) return resourcesAppDir;

    // Fallback: create an app directory in the build output
    if (IS_WIN || process.platform === "linux") {
      mkdirSync(winAppDir, { recursive: true });
      return winAppDir;
    }
  } catch {}
  return null;
}

const appResourcesDir = findAppResources(buildDir);
if (!appResourcesDir) {
  console.error("[post-build] Could not find app resources in:", buildDir);
  process.exit(1);
}

console.log("[post-build] App resources dir:", appResourcesDir);

const distSrc = resolve(process.cwd(), "../web/dist");
const distDest = join(appResourcesDir, "web-dist");

if (!existsSync(distSrc)) {
  console.error("[post-build] Web dist not found at:", distSrc);
  process.exit(1);
}

console.log("[post-build] Copying web dist to:", distDest);
cpSync(distSrc, distDest, { recursive: true });

const serverSrc = resolve(process.cwd(), "../../server/api.mjs");
const serverDestDir = join(appResourcesDir, "server");
const serverDest = join(serverDestDir, "api.mjs");

if (!existsSync(serverDestDir)) mkdirSync(serverDestDir, { recursive: true });

if (existsSync(serverSrc)) {
  console.log("[post-build] Copying server/api.mjs to:", serverDest);
  cpSync(serverSrc, serverDest);
} else {
  console.warn("[post-build] server/api.mjs not found at:", serverSrc);
}

console.log("[post-build] Done!");
