import { bounds, uuid, type Block } from "../model";
import {
  create,
  world,
  scale,
  handles,
  transform,
  type Point,
} from "./geometry";
import type { Session } from "../session";
export class Input {
  mode = "";
  axis = "";
  keyboard = false;
  free = false;
  inside = false;
  pos = { x: 0, y: 0 };
  start = this.pos;
  origin = this.pos;
  original?: Block;
  preview?: Block;
  target?: string;
  constructor(public session: () => Session) {}
  get e() {
    return this.session().p.editor;
  }
  get camera() {
    return this.e.camera;
  }
  get cursor() {
    return world(this.pos, this.camera);
  }
  get grid() {
    return this.e.snapToGrid && !this.free;
  }
  cancel() {
    this.preview = this.original = undefined;
    this.target = undefined;
    this.mode = this.axis = "";
    this.keyboard = false;
  }
  hit() {
    const { x, y } = this.cursor;
    return this.session()
      .p.objects.filter(
        ({ position: p, size: s }) =>
          x >= p.x && x < p.x + s.width && y >= p.y && y < p.y + s.height,
      )
      .reverse();
  }
  begin(mode: string, axis = "", keyboard = true) {
    const o = this.session().selected;
    if (!o) return;
    this.cancel();
    this.original = o;
    this.start = this.cursor;
    this.mode = mode;
    this.axis = axis;
    this.keyboard = keyboard;
  }
  update() {
    const a = this.start,
      b = this.cursor,
      s = this.session();
    if (
      this.mode === "create" ||
      (!this.mode &&
        this.inside &&
        this.e.activeTool === "create" &&
        !this.hit().length)
    ) {
      this.preview = {
        id: this.preview?.id ?? uuid(),
        type: this.e.activeTypeId,
        ...create(this.mode ? a : b, b, this.grid),
        colorOverride: null,
        zIndex: s.front,
      };
    } else if (this.original)
      this.preview = transform(
        this.original,
        this.mode,
        this.axis,
        { x: b.x - a.x, y: b.y - a.y },
        this.grid,
      );
    else this.preview = undefined;
  }
  down(button: number, buttons: number, alt = false, ctrl = false, h = 9) {
    if ((buttons & 3) === 3 || buttons & 4) {
      this.cancel();
      this.mode = "pan";
      return;
    }
    if (this.mode === "pan" || this.mode === "release") return;
    if (this.keyboard) {
      if (button === 2) this.cancel();
      return;
    }
    this.cancel();
    this.origin = this.pos;
    this.start = this.cursor;
    const s = this.session(),
      hits = this.hit(),
      o = s.selected;
    if (button === 2) {
      this.mode = "delete";
      this.target = hits[0]?.id;
      return;
    }
    const force = ctrl && this.e.activeTool === "create";
    if (o && !alt && !force) {
      const pts = handles(o, this.camera, h),
        m = pts[0];
      const point =
        pts.find(
          ({ x, y }) => Math.hypot(x - this.pos.x, y - this.pos.y) < h * 0.78,
        ) ??
        pts.find(
          ({ x, y, axis }) =>
            axis &&
            this.pos.x >= m.x - h / 2 &&
            this.pos.x <= x + h / 2 &&
            this.pos.y <= m.y + h / 2 &&
            this.pos.y >= y - h / 2,
        );
      if (point) {
        this.begin(point.mode, point.axis, false);
        return;
      }
    }
    if (hits.length && !force) {
      this.mode = "select";
      this.target = hits[alt ? (hits.indexOf(o!) + 1) % hits.length : 0].id;
    } else if (this.e.activeTool === "create") {
      this.mode = "create";
      this.update();
    } else this.mode = "select";
  }
  move(p: Point, speed = 1) {
    if (
      this.mode === "delete" &&
      Math.hypot(p.x - this.origin.x, p.y - this.origin.y) >= 5
    )
      this.target = undefined;
    if (this.mode === "pan") {
      const k = speed / scale(this.camera);
      this.camera.x -= (p.x - this.pos.x) * k;
      this.camera.y += (p.y - this.pos.y) * k;
    }
    this.pos = p;
    this.update();
  }
  up(button: number, buttons: number) {
    if (this.mode === "pan" && (buttons & 3) === 3) return;
    if (this.mode === "pan" && buttons) {
      this.mode = "release";
      return;
    }
    if (this.mode === "release" && buttons) return;
    const s = this.session();
    if (
      this.mode === "delete" &&
      button === 2 &&
      this.target &&
      this.hit()[0]?.id === this.target &&
      Math.hypot(this.pos.x - this.origin.x, this.pos.y - this.origin.y) < 5
    )
      s.remove(this.target);
    if (this.mode === "select") s.select(this.target ?? null);
    if (
      this.mode &&
      button === 0 &&
      this.preview &&
      (this.mode === "create" || this.original)
    )
      s.put(this.preview);
    this.cancel();
  }
  zoom(delta: number) {
    if (this.mode) return;
    const a = this.cursor,
      c = this.camera;
    c.zoom = Math.min(64, Math.max(0.01, c.zoom * Math.exp(delta)));
    c.x += a.x - this.cursor.x;
    c.y += a.y - this.cursor.y;
    this.update();
  }
  focus(items: Block[], w: number, h: number) {
    const b = bounds(items);
    Object.assign(
      this.camera,
      b
        ? {
            x: (b.minX + b.maxX) / 2,
            y: (b.minY + b.maxY) / 2,
            zoom: Math.min(
              4,
              Math.max(
                0.01,
                Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY)) / 52,
              ),
            ),
          }
        : { x: 0, y: 0, zoom: 1 },
    );
  }
  key(k: string) {
    if (k === "Cancel") {
      if (this.mode) this.cancel();
      else this.session().select(null);
      return true;
    }
    if (this.keyboard) {
      if (k === "X" || k === "Y") {
        this.axis = this.axis === k.toLowerCase() ? "" : k.toLowerCase();
        this.update();
      }
      if (k === "Confirm") this.up(0, 0);
      return true;
    }
    if (this.mode) return true;
    if (k === "Move" || k === "Scale") {
      this.begin(k.toLowerCase());
      return true;
    }
    return false;
  }
}
