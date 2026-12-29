import { create as zustand } from "zustand";
import {
  builtins,
  parse,
  json,
  fresh,
  type Kind,
  type Block,
  type Ref,
} from "./model";
import { Session, Workspace, resolveDirty } from "./session";
import { defaults } from "./keys";
import { Input } from "./editor/input";
import { language, t } from "./locale";
import type { Listing, Ops } from "../electron/api";
export const layout = {
  Types: true,
  Inspector: true,
  Projects: false,
  Status: true,
  left: 220,
  right: 272,
  bottom: 154,
};
export const initial = {
  ...layout,
  Language: "ru",
  Theme: "dark",
  Accent: "#9695ff",
  Last: true,
  Zoom: 1,
  Pan: 1,
  Coords: true,
  Labels: false,
  Patterns: true,
  Handle: 9,
  keys: defaults,
  custom: [] as Kind[],
};
export type Prefs = typeof initial;
export const ws = new Workspace(),
  input = new Input(() => ws.current),
  api = window.ume.call;
export const useApp = zustand(() => ({
  rev: 0,
  prefs: initial,
  listing: { dir: "", files: [] } as Listing,
  modal: "",
  edit: undefined as Kind | undefined,
  busy: false,
}));
export const state = useApp.getState,
  set = useApp.setState;
export const refresh = () => set({ rev: state().rev + 1 });
export function report(error: unknown) {
  const message = String(error);
  alert(
    t(message.includes("formatVersion") ? "Version" : "Invalid") +
      "\n" +
      message.slice(0, 600),
  );
}
export function prefs(change: Partial<Prefs>, persist = true) {
  const next = { ...state().prefs, ...change };
  if (change.Language) void language(next.Language);
  set({ prefs: next });
  if (persist) void api("prefs", json(next)).catch(report);
}
export const kinds = () => [...builtins, ...state().prefs.custom];
export const find = (path: string) =>
  ws.list.find((s) => s.path && s.path.toLowerCase() === path.toLowerCase());
export function prepared(s: Session) {
  const p = s.p,
    ids = new Set([p.editor.activeTypeId, ...p.objects.map((o) => o.type)]);
  return {
    ...p,
    typeReferences: p.typeReferences
      .filter((k) => ids.has(k.id))
      .map((k) => ({
        ...k,
        name: kinds().find((t) => t.id === k.id)?.name ?? k.name,
      })),
  };
}
export async function directory(mode: Parameters<Ops["directory"]>[0]) {
  const listing = await api("directory", mode);
  set({ listing });
  if (mode === "open" || mode === "close") prefs({ Projects: !!listing.dir });
}
async function save(s: Session, mode: Parameters<Ops["save"]>[2] = "save") {
  const snapshot = s.p;
  const path = await api(
    "save",
    json(prepared(s)),
    s.path,
    mode,
    ws.list.filter((t) => t !== s && t.path).map((t) => t.path),
    state().prefs.Language === "ru",
  ).catch((error) => {
    if (mode !== "export") s.saved = null;
    throw error;
  });
  if (!path) return false;
  if (mode !== "export") {
    s.path = path;
    s.saved = snapshot;
  }
  return true;
}
export async function run(task: () => Promise<unknown>) {
  if (state().busy) return;
  input.cancel();
  input.free = false;
  set({ busy: true });
  try {
    await task();
  } catch (e) {
    report(e);
  } finally {
    set({ busy: false });
    refresh();
  }
}
export function switchFile(path: string) {
  return run(async () =>
    ws.switch(find(path) ?? new Session(parse(await api("read", path)), path)),
  );
}
async function finish() {
  return resolveDirty(
    ws.list,
    (s) =>
      api("ask", "«" + s.p.project.name + "» " + t("Dirty"), [
        t("Save"),
        t("Discard"),
        t("Cancel"),
      ]),
    (s) => save(s),
  );
}
export function newProject(name: string, mode: "side" | "top") {
  return run(async () => {
    if (await finish()) {
      ws.switch(new Session(fresh(name, mode), "", true), true);
      set({ modal: "" });
    }
  });
}
let clipboard: { o: Block; k: Ref } | undefined;
export function action(k: string) {
  if (state().busy) return;
  const s = ws.current,
    o = s.selected,
    a = state().prefs,
    kind = kinds().find((item) => item.id === k);
  input.cancel();
  if (kind || k === "Select") s.tool(kind);
  else if (["Types", "Inspector", "Projects", "Status"].includes(k))
    prefs({ [k]: !a[k as keyof Prefs] });
  else if (k === "Layout")
    prefs({ ...layout, Projects: !!state().listing.dir });
  else if (k === "Undo" || k === "Redo" || k === "Redo2")
    s.history(k !== "Undo");
  else if (k === "Delete") s.remove();
  else if (k === "Copy" && o) clipboard = { o, k: s.ref(o.type) };
  else if (k === "Paste" && clipboard) {
    const { x, y } = input.cursor;
    s.copy(
      clipboard.o,
      clipboard.k,
      s.p.editor.snapToGrid ? { x: Math.floor(x), y: Math.floor(y) } : { x, y },
    );
  } else if (k === "Duplicate" && o) s.copy(o, s.ref(o.type));
  else if (k === "Front" && o) s.put({ ...o, zIndex: s.front });
  else if (k === "Back" && o)
    s.put({ ...o, zIndex: s.p.objects[0].zIndex - 1 });
  else if (k === "Home" || k === "Fit" || (k === "Focus" && o)) {
    const host = document.getElementById("view")!;
    input.focus(
      k === "Home" ? [] : k === "Focus" ? [o!] : s.p.objects,
      host.clientWidth,
      host.clientHeight,
    );
  } else if (
    [
      "New",
      "Settings",
      "Guide",
      "Format",
      "About",
      "License",
      "Controls",
      "Add",
    ].includes(k)
  )
    set({ modal: k, edit: undefined });
  else
    void run(async () => {
      switch (k) {
        case "Exit":
          if (await finish()) await api("quit");
          break;
        case "Open": {
          const path = await api("open");
          if (path) {
            parse(await api("read", path));
            if (await finish())
              ws.switch(
                new Session(parse(await api("read", path)), path),
                true,
              );
          }
          break;
        }
        case "Directory":
          await directory("open");
          break;
        case "CloseDir":
          await directory("close");
          break;
        case "Refresh":
          await directory("refresh");
          break;
        case "Show":
          await directory("show");
          break;
        case "Save":
        case "As":
        case "Export":
          await save(s, k === "As" ? "as" : k === "Export" ? "export" : "save");
          break;
        case "GitHub":
          if (!(await api("github"))) alert(t("NoLink"));
          break;
      }
    });
  refresh();
}
export async function init() {
  ws.current.p.project.name = t("Untitled");
  try {
    prefs(JSON.parse(await api("prefs")), false);
    ws.current.p.project.name = t("Untitled");
    if (state().prefs.Last) await directory("restore");
  } catch (e) {
    report(e);
  }
  try {
    const file = await api("startup");
    if (file)
      ws.switch(new Session(parse(await api("read", file)), file), true);
  } catch (e) {
    report(e);
  }
  window.ume.listen(function handle(event, path) {
    if (event === "refresh") {
      void directory("refresh").catch(report);
      return;
    }
    if (state().busy) {
      setTimeout(() => handle(event, path), 300);
      return;
    }
    if (event === "document") {
      void switchFile(path);
      return;
    }
    if (event === "close") {
      (document.activeElement as HTMLElement)?.blur();
      action("Exit");
      return;
    }
    const s = find(path);
    if (s)
      void run(async () => {
        s.saved = null;
        if (
          !(await api("ask", path + "\n" + t("Change"), [
            t("Reload"),
            t("Keep"),
          ]))
        ) {
          const next = new Session(parse(await api("read", path)), path);
          ws.list[ws.list.indexOf(s)] = next;
          if (ws.current === s) ws.switch(next);
        }
      });
  });
  await api("ready");
}
