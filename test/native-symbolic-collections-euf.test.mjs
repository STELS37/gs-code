import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const CLI = resolve("src/cli.mjs");

function runCli(args) {
  const res = spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8" });
  return { status: res.status, stdout: res.stdout, stderr: res.stderr, json: res.stdout ? JSON.parse(res.stdout) : null };
}

const QUEUE_GS = `state work:ints;
state cursor:int;
state free:int;
state one:bool;
state two:bool;
state neighbor:int;
invariant before.free>=0;
invariant before.cursor>=0;
invariant before.cursor<=ints_len(before.work);
op next()
 requires before.cursor<ints_len(before.work)
 set cursor = before.cursor+1
 set free = before.free>0 && ((ints_get(before.work,before.cursor,-1)==1 && !before.one) || (ints_get(before.work,before.cursor,-1)==2 && !before.two)) ? before.free-1 : before.free
 set one = before.one || (ints_get(before.work,before.cursor,-1)==1 && before.free>0)
 set two = before.two || (ints_get(before.work,before.cursor,-1)==2 && before.free>0)
 ensures after.work == before.work
 ensures after.cursor == before.cursor + 1
 ensures ints_len(after.work)-after.cursor == ints_len(before.work)-before.cursor-1
 ensures ints_len(after.work)-after.cursor >= 0
 ensures after.free >= 0
 ensures after.free + (after.one ? 1 : 0) + (after.two ? 1 : 0) == before.free + (before.one ? 1 : 0) + (before.two ? 1 : 0)
 ensures after.neighbor == before.neighbor
 ensures (ints_get(before.work,before.cursor,-1)==1 && before.one) || (ints_get(before.work,before.cursor,-1)==2 && before.two) ? after.free==before.free : true;
`;

const QUEUE_BROKEN_GS = QUEUE_GS.replace("before.free-1 : before.free", "before.free-2 : before.free");

const BATCH_OBLIGATIONS_GS = `fn unit_if(granted:bool)->int ensures result>=0 && result<=1 = granted ? 1 : 0;
fn allocate(s:ints,v:int,i:int)->ints ensures ints_len(result)==ints_len(s) = ints_set(ints_set(s,0,ints_get(s,0,0)-unit_if(v>=1 && v<=2 && v<ints_len(s) && ints_get(s,0,0)>0 && ints_get(s,v,0)==0)),v==1 ? 1 : 2,ints_get(s,v==1 ? 1 : 2,0)+unit_if(v>=1 && v<=2 && v<ints_len(s) && ints_get(s,0,0)>0 && ints_get(s,v,0)==0));
fn reconcile(requests:ints,s:ints)->ints ensures ints_len(result)==ints_len(s)=fold(allocate,requests,s);
fn conserved(s:ints,requests:ints)->ints ensures ints_get(result,0,0)+ints_get(result,1,0)+ints_get(result,2,0)==ints_get(s,0,0)+ints_get(s,1,0)+ints_get(s,2,0)=fold(allocate,requests,s);
fn untouched(s:ints,requests:ints)->ints ensures ints_get(result,3,0)==ints_get(s,3,0)=fold(allocate,requests,s);
fn bounded(s:ints,requests:ints)->ints requires ints_get(s,0,0)>=0 ensures ints_get(result,0,0)>=0=fold(allocate,requests,s);
fn idempotent(s:ints,v:int)->ints ensures result==allocate(s,v,0) = allocate(allocate(s,v,0),v,1);
`;

test("symbolic collection EUF proves queue.gs natively with 0 external solver calls", () => {
  const dir = mkdtempSync(join(tmpdir(), "gs-euf-test-"));
  try {
    const file = join(dir, "queue.gs");
    writeFileSync(file, QUEUE_GS);
    const res = runCli(["native-state-check", file, "--solver", "native"]);
    assert.equal(res.status, 0);
    assert.equal(res.json.status, "proven");
    assert.equal(res.json.solver, "native");
    assert.equal(res.json.externalChecked, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("symbolic collection EUF refutes broken queue transition with concrete witness", () => {
  const dir = mkdtempSync(join(tmpdir(), "gs-euf-brk-"));
  try {
    const file = join(dir, "queue_broken.gs");
    writeFileSync(file, QUEUE_BROKEN_GS);
    const res = runCli(["native-state-check", file, "--solver", "native"]);
    assert.notEqual(res.status, 0);
    assert.equal(res.json.status, "failed");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("fold-induction and extensional collection equality prove all 7/7 batch obligations natively", () => {
  const dir = mkdtempSync(join(tmpdir(), "gs-batch-ok-"));
  try {
    const file = join(dir, "batch.gs");
    writeFileSync(file, BATCH_OBLIGATIONS_GS);
    const res = runCli(["native-check", file, "--solver", "native"]);
    assert.equal(res.status, 0);
    assert.equal(res.json.status, "proven");
    assert.equal(res.json.solver, "native");
    assert.equal(res.json.externalChecked, 0);
    assert.equal(res.json.functions.length, 7);
    for (const fn of res.json.functions) {
      assert.equal(fn.status, "proven", `${fn.name} should be proven`);
    }
    const byName = Object.fromEntries(res.json.functions.map(f => [f.name, f]));
    assert.equal(byName.conserved.proofMethod, "fold-induction");
    assert.equal(byName.untouched.proofMethod, "fold-induction");
    assert.equal(byName.bounded.proofMethod, "fold-induction");
    assert.equal(byName.idempotent.proofMethod, "extensional-collection-equality");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("negative soundness: broken conserved and broken idempotent are never falsely proven", () => {
  const dir = mkdtempSync(join(tmpdir(), "gs-batch-brk-"));
  try {
    const f1 = join(dir, "broken_conserved.gs");
    writeFileSync(f1, BATCH_OBLIGATIONS_GS.replace("+unit_if", "+2*unit_if"));
    const r1 = runCli(["native-check", f1, "--solver", "native"]);
    const c1 = r1.json.functions.find(f => f.name === "conserved");
    assert.notEqual(c1.status, "proven");

    const f2 = join(dir, "broken_idempotent.gs");
    writeFileSync(f2, BATCH_OBLIGATIONS_GS.replaceAll("ints_get(s,v,0)==0", "ints_get(s,v,0)<=1"));
    const r2 = runCli(["native-check", f2, "--solver", "native"]);
    const c2 = r2.json.functions.find(f => f.name === "idempotent");
    assert.notEqual(c2.status, "proven");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
