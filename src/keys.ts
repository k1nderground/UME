import { builtins } from "./model";
export const defaults: Record<string, string> = {
  ...Object.fromEntries(builtins.map((k, i) => [k.id, String((i + 1) % 10)])),
  Select: "V",
  Move: "G",
  Scale: "S",
  X: "X",
  Y: "Y",
  Free: "Shift",
  Delete: "Delete",
  Cancel: "Escape",
  Confirm: "Enter",
  Focus: "F",
  Home: "Home",
  Undo: "Ctrl+Z",
  Redo: "Ctrl+Shift+Z",
  Redo2: "Ctrl+Y",
  Copy: "Ctrl+C",
  Paste: "Ctrl+V",
  Duplicate: "Ctrl+D",
  New: "Ctrl+N",
  Open: "Ctrl+O",
  Directory: "Ctrl+Shift+O",
  Save: "Ctrl+S",
  As: "Ctrl+Shift+S",
  Export: "Ctrl+E",
  Settings: "Ctrl+,",
};
export function chord(e: KeyboardEvent) {
  const key = e.code
    .replace(/^(Key|Digit)/, "")
    .replace("Comma", ",")
    .replace(/^Shift(Left|Right)$/, "Shift");
  return (
    (e.ctrlKey || e.metaKey ? "Ctrl+" : "") +
    (e.altKey ? "Alt+" : "") +
    (e.shiftKey && key !== "Shift" ? "Shift+" : "") +
    key
  );
}
export function typing(tag: string) {
  return ["INPUT", "TEXTAREA", "SELECT"].includes(tag);
}
export const context = (k: string) =>
  ["X", "Y", "Confirm"].includes(k)
    ? "transform"
    : [
          "Select",
          "Move",
          "Scale",
          "Focus",
          ...builtins.map((t) => t.id),
        ].includes(k) || k.startsWith("custom:")
      ? "workspace"
      : "global";
export function conflicts(
  keys: Record<string, string>,
  action: string,
  value: string,
) {
  return Object.keys(keys).filter(
    (k) =>
      !!value &&
      k !== action &&
      keys[k] === value &&
      (context(k) === context(action) ||
        [context(k), context(action)].includes("global")),
  );
}

export const displayKey = (key: string) =>
  navigator.platform.startsWith("Mac")
    ? key
        ?.replace("Ctrl+", "⌘")
        .replace("Alt+", "⌥")
        .replace("Shift+", "⇧")
        .replace("Delete", "⌫")
    : key;
