import { PART, PARTS } from "./data.ts";

export type Op = { type: "remove" | "insert"; id: string };

/**
 * Works out every step needed to take a part out or put it back.
 *
 * One rule keeps the camera physically possible: while a part is out, everything
 * that blocks it is out too. So removing a part first removes its blockers, and
 * refitting a part first refits whatever it would trap outside.
 */
export function planFor(type: Op["type"], id: string, currentlyOut: ReadonlySet<string>): Op[] {
  const out = new Set(currentlyOut);
  const ops: Op[] = [];

  function remove(part: string) {
    if (out.has(part)) return;
    PART[part].requires?.forEach(insert);
    PART[part].blockedBy.forEach(remove);
    out.add(part);
    ops.push({ type: "remove", id: part });
  }

  function insert(part: string) {
    if (!out.has(part)) return;
    for (const other of PARTS) if (other.blockedBy.includes(part)) insert(other.id);
    PART[part].requires?.forEach(insert);
    out.delete(part);
    ops.push({ type: "insert", id: part });
  }

  if (type === "remove") remove(id);
  else insert(id);
  return ops;
}

export function planReassembly(currentlyOut: ReadonlySet<string>): Op[] {
  const out = new Set(currentlyOut);
  const ops: Op[] = [];
  // Data order runs outside in, so refit from the far end.
  for (const part of [...PARTS].reverse()) {
    for (const op of planFor("insert", part.id, out)) {
      out.delete(op.id);
      ops.push(op);
    }
  }
  return ops;
}

export function planDisassembly(currentlyOut: ReadonlySet<string>): Op[] {
  const out = new Set(currentlyOut);
  const ops: Op[] = [];
  // The focusing screen needs the front unit in place, so it goes first.
  for (const id of ["focusingScreen", ...PARTS.map(part => part.id)]) {
    for (const op of planFor("remove", id, out)) {
      if (op.type === "remove") out.add(op.id);
      else out.delete(op.id);
      ops.push(op);
    }
  }
  return ops;
}
