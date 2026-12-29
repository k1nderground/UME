import { useState, useEffect } from "react";
import { RotateCcw, X } from "lucide-react";
import { version } from "../package.json";
import license from "../LICENSE?raw";
import { Badge, Button, Row, Color, Mode } from "./Panels";
import { state, set, newProject, prefs, initial, kinds, ws } from "./store";
import { t, label } from "./locale";
import { builtins, uuid, game, fresh } from "./model";
import { defaults, conflicts, chord, context } from "./keys";
const close = () => set({ modal: "" });
function Settings() {
  const a = state().prefs,
    [tab, tabSet] = useState(
      state().modal === "Controls" ? "Controls" : "General",
    ),
    [waiting, wait] = useState("");
  function assign(k: string, v: string) {
    const keys = { ...a.keys },
      others = conflicts(keys, k, v);
    if (
      others.length &&
      !confirm(t("Conflict") + " " + others.map(t).join(", ") + "?")
    )
      return;
    others.forEach((id) => (keys[id] = ""));
    keys[k] = v;
    prefs({ keys });
  }
  useEffect(() => {
    if (!waiting) return;
    function capture(e: KeyboardEvent) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (/^(Control|Meta|Alt)(Left|Right)$/.test(e.code)) return;
      if (e.code.startsWith("Shift") && waiting !== "Free") return;
      if (e.code !== "Escape" || waiting === "Cancel")
        assign(waiting, chord(e));
      wait("");
    }
    window.addEventListener("keydown", capture, true);
    return () => window.removeEventListener("keydown", capture, true);
  });
  return (
    <>
      <nav>
        {["General", "Appearance", "Controls", "Workspace"].map((k) => (
          <Button
            id={k}
            key={k}
            active={k === tab}
            click={() => {
              tabSet(k);
              wait("");
            }}
          />
        ))}
      </nav>
      {tab === "General" ? (
        <>
          <Row id="Language">
            <select
              value={a.Language}
              onChange={(e) => prefs({ Language: e.target.value })}
            >
              <option value="ru">Русский</option>
              <option value="en">English</option>
            </select>
          </Row>
          <Row id="Last">
            <input
              type="checkbox"
              checked={a.Last}
              onChange={() => prefs({ Last: !a.Last })}
            />
          </Row>
          <Button
            id="Reset"
            click={() => prefs({ ...initial, custom: a.custom })}
          />
        </>
      ) : tab === "Appearance" ? (
        <>
          <Row id="Theme">
            <select
              value={a.Theme}
              onChange={(e) => prefs({ Theme: e.target.value })}
            >
              {["dark", "light", "system"].map((k) => (
                <option key={k} value={k}>
                  {t(k)}
                </option>
              ))}
            </select>
          </Row>
          <Row id="Accent">
            <Color value={a.Accent} change={(Accent) => prefs({ Accent })} />
          </Row>
        </>
      ) : tab === "Workspace" ? (
        <>
          {(["Zoom", "Pan", "Handle"] as const).map((k) => (
            <Row key={k} id={k}>
              <div className="line">
                <input
                  type="range"
                  min={k === "Handle" ? 6 : 0.2}
                  max={k === "Handle" ? 18 : 3}
                  step={k === "Handle" ? 1 : 0.1}
                  value={a[k]}
                  onChange={(e) => prefs({ [k]: +e.target.value })}
                />
                {a[k]}
              </div>
            </Row>
          ))}
          {(["Coords", "Labels", "Patterns"] as const).map((k) => (
            <Row key={k} id={k}>
              <input
                type="checkbox"
                checked={a[k]}
                onChange={() => prefs({ [k]: !a[k] })}
              />
            </Row>
          ))}
        </>
      ) : (
        <>
          <Button id="Reset" click={() => prefs({ keys: defaults })} />
          {["global", "workspace", "transform"].map((group) => (
            <div key={group}>
              <h4>{t(group)}</h4>
              {[...Object.keys(defaults), ...a.custom.map((k) => k.id)]
                .filter((k) => context(k) === group)
                .map((k) => (
                  <div className="line shortcut" key={k}>
                    <span>
                      {a.custom.find((v) => v.id === k)?.name ?? t(k)}
                    </span>
                    <button onClick={() => wait(waiting === k ? "" : k)}>
                      {waiting === k
                        ? t("Press")
                        : displayKey(a.keys[k]) || "—"}
                    </button>
                    <Button
                      id="Reset"
                      click={() => assign(k, defaults[k] || "")}
                    >
                      <RotateCcw />
                    </Button>
                  </div>
                ))}
            </div>
          ))}
        </>
      )}
    </>
  );
}
function Form() {
  const { modal, edit, prefs: a } = state(),
    project = modal === "New";
  const [name, N] = useState(project ? t("Untitled") : edit?.name || ""),
    [mode, M] = useState<"side" | "top">("side"),
    [color, C] = useState(edit?.color || "#8a74cb"),
    [pattern, P] = useState(edit?.pattern || "wall"),
    [id] = useState(() => edit?.id ?? "custom:" + uuid());
  const custom = a.custom.filter((k) => k.id !== id),
    item = { name: name.trim(), color, pattern, id, builtin: false };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!item.name) return;
        if (project) void newProject(item.name, mode);
        else {
          prefs({ custom: [...custom, item] });
          ws.current.tool(item);
          close();
        }
      }}
    >
      <Row id="Name">
        <input
          required
          autoFocus
          value={name}
          onChange={(e) => N(e.target.value)}
        />
      </Row>
      {project ? (
        <Mode value={mode} change={M} />
      ) : (
        <>
          <p>{id}</p>
          <Row id="Color">
            <Color value={color} change={C} />
          </Row>
          <Row id="Pattern">
            <select value={pattern} onChange={(e) => P(e.target.value)}>
              {builtins.map((k) => (
                <option key={k.id} value={k.id}>
                  {label(k)}
                </option>
              ))}
            </select>
          </Row>
          <div className="line">
            <Badge kind={item} />
            {name}
          </div>
        </>
      )}
      <div className="line end">
        {kinds().some((k) => k.id === id) && (
          <button
            type="button"
            onClick={() => {
              if (confirm(t("Remove"))) {
                const keys = { ...a.keys };
                delete keys[id];
                prefs({ custom, keys });
                close();
              }
            }}
          >
            {t("Delete")}
          </button>
        )}
        <button type="button" onClick={close}>
          {t("Cancel")}
        </button>
        <button className="primary">{t(edit ? "Save" : "Create")}</button>
      </div>
    </form>
  );
}
export function Modal() {
  const m = state().modal;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <div className="shade">
      <article role="dialog">
        <h3>
          {t(m)}
          <Button id="Close" click={close}>
            <X />
          </Button>
        </h3>
        {["Settings", "Controls"].includes(m) ? (
          <Settings />
        ) : ["Add", "Edit", "New"].includes(m) ? (
          <Form />
        ) : (
          <pre>
            {m === "License"
              ? license
              : m === "Format"
                ? t("Map") + "\n" + JSON.stringify(game(fresh()), null, 2)
                : m === "Guide"
                  ? t("Hint")
                  : "UME — Universal Map Editor " + version + "\n" + t("Info")}
          </pre>
        )}
      </article>
    </div>
  );
}

import { displayKey } from "./keys";
