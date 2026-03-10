import { execSync } from "child_process";
import { resolve } from "path";

const webDir = resolve(process.cwd(), "../web");
const packageRunner = process.platform === "win32" ? "npm.cmd" : "npm";

console.log("[pre-build] Building web app at:", webDir);

execSync(`${packageRunner} exec vite build`, {
  cwd: webDir,
  stdio: "inherit",
});

console.log("[pre-build] Web app built successfully!");
