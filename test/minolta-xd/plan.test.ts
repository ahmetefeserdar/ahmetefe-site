import assert from "node:assert/strict";
import test from "node:test";
import { PART, PARTS } from "../../app/minolta-xd/viewer/data.ts";
import { planDisassembly, planFor, planReassembly, type Op } from "../../app/minolta-xd/viewer/plan.ts";

// Replays a plan and fails on any physically impossible move.
function replay(ops: Op[], start: Iterable<string> = []) {
  const out = new Set(start);
  for (const { type, id } of ops) {
    const part = PART[id];
    assert.equal(out.has(id), type === "insert", `${type} ${id}: already there`);
    for (const blocker of part.blockedBy) assert.ok(out.has(blocker), `${type} ${id}: ${blocker} is in the way`);
    for (const needed of part.requires ?? []) assert.ok(!out.has(needed), `${type} ${id}: needs ${needed} fitted`);
    if (type === "remove") out.add(id);
    else out.delete(id);
  }
  return out;
}

test("every reference points at a real part", () => {
  for (const part of PARTS)
    for (const id of [...part.blockedBy, ...(part.requires ?? []), ...(part.parent ? [part.parent] : [])]) assert.ok(PART[id], `${part.id} -> ${id}`);
});

test("every part can be taken out of a whole camera and put back", () => {
  for (const part of PARTS) {
    const out = replay(planFor("remove", part.id, new Set()));
    assert.ok(out.has(part.id));
    assert.equal(replay(planReassembly(out), out).size, 0);
  }
});

test("the shutter comes out last, after the front unit", () => {
  const ids = planFor("remove", "shutter", new Set()).map(op => op.id);
  assert.equal(ids.at(-1), "shutter");
  assert.equal(ids.at(-2), "frontUnit");
  for (const id of ["back", "topCover", "bottomPlate", "frontTrim"]) assert.ok(ids.includes(id));
  assert.ok(!ids.includes("prism"));
});

test("everything comes out, and everything goes back", () => {
  const out = replay(planDisassembly(new Set()));
  assert.equal(out.size, PARTS.length);
  assert.equal(replay(planReassembly(out), out).size, 0);
});

test("random sequences never reach an impossible state", () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let run = 0; run < 200; run++) {
    let out = new Set<string>();
    for (let step = 0; step < 30; step++) {
      const part = PARTS[Math.floor(random() * PARTS.length)];
      out = replay(planFor(out.has(part.id) ? "insert" : "remove", part.id, out), out);
    }
  }
});
