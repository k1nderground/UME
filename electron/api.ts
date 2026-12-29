export type Listing = { dir: string; files: { path: string; json: boolean }[] };
export type Ops = {
  ready: () => void;
  startup: () => string | null;
  open: () => string | null;
  read: (path: string) => string;
  save: (
    data: string,
    path: string,
    mode: "save" | "as" | "export",
    busy: string[],
    ru: boolean,
  ) => string | null;
  directory: (
    mode: "open" | "restore" | "refresh" | "close" | "show",
  ) => Listing;
  prefs: (data?: string) => string;
  ask: (message: string, buttons: string[]) => number;
  github: () => boolean;
  quit: () => void;
};
export type Bridge = {
  call: <K extends keyof Ops>(
    key: K,
    ...args: Parameters<Ops[K]>
  ) => Promise<ReturnType<Ops[K]>>;
  listen: (
    fn: (
      event: "document" | "change" | "close" | "refresh",
      path: string,
    ) => void,
  ) => void;
};
declare global {
  interface Window {
    ume: Bridge;
  }
}
