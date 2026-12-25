import test from "node:test";
import assert from "node:assert/strict";
import {
  parseZeroTs,
  lowerZeroTsFunction,
  transpileZeroTs,
  zeroTsFrontendVersion
} from "../src/adapters/typescript-zero-frontend.mjs";
import {
  proveTypeScriptSourceReference,
  sourceReferenceVersion
} from "../src/adapters/typescript-migration-proof.mjs";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {inlineNativeTotalEntry} from "../src/native-codegen.mjs";

const sampleSource = `
export function remaining(cap: bigint, exposure: bigint): bigint {
  if (cap <= exposure) return 0n;
  return cap - exposure;
}
export function thresholdBump(x: bigint): bigint {
  if (x === 123456789n) return x + 1n;
  return x;
}
`;

test("zero-dep TS frontend lowers and independently proves pure bigint functions without node_modules", async () => {
  assert.equal(typeof zeroTsFrontendVersion, "string");
  assert.equal(typeof sourceReferenceVersion, "string");

  const parsed = parseZeroTs(sampleSource, "sample.ts");
  const lowered = lowerZeroTsFunction(parsed, "remaining");
  assert.ok(lowered.program, "expected lowered GS IR program");
  assert.ok(lowered.closureSource, "expected extracted closure source");

  const proof = await proveTypeScriptSourceReference(
    {source: lowered.closureSource, entryName: "remaining"},
    lowered.program
  );
  assert.equal(proof.status, "proven");

  const js = transpileZeroTs(lowered.closureSource);
  assert.match(js, /function remaining/);
  const fn = new Function(js + "; return remaining;")();
  assert.equal(fn(100n, 40n), 60n);
  assert.equal(fn(40n, 100n), 0n);
});

test("zero-dep independent source proof catches mutants beyond sampled inputs and refuses partial substitution", async () => {
  const parsed = parseZeroTs(sampleSource, "sample.ts");
  const lowered = lowerZeroTsFunction(parsed, "thresholdBump");

  const correctProof = await proveTypeScriptSourceReference(
    {source: lowered.closureSource, entryName: "thresholdBump"},
    lowered.program
  );
  assert.equal(correctProof.status, "proven");

  const wrong = compileNative("fn entry(p0:int)->int=p0;", {schema: nativeGraphSchema});
  const mutantProof = await proveTypeScriptSourceReference(
    {source: lowered.closureSource, entryName: "thresholdBump"},
    wrong
  );
  assert.equal(mutantProof.status, "failed");
  assert.equal(mutantProof.comparison.counterexample.arguments.p0, "123456789");

  const partial = compileNative("fn entry(x:int)->int requires x>0 = x;", {schema: nativeGraphSchema});
  assert.equal(inlineNativeTotalEntry(partial, "entry").status, "unsupported");
});
