import {
  input as i,
  state,
  ws,
  action,
  refresh,
  useApp,
  kinds,
  report,
} from "./store";
import { viewport } from "./editor/draw";
import { typing, chord, context } from "./keys";
import { t, label } from "./locale";
import { uuid } from "./model";
export async function bind(host: HTMLElement) {
  const update = await viewport(host, () => ({
    p: ws.current.p,
    kinds: kinds().map((k) => ({ ...k, name: label(k) })),
    preview: i.preview,
    handle: state().prefs.Handle,
    patterns: state().prefs.Patterns,
    labels: state().prefs.Labels,
    axis: i.keyboard ? i.axis : undefined,
  }));
  function draw() {
    update();
    const el = document.getElementById("cursor"),
      a = state().prefs,
      p = i.cursor,
      o = i.preview,
      r = i.original;
    if (el)
      el.textContent =
        (i.mode
          ? t(
              (
                {
                  move: "Move",
                  scale: "Scale",
                  create: "Create",
                  pan: "Pan",
                  release: "Ready",
                  select: "Select",
                  delete: "Delete",
                } as Record<string, string>
              )[i.mode] || "Scale",
            ) +
            " " +
            i.axis.toUpperCase()
          : t("Ready")) +
        (a.Coords
          ? "    X " + p.x.toFixed(2) + "    Y " + p.y.toFixed(2)
          : "") +
        (o
          ? "    " + o.size.width.toFixed(2) + " × " + o.size.height.toFixed(2)
          : "") +
        (i.keyboard && o && r
          ? "    Δ " +
            (i.mode === "move"
              ? o.position.x - r.position.x
              : o.size.width - r.size.width
            ).toFixed(2) +
            ", " +
            (i.mode === "move"
              ? o.position.y - r.position.y
              : o.size.height - r.size.height
            ).toFixed(2) +
            "    " +
            [
              a.keys.X,
              a.keys.Y,
              a.keys.Free,
              a.keys.Confirm,
              a.keys.Cancel,
            ].join(" · ")
          : "");
    host.style.cursor =
      i.mode === "pan"
        ? "grabbing"
        : i.e.activeTool === "create"
          ? "crosshair"
          : "default";
  }
  useApp.subscribe(draw);
  const blocked = () => state().busy || !!state().modal;
  function pos(e: MouseEvent) {
    const r = host.getBoundingClientRect();
    return {
      x: e.clientX - r.left - r.width / 2,
      y: e.clientY - r.top - r.height / 2,
    };
  }
  host.oncontextmenu = (e) => e.preventDefault();
  host.onmouseenter = () => {
    i.inside = true;
  };
  host.onmouseleave = () => {
    i.inside = false;
    i.update();
    draw();
  };
  host.onmousedown = (e) => {
    if (blocked()) return;
    (document.activeElement as HTMLElement)?.blur();
    e.preventDefault();
    i.pos = pos(e);
    i.down(
      e.button,
      e.buttons,
      e.altKey,
      e.ctrlKey || e.metaKey,
      state().prefs.Handle,
    );
    draw();
  };
  window.addEventListener(
    "mousedown",
    (e) => {
      if (i.mode && !host.contains(e.target as Node)) {
        i.cancel();
        draw();
      }
    },
    true,
  );
  window.addEventListener("mousemove", (e) => {
    if (!blocked() && (i.inside || i.mode)) {
      i.move(pos(e), state().prefs.Pan);
      draw();
    }
  });
  window.addEventListener("mouseup", (e) => {
    if (!blocked() && i.mode) {
      i.pos = pos(e);
      if (
        i.mode === "create" ||
        (i.original &&
          (i.preview || i.pos.x !== i.origin.x || i.pos.y !== i.origin.y))
      )
        i.update();
      i.up(e.button, e.buttons);
      refresh();
    }
  });
  host.onwheel = (e) => {
    e.preventDefault();
    if (!blocked()) {
      i.pos = pos(e);
      i.zoom(-e.deltaY * 0.001 * state().prefs.Zoom);
      refresh();
    }
  };
  let freeCode = "";
  window.addEventListener("keydown", (e) => {
    if (blocked() || typing((e.target as HTMLElement).tagName)) return;

    const combo =
        navigator.platform.startsWith("Mac") && e.code === "Backspace"
          ? "Delete"
          : chord(e),
      entry = Object.entries(state().prefs.keys).find(
        ([key, value]) =>
          value === combo &&
          (context(key) === "global" ||
            context(key) === (i.keyboard ? "transform" : "workspace")),
      );
    if (!entry) {
      // Ctrl+Shift+mouse must still allow free drawing over an existing block.
      if (e.code.startsWith("Shift") && state().prefs.keys.Free === "Shift") {
        i.free = true;
        freeCode = e.code;
        i.update();
        draw();
      }
      return;
    }
    e.preventDefault();
    if (e.repeat) return;
    const k = entry[0];
    if (k === "Free") {
      freeCode = e.code;
      i.free = true;
      i.update();
    } else if (!i.key(k)) action(k);
    refresh();
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === freeCode) {
      i.free = false;
      i.update();
      draw();
    }
  });
  window.addEventListener("blur", () => {
    i.free = false;
    i.cancel();
    draw();
  });
  window.addEventListener("error", (e) => {
    i.cancel();
    report(e.message);
  });
  if (location.search.includes("dev"))
    Object.assign(window, {
      stress: (n = 5000) => {
        const s = ws.current;
        s.include(kinds()[0]);
        s.commit({
          objects: Array.from({ length: n }, (_, j) => ({
            id: uuid(),
            type: "wall",
            position: { x: (j % 100) - 50, y: Math.floor(j / 100) - 25 },
            size: { width: 0.95, height: 0.95 },
            zIndex: j,
            colorOverride: null,
          })),
        });
        refresh();
      },
    });
  draw();
}
