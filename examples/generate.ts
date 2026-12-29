import { writeFileSync } from "node:fs";
import {
  fresh,
  uuid,
  game,
  parse,
  builtins,
  reference,
  json,
} from "../src/model";
type Piece = [string, number, number, number?, number?];
function make(file: string, name: string, mode: "side" | "top", rows: Piece[]) {
  const p = fresh(name, mode);
  p.editor.camera.zoom = 0.67;
  p.typeReferences = builtins.map(reference);
  p.objects = rows.map(([type, x, y, width = 1, height = 1], zIndex) => ({
    id: uuid(),
    type,
    position: { x, y },
    size: { width, height },
    colorOverride: null,
    zIndex,
  }));
  parse(json(p));
  for (const [ext, value] of [
    ["ume", p],
    ["json", game(p)],
  ])
    writeFileSync("examples/" + file + "." + ext, json(value));
}
make("side-view", "Ember Vault", "side", [
  ["floor", -14, -8, 28, 2],
  ["ceiling", -14, 7, 28],
  ["wall", -14, -6, 1, 13],
  ["wall", 13, -6, 1, 13],
  ["floor", -11, -3, 6],
  ["floor", -3, 0, 6],
  ["floor", 6, 3, 7],
  ["floor", -13, 4, 6],
  ["passage", -13, -6, 2, 2],
  ["passage", 11, 4, 2, 3],
  ["trap", -5, -6, 6],
  ["enemy", -8, -2],
  ["enemy", 2, 1],
  ["chest", -11, 5],
  ["destructible", 4, -6, 2, 2],
  ["decoration", 7, 4, 2, 1],
  ["decoration", -2, 1],
  ["decoration", 9, -6, 3, 1],
]);
make("top-down", "Orchard Keep", "top", [
  ["floor", -14, -8, 28, 16],
  ["wall", -14, -8, 28],
  ["wall", -14, 7, 28],
  ["wall", -14, -7, 1, 14],
  ["wall", 13, -7, 1, 14],
  ["wall", -4, -7, 1, 6],
  ["wall", -4, 1, 1, 6],
  ["door", -4, -1, 1, 2],
  ["wall", 4, -7, 1, 6],
  ["wall", 4, 1, 1, 6],
  ["door", 4, -1, 1, 2],
  ["passage", -13, -1, 2, 2],
  ["passage", 11, -1, 2, 2],
  ["chest", -10, 4],
  ["chest", 10, -5],
  ["trap", 0, -2, 1, 4],
  ["enemy", 2, 4],
  ["enemy", 9, 0],
  ["enemy", -8, -4],
  ["decoration", -12, -6, 3, 1],
  ["decoration", 8, 5, 4, 1],
]);
