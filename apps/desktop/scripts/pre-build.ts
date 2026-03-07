import { execSync } from "child_process";
import { resolve } from "path";

const webDir = resolve(process.cwd(), "../web");

console.log("[pre-build] Building web app at:", webDir);

execSync("bunx vite build", {
  cwd: webDir,
  stdio: "inherit",
});

console.log("[pre-build] Web app built successfully!");
