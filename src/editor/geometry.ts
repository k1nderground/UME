import type { Block, Project } from "../model";
export type Point = Block["position"];
export type Camera = Project["editor"]["camera"];
export const scale = (c: Camera) => 40 * c.zoom;
export const screen = (p: Point, c: Camera) => ({
  x: (p.x - c.x) * scale(c),
  y: (c.y - p.y) * scale(c),
});
export const world = (p: Point, c: Camera) => ({
  x: c.x + p.x / scale(c),
  y: c.y - p.y / scale(c),
});
export const snap = (v: number, grid: boolean) =>
  grid ? Math.round(v) : +v.toFixed(6);
export function create(a: Point, b: Point, grid: boolean) {
  function span(u: number, v: number) {
    if (grid) {
      u = Math.floor(u);
      v = Math.floor(v);
    }
    return [
      snap(Math.min(u, v), grid),
      grid
        ? Math.abs(u - v) + 1
        : u === v
          ? 1
          : Math.max(0.01, snap(Math.abs(u - v), false)),
    ];
  }
  const [x, width] = span(a.x, b.x),
    [y, height] = span(a.y, b.y);
  return { position: { x, y }, size: { width, height } };
}
export function transform(
  o: Block,
  mode: string,
  axis: string,
  d: Point,
  grid: boolean,
) {
  function dim(key: string, start: number, length: number, delta: number) {
    if (axis && axis !== key) return [start, length];
    const min = grid ? 1 : 0.01,
      r = (v: number) => snap(v, grid);
    if (mode === "move") return [r(start + delta), length];
    if (mode === "scale") {
      const size = Math.max(
        min,
        r(length * Math.exp((axis === "y" ? d.y : d.x) * 0.15)),
      );
      return [start + (length - size) / 2, size];
    }
    const end = start + length;
    if (mode.includes(key + "-")) {
      const size = Math.max(min, end - r(start + delta));
      return [end - size, size];
    }
    if (mode.includes(key + "+"))
      return [start, Math.max(min, r(end + delta) - start)];
    return [start, length];
  }
  const [x, width] = dim("x", o.position.x, o.size.width, d.x),
    [y, height] = dim("y", o.position.y, o.size.height, d.y);
  return { ...o, position: { x, y }, size: { width, height } };
}
export function handles(o: Block, c: Camera, h: number) {
  const a = screen(o.position, c),
    w = o.size.width * scale(c),
    v = o.size.height * scale(c);
  const x = a.x + w / 2,
    y = a.y - v / 2,
    points = [{ x, y, mode: "move", axis: "" }];
  for (const i of [-1, 0, 1])
    for (const j of [-1, 0, 1])
      if (i || j)
        points.push({
          x: x + i * Math.max(h * 1.6, w / 2),
          y: y - j * Math.max(h * 1.6, v / 2),
          axis: "",
          mode:
            (i ? "x" + (i > 0 ? "+" : "-") : "") +
            (j ? "y" + (j > 0 ? "+" : "-") : ""),
        });
  for (const axis of ["x", "y"]) {
    const l =
      Math.abs((axis === "x" ? w : v) / 2 - h * 5) < h * 1.5 ? h * 7 : h * 5;
    points.push({
      x: x + (axis === "x" ? l : 0),
      y: y - (axis === "y" ? l : 0),
      mode: "move",
      axis,
    });
  }
  return points;
}
