import {
  fresh,
  reference,
  uuid,
  builtins,
  type Ref,
  type Block,
  type Project,
} from "./model";
export class Session {
  past: Project[] = [];
  future: Project[] = [];
  saved: Project | null;
  constructor(
    public p = fresh(),
    public path = "",
    dirty = false,
  ) {
    this.saved = dirty ? null : p;
  }
  get dirty() {
    const s = this.saved,
      { objects, project, editor: e } = this.p;
    return (
      !s ||
      objects !== s.objects ||
      project !== s.project ||
      (
        ["backgroundColor", "gridColor", "gridVisible", "snapToGrid"] as const
      ).some((k) => e[k] !== s.editor[k])
    );
  }
  get selected() {
    return this.p.objects.find((o) => o.id === this.p.editor.selectedObjectId);
  }
  select(id: string | null) {
    this.p = { ...this.p, editor: { ...this.p.editor, selectedObjectId: id } };
  }
  ref(id: string) {
    return (
      this.p.typeReferences.find((k) => k.id === id) ??
      builtins.find((k) => k.id === id)!
    );
  }
  include(k: Ref) {
    if (!this.p.typeReferences.some((t) => t.id === k.id))
      this.p = {
        ...this.p,
        typeReferences: [...this.p.typeReferences, reference(k)],
      };
  }
  tool(k?: Ref) {
    if (k) this.include(k);
    this.p = {
      ...this.p,
      editor: {
        ...this.p.editor,
        activeTypeId: k?.id ?? this.p.editor.activeTypeId,
        activeTool: k ? "create" : "select",
      },
    };
  }
  commit(change: Partial<Project>) {
    this.past.push(this.p);
    this.future = [];
    this.p = { ...this.p, ...change };
  }
  history(redo = false) {
    const p = (redo ? this.future : this.past).pop();
    if (!p) return;
    (redo ? this.past : this.future).push(this.p);
    const { camera, activeTool, activeTypeId } = this.p.editor,
      ref = this.ref(activeTypeId);
    this.p = {
      ...p,
      editor: { ...p.editor, camera, activeTool, activeTypeId },
    };
    this.include(ref);
  }
  put(o: Block, k?: Ref) {
    if (
      ![o.position.x, o.position.y, o.size.width, o.size.height].every(
        Number.isFinite,
      ) ||
      o.size.width <= 0 ||
      o.size.height <= 0 ||
      !Number.isSafeInteger(o.zIndex)
    )
      throw Error("number");
    if (k) this.include(k);
    const objects = this.p.objects.slice(),
      index = objects.findIndex((t) => t.id === o.id);
    if (index < 0) objects.push(o);
    else {
      const old = objects[index];
      if (
        old.position.x === o.position.x &&
        old.position.y === o.position.y &&
        old.size.width === o.size.width &&
        old.size.height === o.size.height &&
        old.colorOverride === o.colorOverride &&
        old.type === o.type &&
        old.zIndex === o.zIndex
      )
        return;
      objects[index] = o;
    }
    objects.sort((a, b) => a.zIndex - b.zIndex);
    this.commit({
      objects,
      editor: { ...this.p.editor, selectedObjectId: o.id },
    });
  }
  get front() {
    return (this.p.objects.at(-1)?.zIndex ?? -1) + 1;
  }
  copy(
    o: Block,
    k: Ref,
    position = { x: o.position.x + 1, y: o.position.y + 1 },
  ) {
    this.put({ ...o, id: uuid(), position, zIndex: this.front }, k);
  }
  remove(id = this.selected?.id) {
    if (!id) return;
    this.commit({ objects: this.p.objects.filter((o) => o.id !== id) });
    if (this.p.editor.selectedObjectId === id) this.select(null);
  }
}
export async function resolveDirty(
  list: Session[],
  ask: (s: Session) => Promise<number>,
  save: (s: Session) => Promise<boolean>,
) {
  for (const s of list)
    if (s.dirty) {
      const answer = await ask(s);
      if (answer === 2 || (answer === 0 && !(await save(s)))) return false;
    }
  return true;
}
export class Workspace {
  current = new Session();
  list = [this.current];
  switch(s: Session, replace = false) {
    if (replace) this.list = [];
    if (!this.list.includes(s)) this.list.push(s);
    this.current = s;
  }
}
