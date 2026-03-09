declare module 'electrobun/bun' {
  export class BrowserWindow {
    constructor(options: Record<string, unknown>);
    on(event: 'close', listener: () => void): void;
  }

  export const ApplicationMenu: {
    setApplicationMenu(menu: unknown[]): void;
  };
}
