import "pixi.js/unsafe-eval";
import {
  Application,
  Graphics,
  Texture,
  Sprite,
  TilingSprite,
  Text,
  Container,
} from "pixi.js";
import { handles, scale, screen } from "./geometry";
import type { Project, Block, Kind } from "../model";
export const glyphs: Record<string, string> = {
  wall: "M0 0H32M0 16H32M8 0V16M24 16V32",
  floor: "M1 1H31V31H1Z M5 7L7 5M24 27L27 24",
  ceiling: "M0 5H32M0 16H32M0 27H32",
  door: "M6 29V4H26V29M10 28V8H22V28ZM16 18H20",
  passage: "M1 16H5M8 16H12M15 16H28M20 8L28 16L20 24",
  chest: "M4 26V11Q4 6 9 6H23Q28 6 28 11V26ZM4 15H28M14 15V20H18V15",
  enemy:
    "M10 27V23C-1 20 3 4 16 4S33 20 22 23V27ZM14 24V28M18 24V28 M9 15H13V18H9ZM19 15H23V18H19Z",
  trap: "M0 26L8 7L16 26L24 7L32 26Z",
  destructible: "M0 0L14 12L9 16L22 18L15 23L32 32M14 12L21 6L20 0",
  decoration:
    "M16 28V13M16 22Q3 22 4 8Q16 10 16 22M16 16Q16 4 28 4Q28 16 16 16",
};
const tiles = new Map<string, Texture>();
function tile(id: string) {
  if (!tiles.has(id)) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d")!;
    ctx.scale(2, 2);
    ctx.strokeStyle = "white";
    ctx.lineWidth = 2;
    ctx.stroke(new Path2D(glyphs[id]));
    tiles.set(id, Texture.from(c));
  }
  return tiles.get(id)!;
}
export type Frame = {
  p: Project;
  kinds: Kind[];
  preview?: Block;
  patterns: boolean;
  labels: boolean;
  handle: number;
  axis?: string;
};
export async function viewport(host: HTMLElement, get: () => Frame) {
  const app = new Application();
  await app.init({
    autoStart: false,
    antialias: true,
    resolution: devicePixelRatio,
    autoDensity: true,
    preference: "webgl",
  });
  host.append(app.canvas);
  const grid = new Graphics(),
    layer = new Container(),
    overlay = new Graphics();
  app.stage.addChild(grid, layer, overlay);
  let pending = 0;
  // Slots follow paint order. Keep GPU resources while the same project is active.
  const pool: {
    group: Container;
    bg: Sprite;
    icon?: TilingSprite;
    text?: Text;
  }[] = [];
  function allocate() {
    const group = layer.addChild(new Container());
    const slot = { group, bg: group.addChild(new Sprite(Texture.WHITE)) };
    pool.push(slot);
    return slot;
  }
  let lastFrame: Frame | undefined,
    lastCamera = "",
    lastSize = "";
  function draw() {
    pending = 0;
    const W = host.clientWidth,
      H = host.clientHeight;
    if (!W || !H) return;
    if (W !== app.screen.width || H !== app.screen.height)
      app.renderer.resize(W, H);
    const { p, kinds, preview, patterns, labels, handle, axis } = get(),
      e = p.editor,
      c = e.camera,
      u = scale(c);
    const cameraKey = JSON.stringify(c),
      sizeKey = W + "x" + H;
    if (
      lastFrame?.p === p &&
      lastFrame.preview === preview &&
      lastFrame.axis === axis &&
      lastFrame.handle === handle &&
      lastFrame.patterns === patterns &&
      lastFrame.labels === labels &&
      cameraKey === lastCamera &&
      sizeKey === lastSize &&
      JSON.stringify(kinds) === JSON.stringify(lastFrame.kinds)
    )
      return;
    if (lastFrame?.p.projectId !== p.projectId) {
      for (const slot of pool) slot.group.destroy({ children: true });
      pool.length = 0;
    }
    let used = 0;
    lastCamera = cameraKey;
    lastSize = sizeKey;
    lastFrame = { p, kinds, preview, patterns, labels, handle, axis };
    app.renderer.background.color = e.backgroundColor;
    app.stage.position.set(W / 2, H / 2);
    grid.clear();
    overlay.clear();

    if (e.gridVisible)
      for (const vertical of [true, false]) {
        const center = vertical ? c.x : c.y,
          r = (vertical ? W : H) / 2 / u,
          step = u < 1 ? 100 : u < 7 ? 10 : 1;
        for (let j = 0; j <= (2 * r) / step + 1; j++) {
          const i = (Math.ceil((center - r) / step) + j) * step,
            d = Math.round((i - center) * u) * (vertical ? 1 : -1) + 0.5;
          if (vertical) grid.moveTo(d, -H / 2).lineTo(d, H / 2);
          else grid.moveTo(-W / 2, d).lineTo(W / 2, d);
          grid.stroke({
            width: i % 10 ? 1 : 1.6,
            color: i ? e.gridColor : vertical ? "#4b9178" : "#b55966",
            alpha: i % 10 ? 0.72 : 1,
          });
        }
      }
    const registry = new Map(kinds.map((k) => [k.id, k]));
    let selected: Block | undefined;
    function paint(o: Block, ghost = false) {
      const { x, y: bottom } = screen(o.position, c),
        w = o.size.width * u,
        h = o.size.height * u,
        y = bottom - h;
      if (x > W / 2 || bottom < -H / 2 || x + w < -W / 2 || y > H / 2) return;
      const kind = registry.get(o.type),
        col = kind ? o.colorOverride || kind.color : "#80848d";
      if (!pool[used]) allocate();
      const slot = pool[used++],
        { bg, group } = slot;
      group.visible = true;
      if (slot.icon) slot.icon.visible = false;
      if (slot.text) slot.text.visible = false;
      bg.position.set(x, y);
      bg.width = w;
      bg.height = h;
      bg.tint = col;
      bg.alpha = ghost ? 0.45 : 0.96;

      if (kind && patterns && Math.min(w, h) > 10 && glyphs[kind.pattern]) {
        const repeat = [
          "wall",
          "floor",
          "ceiling",
          "trap",
          "destructible",
          "decoration",
          "passage",
        ].includes(kind.pattern);
        const size = Math.min(w, h, Math.max(16, Math.min(96, u)));
        const icon = (slot.icon ??= group.addChildAt(
          new TilingSprite({ texture: tile(kind.pattern) }),
          1,
        ));
        icon.visible = true;
        icon.texture = tile(kind.pattern);
        icon.width = repeat ? w : size;
        icon.height = repeat ? h : size;
        icon.position.set(x + (w - icon.width) / 2, y + (h - icon.height) / 2);
        icon.tileScale.set(size / 64);
        icon.alpha = repeat ? 0.32 : 0.88;
      }
      if (labels && w > 54 && h > 25) {
        const t = (slot.text ??= group.addChild(
          new Text({
            text: kind?.name ?? o.type,
            style: {
              fontSize: 12,
              fill: "white",
              stroke: { color: "black", width: 2 },
            },
          }),
        ));
        t.visible = true;
        t.text = kind?.name ?? o.type;
        t.scale.set(1);
        t.position.set(x + 4, y + 3);
        t.scale.set(Math.min(1, (w - 8) / t.width));
      }
    }
    for (const original of p.objects) {
      const o = original.id === preview?.id ? preview : original;
      paint(o);
      if (o.id === e.selectedObjectId) selected = o;
    }
    if (preview && !p.objects.some((o) => o.id === preview.id))
      paint(preview, true);
    if (selected) {
      const a = screen(selected.position, c),
        w = selected.size.width * u,
        h = selected.size.height * u;
      for (const [width, color] of [
        [4, 0x151622],
        [2, 0xffd66b],
      ])
        overlay.rect(a.x, a.y - h, w, h).stroke({ width, color });
      const points = handles(selected, c, handle),
        m = points[0],
        r = handle / 2;
      for (const { x, y, axis: key } of points) {
        if (key) {
          const color = key === "x" ? 0xff565f : 0x47e594;
          if (axis !== undefined && (!axis || axis === key))
            overlay
              .moveTo(key === "x" ? -W : x, key === "y" ? -H : y)
              .lineTo(key === "x" ? W : x, key === "y" ? H : y)
              .stroke({ color, alpha: 0.6, width: 1 });
          overlay.moveTo(m.x, m.y).lineTo(x, y).stroke({ width: 3, color });
          overlay
            .poly(
              key === "x"
                ? [x + r, y, x - r, y - r, x - r, y + r]
                : [x, y - r, x - r, y + r, x + r, y + r],
            )
            .fill(color);
        } else
          overlay
            .rect(x - r, y - r, handle, handle)
            .fill(0xffffff)
            .stroke({ color: 0x151622, width: 1 });
      }
    }
    for (let j = used; j < pool.length; j++) pool[j].group.visible = false;
    app.render();
  }
  const update = () => {
    if (!pending) pending = requestAnimationFrame(draw);
  };
  new ResizeObserver(update).observe(host);
  update();
  return update;
}
