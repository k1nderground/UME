import { contextBridge, ipcRenderer } from "electron";
import type { Bridge } from "./api";
const api: Bridge = {
  call: (key, ...args) => ipcRenderer.invoke("ume", key, ...args),
  listen: (fn) => ipcRenderer.on("event", (_, event, path) => fn(event, path)),
};
contextBridge.exposeInMainWorld("ume", api);
