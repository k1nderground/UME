import { useEffect, useState } from "react";
import {
  Download,
  Undo2,
  Redo2,
  Grid3x3,
  Magnet,
  Scan,
  Settings,
  Folder,
  Save,
} from "lucide-react";
import { Directory, Types, Inspector, Button } from "./Panels";
import { action, state, useApp, ws, prefs, refresh } from "./store";
import { t } from "./locale";
import { Modal } from "./Modal";
import { bind } from "./bind";
import "./theme.css";
const menus = {
  File: "New Open Directory CloseDir - Save As Export - Settings Exit",
  Window: "Types Inspector Projects Status - Layout Home Fit",
  Help: "Controls Guide Format GitHub About License",
};
function Header() {
  const [menu, open] = useState(""),
    s = ws.current,
    a = state().prefs;
  useEffect(() => {
    const clear = () => open("");
    window.addEventListener("mousedown", clear);
    window.addEventListener("keydown", clear);
    return () => {
      window.removeEventListener("mousedown", clear);
      window.removeEventListener("keydown", clear);
    };
  }, []);
  return (
    <header>
      <i />
      <b>UME</b>
      {Object.entries(menus).map(([id, list]) => (
        <div className="menu" key={id} onMouseDown={(e) => e.stopPropagation()}>
          <Button
            id={id}
            active={id === menu}
            click={() => open(id === menu ? "" : id)}
          />
          {id === menu && (
            <div className="drop">
              {list.split(" ").map((k, j) =>
                k === "-" ? (
                  <hr key={j} />
                ) : (
                  <button
                    key={k}
                    onClick={() => {
                      open("");
                      action(k);
                    }}
                  >
                    {a[k as keyof typeof a] === true ? "✓ " : ""}
                    {t(k)}
                    <kbd>{a.keys[k]}</kbd>
                  </button>
                ),
              )}
            </div>
          )}
        </div>
      ))}
      <em />
      {s.dirty && <b title={t("Modified")}>●</b>}
      <span>{s.p.project.name}</span>
      <Button id="Save">
        <Save />
      </Button>
      <button className="primary" onClick={() => action("Export")}>
        <Download />
        {t("Export")}
      </button>
    </header>
  );
}
function Split({ side }: { side: "left" | "right" | "bottom" }) {
  return (
    <div
      className={"split " + side}
      onPointerDown={(e) => {
        const a = state().prefs[side],
          x = e.clientX,
          y = e.clientY;
        function move(ev: PointerEvent) {
          const bottom = side === "bottom",
            d = bottom
              ? y - ev.clientY
              : (ev.clientX - x) * (side === "left" ? 1 : -1);
          prefs(
            {
              [side]: Math.max(
                bottom ? 90 : 190,
                Math.min(
                  bottom ? innerHeight * 0.45 : innerWidth * 0.33,
                  a + d,
                ),
              ),
            },
            false,
          );
        }
        window.addEventListener("pointermove", move);
        window.addEventListener(
          "pointerup",
          () => {
            window.removeEventListener("pointermove", move);
            prefs({});
          },
          { once: true },
        );
      }}
    />
  );
}
function View() {
  const s = ws.current,
    e = s.p.editor;
  useEffect(() => {
    void bind(document.getElementById("view")!).catch((err) =>
      alert(String(err)),
    );
  }, []);
  return (
    <div className="center">
      <nav>
        <Button id="Undo" disabled={!s.past.length}>
          <Undo2 />
        </Button>
        <Button id="Redo" disabled={!s.future.length}>
          <Redo2 />
        </Button>
        <em />
        <Button
          id="Grid"
          active={e.gridVisible}
          click={() => {
            s.commit({ editor: { ...e, gridVisible: !e.gridVisible } });
            refresh();
          }}
        >
          <Grid3x3 />
        </Button>
        <Button
          id="Snap"
          active={e.snapToGrid}
          click={() => {
            s.commit({ editor: { ...e, snapToGrid: !e.snapToGrid } });
            refresh();
          }}
        >
          <Magnet />
        </Button>
        <Button id="Fit">
          <Scan />
        </Button>
        <Button id="Settings">
          <Settings />
        </Button>
      </nav>
      <div id="view" />
    </div>
  );
}
export function App() {
  const { prefs: a, modal } = useApp(),
    s = ws.current,
    e = s.p.editor;
  return (
    <div
      className={"app " + a.Theme}
      style={{ "--accent": a.Accent } as React.CSSProperties}
    >
      <Header />
      <main
        style={{
          gridTemplateColumns:
            (a.Types ? "min(" + a.left + "px,33vw) 4px " : "") +
            "minmax(0,1fr)" +
            (a.Inspector ? " 4px min(" + a.right + "px,33vw)" : ""),
        }}
      >
        {a.Types && (
          <>
            <Types />
            <Split side="left" />
          </>
        )}
        <View />
        {a.Inspector && (
          <>
            <Split side="right" />
            <Inspector />
          </>
        )}
      </main>
      {a.Projects && (
        <>
          <Split side="bottom" />
          <div style={{ height: "min(" + a.bottom + "px,45vh)" }}>
            <Directory />
          </div>
        </>
      )}
      {a.Status && (
        <footer>
          <Button id="Projects" active={a.Projects}>
            <Folder />
          </Button>
          <span id="cursor" />
          <em />
          {t("Objects")} {s.p.objects.length} <Magnet />
          {e.snapToGrid ? "✓" : "×"} {Math.round(e.camera.zoom * 100)}%{" "}
          <b>{t(s.dirty ? "Modified" : "Saved")}</b>
        </footer>
      )}
      {modal && <Modal />}
    </div>
  );
}
