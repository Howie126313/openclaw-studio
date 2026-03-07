import type { ElectrobunConfig } from "electrobun";

export default {
  app: {
    name: "OpenClaw Studio",
    identifier: "dev.openclaw.studio",
    version: "0.1.0",
  },
  runtime: {
    exitOnLastWindowClosed: true,
  },
  build: {
    bun: {
      entrypoint: "src/bun/index.ts",
    },
  },
  scripts: {
    preBuild: "./scripts/pre-build.ts",
    postBuild: "./scripts/post-build.ts",
  },
} satisfies ElectrobunConfig;
