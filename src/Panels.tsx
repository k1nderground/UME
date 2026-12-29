import { useState, type ReactNode } from "react";
import {
  Plus,
  Pencil,
  MousePointer2,
  Boxes,
  SlidersHorizontal,
  Copy,
  FileBox,
  RefreshCw,
  FolderOpen,
  X,
  RotateCcw,
} from "lucide-react";
import {
  input,
  action,
  state,
  ws,
  refresh,
  kinds,
  set,
  find,
  switchFile,
  report,
} from "./store";
import { label, t } from "./locale";
import { glyphs } from "./editor/draw";
import type { Kind, Block, Project } from "./model";
export function Badge({ kind: k }: { kind: Kind }) {
  return (
    <svg
      width="26"
      height="24"
      viewBox="0 0 32 32"
      style={{ background: k.color, borderRadius: 3 }}
    >
      <path
        d={glyphs[k.pattern] || ""}
        stroke="white"
        strokeWidth="2"
        fill="none"
      />
    </svg>
  );
}
export function Button({
  id,
  children,
  click,
  active,
  disabled,
}: {
  id: string;
  children?: ReactNode;
  click?: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  const key = displayKey(state().prefs.keys[id]);
  return (
    <button
      disabled={disabled}
      className={active ? "active" : ""}
      title={t(id) + (key ? "  " + key : "")}
      onClick={click ?? (() => action(id))}
    >
      {children || t(id)}
    </button>
  );
}
export function Search({ change }: { change: (s: string) => void }) {
  return (
    <input
      type="search"
      placeholder={t("Search") + "…"}
      onChange={(e) => change(e.target.value.toLowerCase())}
    />
  );
}
function missing() {
  return ws.current.p.typeReferences
    .filter((k) => !kinds().some((v) => v.id === k.id))
    .map((k) => ({ ...k, color: "#80848d", pattern: "" }));
}
export function Types() {
  const [q, query] = useState(""),
    e = ws.current.p.editor,
    a = state().prefs;
  return (
    <aside>
      <h3>
        <Boxes />
        {t("Types")}
      </h3>
      <Search change={query} />
      <Button id="Select" active={e.activeTool === "select"}>
        <MousePointer2 />
        {t("Select")}
        <kbd>{a.keys.Select}</kbd>
      </Button>
      <div className="scroll">
        {[kinds(), missing()].map((group, i) => (
          <div key={i}>
            {!!i && !!group.length && <h4>{t("Missing")}</h4>}
            {group
              .filter((k) => label(k).toLowerCase().includes(q))
              .map((k) => (
                <div className="type" key={k.id}>
                  <button
                    title={label(k) + " · " + k.id}
                    className={
                      e.activeTool === "create" && e.activeTypeId === k.id
                        ? "active"
                        : ""
                    }
                    onClick={() => {
                      input.cancel();
                      ws.current.tool(k);
                      refresh();
                    }}
                  >
                    <Badge kind={k} />
                    <span>{label(k)}</span>
                    <kbd>{displayKey(a.keys[k.id])}</kbd>
                  </button>
                  {!k.builtin && (
                    <Button
                      id={i ? "Restore" : "Edit"}
                      click={() => set({ modal: "Edit", edit: k })}
                    >
                      {i ? <RotateCcw /> : <Pencil />}
                    </Button>
                  )}
                </div>
              ))}
          </div>
        ))}
      </div>
      <Button id="Add">
        <Plus />
        {t("Add")}
      </Button>
    </aside>
  );
}
export function Row({ id, children }: { id: string; children: ReactNode }) {
  return (
    <label>
      <span>{t(id)}</span>
      {children}
    </label>
  );
}
export function Field({
  value,
  commit,
  color = false,
}: {
  value: string | number;
  commit: (value: string) => void;
  color?: boolean;
}) {
  return (
    <input
      key={value}
      defaultValue={value}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.currentTarget.value = String(value);
        if (["Enter", "Escape"].includes(e.key)) e.currentTarget.blur();
      }}
      onBlur={(e) => {
        const v = e.target.value.trim();
        if (v === String(value)) return;
        if (
          !v ||
          (color && !/^#[a-f0-9]{6}$/i.test(v)) ||
          (typeof value === "number" && !Number.isFinite(+v))
        ) {
          e.target.value = String(value);
          report(v);
          return;
        }
        e.target.value = String(value);
        commit(v);
      }}
    />
  );
}
export function Color({
  value,
  change,
}: {
  value: string;
  change: (v: string) => void;
}) {
  return (
    <div className="color">
      <input
        type="color"
        value={value}
        onChange={(e) => change(e.target.value)}
      />
      <Field value={value} color commit={change} />
    </div>
  );
}
export function Mode({
  value,
  change,
}: {
  value: string;
  change: (v: "side" | "top") => void;
}) {
  return (
    <Row id="Mode">
      <select
        value={value}
        onChange={(e) => change(e.target.value as "side" | "top")}
      >
        <option value="side">{t("side")}</option>
        <option value="top">{t("top")}</option>
      </select>
    </Row>
  );
}
export function Inspector() {
  const s = ws.current,
    p = s.p,
    e = p.editor,
    o = s.selected,
    all = [...kinds(), ...missing()],
    k = all.find((a) => a.id === o?.type);
  function edit(v: Partial<Block>) {
    s.put(
      { ...o!, ...v },
      all.find((a) => a.id === v.type),
    );
    refresh();
  }
  function project(v: Partial<Project["project"]>) {
    s.commit({ project: { ...p.project, ...v } });
    refresh();
  }
  function editor(v: Partial<Project["editor"]>) {
    s.commit({ editor: { ...e, ...v } });
    refresh();
  }
  return (
    <aside>
      <h3>
        <SlidersHorizontal />
        {t("Inspector")}
      </h3>
      <div className="scroll" key={o?.id ?? p.projectId}>
        {o && k ? (
          <>
            <h4>{t("General")}</h4>
            <div className="line">
              <Badge kind={k} />
              <strong>{label(k)}</strong>
            </div>
            {!k.pattern && <p>{t("Unknown")}</p>}
            <div className="line">
              <input readOnly value={o.id} />
              <Button
                id="Copy"
                click={() => void navigator.clipboard.writeText(o.id)}
              >
                <Copy />
              </Button>
            </div>
            <Row id="Type">
              <select
                value={o.type}
                onChange={(ev) => edit({ type: ev.target.value })}
              >
                {all.map((a) => (
                  <option key={a.id} value={a.id}>
                    {label(a)}
                  </option>
                ))}
              </select>
            </Row>
            <h4>{t("Transform")}</h4>
            {(["x", "y", "width", "height"] as const).map((f) => {
              const pos = f === "x" || f === "y";
              return (
                <Row
                  id={
                    pos ? f.toUpperCase() : f === "width" ? "Width" : "Height"
                  }
                  key={f}
                >
                  <Field
                    value={pos ? o.position[f] : o.size[f]}
                    commit={(v) => {
                      if (!pos && +v <= 0) return report(v);
                      edit(
                        pos
                          ? { position: { ...o.position, [f]: +v } }
                          : { size: { ...o.size, [f]: +v } },
                      );
                    }}
                  />
                </Row>
              );
            })}
            <h4>{t("Appearance")}</h4>
            <Row id="Default">
              <input
                type="checkbox"
                checked={!o.colorOverride}
                onChange={() =>
                  edit({ colorOverride: o.colorOverride ? null : k.color })
                }
              />
            </Row>
            <Row id="Color">
              <Color
                value={o.colorOverride || k.color}
                change={(colorOverride) => edit({ colorOverride })}
              />
            </Row>
            <Button id="Reset" click={() => edit({ colorOverride: null })} />
            <h4>{t("Actions")}</h4>
            {["Duplicate", "Front", "Back", "Delete"].map((id) => (
              <Button id={id} key={id} />
            ))}
          </>
        ) : (
          <>
            <h4>{t("Project")}</h4>
            <Row id="Name">
              <Field
                value={p.project.name}
                commit={(name) => project({ name })}
              />
            </Row>
            <Mode
              value={p.project.viewMode}
              change={(viewMode) => project({ viewMode })}
            />
            <Row id="Objects">{p.objects.length}</Row>
            <h4>{t("Workspace")}</h4>
            <Row id="Background">
              <Color
                value={e.backgroundColor}
                change={(backgroundColor) => editor({ backgroundColor })}
              />
            </Row>
            <Row id="Grid">
              <input
                type="checkbox"
                checked={e.gridVisible}
                onChange={() => editor({ gridVisible: !e.gridVisible })}
              />
            </Row>
            <Row id="Snap">
              <input
                type="checkbox"
                checked={e.snapToGrid}
                onChange={() => editor({ snapToGrid: !e.snapToGrid })}
              />
            </Row>
            <Row id="GridColor">
              <Color
                value={e.gridColor}
                change={(gridColor) => editor({ gridColor })}
              />
            </Row>
            <h4>{t("File")}</h4>
            <p>{s.path || "—"}</p>
            <h4>JSON</h4>
            <p>{s.path.replace(/\.ume$/i, ".json") || "—"}</p>
          </>
        )}
      </div>
    </aside>
  );
}
export function Directory() {
  const {
      listing: { dir, files },
    } = state(),
    [q, query] = useState("");
  const rows = [
    ...files,
    ...ws.list
      .filter((s) => !s.path || !files.some((f) => find(f.path) === s))
      .map((s) => ({ path: s.path, json: undefined })),
  ];
  return (
    <section>
      <div className="line">
        <strong>{t("Projects")}</strong>
        <span title={dir}>{dir}</span>
        <Search change={query} />
        <Button id="Directory">
          <FolderOpen />
        </Button>
        {dir && (
          <>
            <Button id="Refresh">
              <RefreshCw />
            </Button>
            <Button id="Show">
              <FileBox />
            </Button>
            <Button id="CloseDir">
              <X />
            </Button>
          </>
        )}
      </div>
      <div className="files">
        {rows.map(({ path, json }) => {
          const s = path ? find(path) : ws.list.find((a) => !a.path),
            name = path.split(/[\\/]/).pop() || s?.p.project.name || "";
          return (
            name.toLowerCase().includes(q) && (
              <button
                key={path}
                title={path}
                className={s === ws.current ? "active" : ""}
                onClick={() =>
                  s
                    ? (input.cancel(), ws.switch(s), refresh())
                    : void switchFile(path)
                }
              >
                <FileBox />
                {name}
                {json !== undefined && (
                  <b title={t(json ? "Exists" : "Absent")}>
                    {json ? "✓" : "×"}
                  </b>
                )}
                {s && <b title={t("Loaded")}>◉</b>}
                {s?.dirty && <b title={t("Modified")}>●</b>}
              </button>
            )
          );
        })}
      </div>
    </section>
  );
}

import { displayKey } from "./keys";
