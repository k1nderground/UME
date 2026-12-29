import { z } from "zod";
export const builtins =
  "wall floor ceiling door passage chest enemy trap destructible decoration"
    .split(" ")
    .map((id, i) => ({
      id,
      name: id[0].toUpperCase() + id.slice(1),
      builtin: true,
      color:
        "#" +
        "64748B 78716C 475569 A16207 06B6D4 EAB308 EF4444 F97316 A855F7 22C55E".split(
          " ",
        )[i],
      pattern: id,
    }));
export type Kind = (typeof builtins)[number];
export const uuid = () => crypto.randomUUID();
const n = z.number(),
  s = z.string().trim().min(1),
  b = z.boolean(),
  color = z.string().regex(/^#[0-9a-f]{6}$/i),
  obj = z.strictObject;
const block = obj({
  id: z.uuid(),
  type: s,
  position: obj({ x: n, y: n }),
  size: obj({ width: n.positive(), height: n.positive() }),
  colorOverride: color.nullable(),
  zIndex: z.int(),
});
export const schema = obj({
  format: z.literal("UME_PROJECT"),
  formatVersion: z.literal(1),
  projectId: z.uuid(),
  project: obj({ name: s, viewMode: z.enum(["side", "top"]) }),
  editor: obj({
    backgroundColor: color,
    gridColor: color,
    gridVisible: b,
    snapToGrid: b,
    camera: obj({ x: n, y: n, zoom: n.min(0.01).max(64) }),
    selectedObjectId: z.uuid().nullable(),
    activeTypeId: s,
    activeTool: z.enum(["select", "create"]),
  }),
  typeReferences: z.array(obj({ id: s, name: s, builtin: b })),
  objects: z.array(block),
}).refine((p) => {
  const ids = new Set(p.typeReferences.map((k) => k.id));
  return (
    ids.size === p.typeReferences.length &&
    ids.has(p.editor.activeTypeId) &&
    p.typeReferences.every(
      (k) => k.builtin === builtins.some((t) => t.id === k.id),
    ) &&
    new Set(p.objects.map((o) => o.id)).size === p.objects.length &&
    p.objects.every(
      (o) =>
        ids.has(o.type) &&
        Number.isFinite(o.position.x + o.size.width) &&
        Number.isFinite(o.position.y + o.size.height),
    )
  );
});
export type Project = z.infer<typeof schema>;
export type Block = z.infer<typeof block>;
export type Ref = Project["typeReferences"][number];
export const reference = ({ id, name, builtin }: Ref) => ({
  id,
  name,
  builtin,
});
export function fresh(
  name = "Untitled",
  viewMode: "side" | "top" = "side",
): Project {
  return {
    format: "UME_PROJECT",
    formatVersion: 1,
    projectId: uuid(),
    project: { name, viewMode },
    editor: {
      backgroundColor: "#17191f",
      gridColor: "#2b2e37",
      gridVisible: true,
      snapToGrid: true,
      camera: { x: 0, y: 0, zoom: 1 },
      selectedObjectId: null,
      activeTypeId: "wall",
      activeTool: "select",
    },
    typeReferences: [reference(builtins[0])],
    objects: [],
  };
}
export const json = (data: unknown) => JSON.stringify(data, null, 2);
export function migrate(
  data: { format: string; formatVersion: number },
  format: "UME_PROJECT" | "UME_MAP",
) {
  if (data?.format !== format || data.formatVersion !== 1)
    throw Error("formatVersion");
  return data;
}
export function parse(raw: string) {
  const p = schema.parse(migrate(JSON.parse(raw), "UME_PROJECT"));
  p.objects.sort((a, b) => a.zIndex - b.zIndex);
  if (!p.objects.some((o) => o.id === p.editor.selectedObjectId))
    p.editor.selectedObjectId = null;
  return p;
}
export function bounds(items: Block[]) {
  if (!items.length) return null;
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const {
    position: { x, y },
    size: { width, height },
  } of items) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + width);
    maxY = Math.max(maxY, y + height);
  }
  return { minX, minY, maxX, maxY };
}
export function game(p: Project) {
  const used = new Set(p.objects.map((o) => o.type));
  return {
    format: "UME_MAP",
    formatVersion: 1,
    ...p.project,
    coordinateSystem: {
      dimensions: 2,
      xDirection: "right",
      yDirection: "up",
      objectOrigin: "bottom-left",
      unitsPerGridCell: 1,
    },
    bounds: bounds(p.objects),
    types: p.typeReferences
      .filter((k) => used.has(k.id))
      .map((k) => reference(builtins.find((t) => t.id === k.id) ?? k)),
    objects: p.objects.map(
      ({ id, type, position, size, colorOverride, zIndex }) => ({
        id,
        type,
        ...position,
        ...size,
        colorOverride,
        zIndex,
      }),
    ),
  };
}
