import { app, dialog, ipcMain, shell, type BrowserWindow } from "electron";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { game, json, parse } from "../src/model";
import type { Ops } from "./api";
import config from "./config.json";
const companion = (p: string) => p.replace(/\.ume$/i, ".json");
const key = (p: string) =>
  process.platform === "win32"
    ? path.resolve(p).toLowerCase()
    : path.resolve(p);
function write(file: string, data: string) {
  const tmp = file + "." + randomUUID() + ".tmp";
  try {
    fs.writeFileSync(tmp, data, { flag: "wx", flush: true });
    fs.renameSync(tmp, file);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    throw Error(file + " " + String(e));
  }
}
export function attach(win: BrowserWindow, pending: string[] = []) {
  const root = app.getPath("userData"),
    settings = path.join(root, "settings.json"),
    types = path.join(root, "custom-types", "custom-types.json"),
    last = path.join(root, "last.json");
  fs.mkdirSync(path.dirname(types), { recursive: true });
  let dir = "",
    watcher: fs.FSWatcher | undefined,
    closing = false;
  const allowed = new Set<string>(),
    loaded = new Map<string, string>();
  const stamp = (p: string) => {
    try {
      const st = fs.statSync(p);
      return st.mtimeMs + ":" + st.size;
    } catch {
      return "-";
    }
  };
  const send = (event: string, p = "") => {
    if (!win.isDestroyed()) win.webContents.send("event", event, p);
  };
  const timer = setInterval(() => {
    for (const [p, old] of loaded) {
      const now = stamp(p);
      if (old !== now) {
        loaded.set(p, now);
        send("change", p);
      }
    }
  }, 1300);
  win.on("close", (e) => {
    if (!closing) {
      e.preventDefault();
      send("close");
    }
  });
  win.on("closed", () => {
    clearInterval(timer);
    watcher?.close();
  });
  const filters = (ext: string) => [
    { name: ext.toUpperCase(), extensions: [ext] },
  ];
  let listening = false;
  const openDocument = (file: string) => {
    if (!listening) {
      pending.push(file);
      return;
    }
    allowed.add(file);
    send("document", file);
    win.show();
    win.focus();
  };
  const ops: Ops = {
    ready() {
      listening = true;
      for (const file of pending.splice(0)) openDocument(file);
    },
    startup() {
      const file =
        pending.shift() ??
        process.argv
          .slice(app.isPackaged ? 1 : 2)
          .find((arg) => !arg.startsWith("-") && /\.ume$/i.test(arg));
      if (!file) return null;
      const resolved = path.resolve(file);
      allowed.add(resolved);
      return resolved;
    },
    open() {
      const p = dialog.showOpenDialogSync(win, {
        properties: ["openFile"],
        filters: filters("ume"),
      })?.[0];
      if (!p || !/\.ume$/i.test(p)) return null;
      allowed.add(p);
      return p;
    },
    read(p) {
      if (!allowed.has(p)) throw Error("path");
      const raw = fs.readFileSync(p, "utf8");
      loaded.set(p, stamp(p));
      return raw;
    },
    save(raw, file, mode, busy, ru) {
      const p = parse(raw),
        out = mode === "export",
        ext = out ? "json" : "ume",
        pick = mode !== "save" || !file;
      if (file && !allowed.has(file)) throw Error("path");
      let dst = file;
      if (pick) {
        dst =
          dialog.showSaveDialogSync(win, {
            defaultPath: file
              ? out
                ? file.replace(/\.ume$/i, "-export.json")
                : file
              : path.join(
                  dir || app.getPath("documents"),
                  p.project.name.replace(/[<>:"/\\|?*]/g, "_") + "." + ext,
                ),
            filters: filters(ext),
            properties: ["showOverwriteConfirmation"],
          }) ?? "";
        if (!dst) return null;
        if (!dst.toLowerCase().endsWith("." + ext)) throw Error("." + ext);
        if (out) {
          write(dst, json(game(p)));
          return dst;
        }
        if (busy.some((f) => key(f) === key(dst)))
          throw Error(ru ? "Файл уже открыт" : "Already open");
        if (
          fs.existsSync(companion(dst)) &&
          ops.ask(
            (ru ? "Перезаписать " : "Overwrite ") + companion(dst) + "?",
            ru ? ["Да", "Отмена"] : ["Yes", "Cancel"],
          )
        )
          return null;
      }
      write(dst, json(p));
      allowed.add(dst);
      loaded.set(dst, stamp(dst));
      write(companion(dst), json(game(p)));
      return dst;
    },
    directory(mode) {
      if (mode === "open" || mode === "restore" || mode === "close") {
        const next =
          mode === "open"
            ? dialog.showOpenDialogSync(win, {
                properties: ["openDirectory"],
              })?.[0]
            : mode === "restore" && fs.existsSync(last)
              ? JSON.parse(fs.readFileSync(last, "utf8"))
              : "";
        if (next !== undefined) {
          if (mode === "restore" && next && !fs.existsSync(next))
            return { dir: "", files: [] };
          const watch = next
            ? fs.watch(next, () => send("refresh"))
            : undefined;
          watch?.on("error", () => send("refresh"));
          watcher?.close();
          watcher = watch;
          dir = next;
          write(last, json(dir));
        }
      }
      if (mode === "show" && dir) void shell.openPath(dir);
      return {
        dir,
        files: dir
          ? fs
              .readdirSync(dir, { withFileTypes: true })
              .filter((f) => f.isFile() && /\.ume$/i.test(f.name))
              .map((f) => {
                const p = path.join(dir, f.name);
                allowed.add(p);
                return { path: p, json: fs.existsSync(companion(p)) };
              })
          : [],
      };
    },
    prefs(data) {
      if (data !== undefined) {
        const { custom, ...prefs } = JSON.parse(data);
        write(settings, json(prefs));
        if (
          !fs.existsSync(types) ||
          fs.readFileSync(types, "utf8") !== json(custom)
        )
          write(types, json(custom));
      }
      const read = (p: string, def: string) =>
        JSON.parse(fs.existsSync(p) ? fs.readFileSync(p, "utf8") : def);
      return json({ ...read(settings, "{}"), custom: read(types, "[]") });
    },
    ask(message, buttons) {
      return dialog.showMessageBoxSync(win, {
        message,
        buttons,
        cancelId: buttons.length - 1,
        type: "question",
        noLink: true,
      });
    },
    github() {
      if (!config.github.startsWith("https://github.com/")) return false;
      void shell.openExternal(config.github);
      return true;
    },
    quit() {
      closing = true;
      win.close();
    },
  };
  ipcMain.handle("ume", (e, k: keyof Ops, ...args: unknown[]) => {
    if (e.senderFrame !== win.webContents.mainFrame || !Object.hasOwn(ops, k))
      throw Error("IPC");
    return Reflect.apply(ops[k], ops, args);
  });
  return openDocument;
}
