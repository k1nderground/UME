import { attach } from "./files";
import { app, BrowserWindow, Menu } from "electron";
import path from "node:path";
if (!app.isPackaged) app.setPath("userData", path.resolve(".user-data"));
const pending: string[] = [];
let openDocument: ((file: string) => void) | undefined;
app.on("open-file", (event, file) => {
  if (!/\.ume$/i.test(file)) return;
  event.preventDefault();
  if (openDocument) openDocument(file);
  else pending.push(file);
});
app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 940,
    minHeight: 620,
    backgroundColor: "#16181e",
    icon: path.join(__dirname, "../build/icon.png"),
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, "preload.cjs"),
    },
  });
  openDocument = attach(win, pending);
  if (process.platform === "darwin") {
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([{ role: "appMenu" }, { role: "windowMenu" }]),
    );
    app.on("activate", () => {
      if (!win.isDestroyed()) {
        win.show();
        win.focus();
      }
    });
  } else win.removeMenu();
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.loadFile(path.join(__dirname, "../dist/index.html"), {
    search: app.isPackaged ? "" : "?dev",
  });
});
app.on("window-all-closed", () => app.quit());
