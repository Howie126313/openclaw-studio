import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'fs';
import { dirname, join, relative, resolve } from 'path';
import { fileURLToPath } from 'url';
import { tmpdir } from 'os';
import { execFileSync } from 'child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const desktopDir = resolve(__dirname, '..');
const repoRoot = resolve(desktopDir, '..', '..');
const localNodeModulesDir = join(desktopDir, 'node_modules');
const localElectrobunDir = join(localNodeModulesDir, 'electrobun');
const rootElectrobunDir = join(repoRoot, 'node_modules', 'electrobun');

function ensureWorkspaceElectrobunLink() {
  if (existsSync(localElectrobunDir)) return;
  if (!existsSync(rootElectrobunDir)) {
    throw new Error(`Electrobun dependency not found at ${rootElectrobunDir}`);
  }

  mkdirSync(localNodeModulesDir, { recursive: true });
  const relativeTarget = relative(localNodeModulesDir, rootElectrobunDir);
  symlinkSync(relativeTarget, localElectrobunDir, 'dir');
  console.log(`[prepare-electrobun] Linked ${localElectrobunDir} -> ${relativeTarget}`);
}

function getElectrobunVersion() {
  const packageJsonPath = join(localElectrobunDir, 'package.json');
  const pkg = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));
  return `v${pkg.version}`;
}

function getPlatformConfig() {
  const platform = process.platform;
  const arch = platform === 'win32' ? 'x64' : process.arch;

  if (!['darwin', 'win32', 'linux'].includes(platform)) {
    throw new Error(`Unsupported platform: ${platform}`);
  }
  if (!['arm64', 'x64'].includes(arch)) {
    throw new Error(`Unsupported architecture: ${arch}`);
  }

  const platformName = platform === 'darwin' ? 'darwin' : platform === 'win32' ? 'win' : 'linux';
  const platformDir = join(localElectrobunDir, `dist-${platformName === 'darwin' ? 'macos' : platformName}-${arch}`);
  const binaryExt = platformName === 'win' ? '.exe' : '';

  const requiredFiles = [
    `bun${binaryExt}`,
    `bsdiff${binaryExt}`,
    `bspatch${binaryExt}`,
  ];

  if (platformName === 'darwin') {
    requiredFiles.push(`launcher${binaryExt}`, 'libNativeWrapper.dylib');
  } else if (platformName === 'win') {
    requiredFiles.push('libNativeWrapper.dll');
  } else {
    requiredFiles.push('libNativeWrapper.so');
  }

  return { platformName, arch, platformDir, requiredFiles };
}

async function download(url, targetPath) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: ${response.status} ${response.statusText}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  writeFileSync(targetPath, Buffer.from(arrayBuffer));
}

async function ensureCoreBinaries() {
  const { platformName, arch, platformDir, requiredFiles } = getPlatformConfig();
  const missingFiles = requiredFiles.filter((file) => !existsSync(join(platformDir, file)));
  if (missingFiles.length === 0) {
    console.log(`[prepare-electrobun] Core binaries already present in ${platformDir}`);
    return;
  }

  mkdirSync(platformDir, { recursive: true });

  const version = getElectrobunVersion();
  const tarballUrl = `https://github.com/blackboardsh/electrobun/releases/download/${version}/electrobun-core-${platformName}-${arch}.tar.gz`;
  const tarballPath = join(tmpdir(), `electrobun-core-${platformName}-${arch}.tar.gz`);
  const extractDir = join(tmpdir(), `electrobun-core-${platformName}-${arch}`);

  console.log(`[prepare-electrobun] Downloading ${tarballUrl}`);
  await download(tarballUrl, tarballPath);

  rmSync(extractDir, { recursive: true, force: true });
  mkdirSync(extractDir, { recursive: true });
  execFileSync('tar', ['-xzf', tarballPath, '-C', extractDir], { stdio: 'inherit' });

  for (const entry of readdirSync(extractDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    if (entry.name === 'main.js') continue;
    copyFileSync(join(extractDir, entry.name), join(platformDir, entry.name));
  }

  console.log(`[prepare-electrobun] Seeded ${platformDir} with Electrobun core binaries`);
}

ensureWorkspaceElectrobunLink();
await ensureCoreBinaries();
