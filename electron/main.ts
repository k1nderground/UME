import { attach } from "./files";
import { app, BrowserWindow } from "electron";
import path from "node:path";
if (!app.isPackaged) app.setPath("userData", path.resolve(".user-data"));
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
  attach(win);
  win.removeMenu();
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.loadFile(path.join(__dirname, "../dist/index.html"), {
    search: app.isPackaged ? "" : "?dev",
  });
});
app.on("window-all-closed", () => app.quit());
