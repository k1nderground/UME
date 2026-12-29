import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  game,
  json,
  parse,
  uuid,
  builtins,
  bounds,
  type Block,
} from "../src/model";
import { create, world, screen, transform, snap } from "../src/editor/geometry";
import { Input } from "../src/editor/input";
import { Session, Workspace, resolveDirty } from "../src/session";
import { typing, conflicts, defaults } from "../src/keys";
const a = { x: 0, y: 0 };
function block(): Block {
  return {
    id: uuid(),
    type: "wall",
    position: a,
    size: { width: 4, height: 2 },
    colorOverride: null,
    zIndex: 0,
  };
}
function active() {
  const s = new Session();
  s.put(block());
  return { s, i: new Input(() => s) };
}
test("camera inverse and cursor anchor", () => {
  const { i } = active();
  i.pos = { x: -250, y: 180 };
  const p = i.cursor;
  i.zoom(Math.log(2));
  assert.deepEqual(i.cursor, p);
  assert.deepEqual(world(screen(p, i.camera), i.camera), p);
});
test("single, snapped, free", () => {
  assert.equal(snap(-2.7, true), -3);
  assert.deepEqual(create(a, a, true).size, { width: 1, height: 1 });
  assert.deepEqual(create({ x: -0.2, y: 0.5 }, { x: 1.5, y: 2 }, false), {
    position: { x: -0.2, y: 0.5 },
    size: { width: 1.7, height: 1.5 },
  });
});
for (const x of [-2, 0, 2])
  for (const y of [-3, 0, 3])
    test("drag " + x + "," + y, () => {
      assert.deepEqual(create(a, { x, y }, true), {
        position: { x: Math.min(x, 0), y: Math.min(y, 0) },
        size: { width: Math.abs(x) + 1, height: Math.abs(y) + 1 },
      });
    });
test("move and center scale", () => {
  assert.deepEqual(
    transform(block(), "move", "x", { x: 2, y: 4 }, true).position,
    { x: 2, y: 0 },
  );
  const o = transform(block(), "scale", "y", { x: -12, y: 4 }, false);
  assert.equal(o.size.width, 4);
  assert.equal(o.position.y + o.size.height / 2, 1);
});
for (const mode of ["x-", "x+", "y-", "y+", "x-y+", "x+y-", "x-y-", "x+y+"])
  test("resize " + mode, () => {
    for (const grid of [true, false]) {
      const o = transform(
        block(),
        mode,
        "",
        {
          x: mode.includes("x-") ? 99 : -99,
          y: mode.includes("y-") ? 99 : -99,
        },
        grid,
      );
      assert.ok(o.size.width > 0 && o.size.height > 0);
      if (mode.includes("x-")) assert.equal(o.position.x + o.size.width, 4);
      if (mode.includes("y-")) assert.equal(o.position.y + o.size.height, 2);
      if (mode.includes("x+")) assert.equal(o.position.x, 0);
      if (mode.includes("y+")) assert.equal(o.position.y, 0);
    }
  });
test("undo, checkpoint, redo branch", () => {
  const { s } = active();
  s.saved = s.p;
  s.remove();
  assert.ok(s.dirty);
  s.history();
  assert.ok(!s.dirty);
  s.history(true);
  assert.ok(s.dirty);
  s.history();
  s.put(block());
  assert.equal(s.future.length, 0);
});
test("unknown types and bounds", () => {
  const s = new Session(),
    k = { name: "Lava", id: "custom:" + uuid(), builtin: false };
  s.put({ ...block(), position: { x: -0.5, y: -4 }, type: k.id }, k);
  const p = parse(json(s.p));
  assert.deepEqual(p, s.p);
  const out = game(p);
  assert.deepEqual(out.types, [k]);
  assert.equal(out.objects[0].x, -0.5);
  assert.ok(!("editor" in out));
  assert.deepEqual(out.bounds, { minX: -0.5, minY: -4, maxX: 3.5, maxY: -2 });
  assert.equal(bounds([]), null);
  const b = new Session();
  b.copy(s.selected!, k);
  assert.notEqual(s.selected!.id, b.selected!.id);
  assert.deepEqual(game(b.p).types, [k]);
});
test("invalid input", () => {
  const { s } = active(),
    p = s.p;
  for (const raw of [
    "{",
    "null",
    json({ ...p, formatVersion: 2 }),
    json({
      ...p,
      objects: [block(), block()].map((o) => ({ ...o, id: s.selected!.id })),
    }),
    json({ ...p, editor: { ...p.editor, gridColor: "red" } }),
    json({ ...p, objects: [{ ...block(), size: { width: 0, height: 1 } }] }),
    json({ ...p, editor: { ...p.editor, camera: { ...a, zoom: -1 } } }),
  ])
    assert.throws(() => parse(raw));
});
test("both mouse buttons suppress creation and deletion", () => {
  const { s, i } = active();
  s.tool(builtins[0]);
  i.pos = { x: 20, y: -20 };
  i.down(2, 2);
  i.down(0, 3);
  i.move(a);
  i.up(0, 2);
  i.up(2, 0);
  assert.equal(s.p.objects.length, 1);
  i.pos = { x: 350, y: 80 };
  i.down(0, 1);
  assert.ok(i.preview);
  i.down(2, 3);
  i.up(2, 1);
  i.up(0, 0);
  assert.equal(s.p.objects.length, 1);
});
test("escape cancels preview, right cancels G, shift toggles", () => {
  const { s, i } = active();
  s.tool(builtins[0]);
  i.pos = { x: 300, y: 0 };
  i.down(0, 1);
  i.key("Cancel");
  i.up(0, 0);
  assert.equal(s.p.objects.length, 1);
  i.key("Move");
  i.move({ x: 311, y: 60 });
  assert.equal(i.preview?.position.x, 0);
  i.free = true;
  i.update();
  assert.equal(i.preview?.position.x, 0.275);
  i.down(2, 2);
  i.up(2, 0);
  assert.deepEqual(s.selected?.position, a);
  assert.equal(s.past.length, 1);
});
test("inspector and shortcuts", () => {
  assert.equal(typing("INPUT"), true);
  assert.deepEqual(conflicts(defaults, "Save", "Ctrl+C"), ["Copy"]);
  assert.deepEqual(conflicts(defaults, "Move", "X"), []);
});
test("session switch cancels gesture and preserves edits", () => {
  const ws = new Workspace(),
    s = ws.current,
    i = new Input(() => ws.current);
  s.put(block());
  i.key("Scale");
  i.move({ x: 100, y: 0 });
  i.cancel();
  ws.switch(new Session());
  assert.equal(i.preview, undefined);
  assert.equal(ws.current.dirty, false);
  ws.switch(s);
  assert.equal(s.dirty, true);
  assert.equal(s.selected?.size.width, 4);
});
test("multi-close cancel keeps discarded changes, failed save aborts", async () => {
  const list = [active().s, active().s];
  let index = 0;
  assert.equal(
    await resolveDirty(
      list,
      async () => ++index,
      async () => true,
    ),
    false,
  );
  assert.ok(list.every((s) => s.dirty));
  assert.equal(
    await resolveDirty(
      list,
      async () => 0,
      async () => false,
    ),
    false,
  );
  assert.equal(
    await resolveDirty(
      list,
      async () => 0,
      async (s) => {
        s.saved = s.p;
        return true;
      },
    ),
    true,
  );
});
for (const file of ["side-view", "top-down"])
  test(file, () => {
    const read = (ext: string) =>
      readFileSync("examples/" + file + "." + ext, "utf8");
    assert.deepEqual(game(parse(read("ume"))), JSON.parse(read("json")));
  });
test("right drag back to origin must not delete", () => {
  const { s, i } = active();
  i.pos = { x: 22, y: -12 };
  i.down(2, 2);
  i.move({ x: 105, y: -20 });
  i.move({ x: 22, y: -12 });
  i.up(2, 0);
  assert.equal(s.p.objects.length, 1);
  i.down(2, 2);
  i.up(2, 0);
  assert.equal(s.p.objects.length, 0);
});
test("partial pan release stops camera without selection", () => {
  const { i, s } = active();
  i.down(0, 1);
  i.down(2, 3);
  i.move({ x: 80, y: 0 });
  i.up(2, 1);
  i.move({ x: 100, y: 0 });
  i.up(0, 0);
  assert.equal(i.camera.x, -2);
  assert.ok(s.selected);
});
test("unchanged inspector or transform preserves checkpoint", () => {
  const { s } = active();
  s.saved = s.p;
  s.put({ ...s.selected!, position: { ...a } });
  assert.ok(!s.dirty);
  assert.equal(s.past.length, 1);
});
