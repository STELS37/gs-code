import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { compileNative } from "../src/native-language.mjs";
import { linuxBorrowedRegionPlan } from "../src/native-machine-linux-borrowed-domain.mjs";
import { compileNativeLinuxBorrowed } from "../src/native-machine-linux-borrowed.mjs";
import { verifyNativeLinuxRegions } from "../src/native-machine-linux-regions-verify.mjs";
import { nativeRegionInputLayout } from "../src/native-machine-region-verify.mjs";

function encodeThreeTextInput(a, b, c) {
  const ba = Buffer.from(a, "utf16le");
  const bb = Buffer.from(b, "utf16le");
  const bc = Buffer.from(c, "utf16le");
  const hdr = Buffer.alloc(24);
  hdr.writeBigUInt64LE(BigInt(a.length), 0);
  hdr.writeBigUInt64LE(BigInt(b.length), 8);
  hdr.writeBigUInt64LE(BigInt(c.length), 16);
  return Buffer.concat([hdr, ba, bb, bc]);
}

function runTextElf(elfPath, input) {
  const res = spawnSync(elfPath, [], { input });
  assert.equal(res.status, 0, res.stderr.toString());
  const count = Number(res.stdout.readBigUInt64LE(0));
  const text = res.stdout.subarray(8).toString("utf16le");
  assert.equal(count, text.length);
  return text;
}

test("borrowedSpans lowers 3-text-param (6-lane) concatenation with repeated .rodata literal into deduplicated segments", () => {
  const body = `text_concat(text_concat(text_concat(text_concat(text_concat("", p0), "|"), p1), "|"), p2)`;
  const src = `fn sourceKey(p0:text,p1:text,p2:text)->text = ${body};\n`;
  const prog = compileNative(src);
  const plan = linuxBorrowedRegionPlan(prog, "sourceKey");
  assert.equal(plan.borrowed.output.kind, "segments");
  assert.equal(plan.borrowed.output.literals.length, 1);
  assert.equal(plan.borrowed.output.literals[0].literal, "|");
  assert.deepEqual(
    plan.borrowed.output.segments.map((s) => (typeof s === "number" ? s : s.literal)),
    [0, "|", 1, "|", 2]
  );

  const { image, manifest } = compileNativeLinuxBorrowed(prog, "sourceKey");
  assert.equal(manifest.status, "verified");
  assert.equal(manifest.output.mode, "segments");
  assert.deepEqual(manifest.output.segments, ["p0", { literal: "|" }, "p1", { literal: "|" }, "p2"]);

  const verified = verifyNativeLinuxRegions(prog, "sourceKey", image, { backend: "source" });
  assert.equal(verified.status, "verified");

  // Mutating the embedded UTF-16LE '|' literal (0x7c, 0x00) in the ELF must fail verification.
  const pipeBytes = Buffer.from("|", "utf16le");
  const litOffset = image.indexOf(pipeBytes);
  assert.ok(litOffset > 0);
  const tampered = Buffer.from(image);
  tampered[litOffset] = 0x2d;
  assert.throws(() => verifyNativeLinuxRegions(prog, "sourceKey", tampered, { backend: "source" }));

  const dir = mkdtempSync(path.join(tmpdir(), "gs-rodata-seg-"));
  try {
    const elfPath = path.join(dir, "sourceKey.elf");
    writeFileSync(elfPath, image, { mode: 0o755 });
    assert.equal(runTextElf(elfPath, encodeThreeTextInput("ETH", "uniswap", "mainnet")), "ETH|uniswap|mainnet");
    assert.equal(runTextElf(elfPath, encodeThreeTextInput("", "", "")), "||");
    assert.equal(runTextElf(elfPath, encodeThreeTextInput("Актив", "биржа", "🚀")), "Актив|биржа|🚀");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("nativeRegionInputLayout rejects >6 physical lanes cleanly", () => {
  const fn = {
    name: "customerScoreNumerator",
    parameters: [
      { name: "p0", type: "int" },
      { name: "p1", type: "int" },
      { name: "p2", type: "text" },
      { name: "p3", type: "int" },
      { name: "p4", type: "text" },
      { name: "p5", type: "int" },
      { name: "p6", type: "int" }
    ],
    resultType: "int"
  };
  assert.throws(
    () => nativeRegionInputLayout(fn),
    /at most six physical lanes/
  );
});
