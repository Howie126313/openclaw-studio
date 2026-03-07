# OpenClaw Studio — Desktop

Native desktop application powered by [Electrobun](https://electrobun.dev/).

## Stack

- **Framework**: Electrobun (Bun-native desktop runtime)
- **Frontend**: Reuses `@openclaw-dash/ui` and `@openclaw-dash/pages` packages
- **Backend**: Embeds the API server (`server/api.mjs`) + static file server

## Development

```bash
# From monorepo root
bun run dev:desktop

# Or from this directory
bun start
```

## Build

```bash
# From monorepo root
bun run build:desktop

# Or from this directory
electrobun build
```

## How It Works

1. **Pre-build**: Compiles the web app (`apps/web`) into static assets
2. **Post-build**: Copies `web-dist` and `server/api.mjs` into the app bundle
3. **Runtime**: Starts the API server, serves static files via a local HTTP server, and opens a native window pointing to `http://127.0.0.1:15180`
