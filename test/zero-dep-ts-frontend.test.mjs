import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {parseZeroTs,lowerZeroTsFunction,transpileZeroTs,zeroTsFrontendVersion} from "../src/adapters/typescript-zero-frontend.mjs";
import {compileMigratedToLinuxElf} from "../src/migration-native-elf.mjs";
import {execFileSync} from "node:child_process";
import {scanRepositoryForZeroRewrite} from "../src/migration-elf-scanner.mjs";
import {z} from "../src/zero-dep-schema.mjs";

const ZERO_CLI_ELF = path.join(process.cwd(), "selfhost-pure-gs/src-clusters/native-zero-cli/gs_native_zero_cli.elf");
const auditZeroDepBoundary = (dir) => JSON.parse(execFileSync(ZERO_CLI_ELF, ["dep-audit", dir], { encoding: "utf8", env: { PATH: "" } }));

test("zero-dep TS frontend lowers scalar, guard, record, helper, switch, template, and Math/Number builtins to verified Linux ELFs",async()=>{
  const cases=[
    {
      file:"clamp.ts",name:"clamp",safeNumberAsInt:true,
      source:`export const clamp = (x: number, lo: number, hi: number): number => Math.min(Math.max(x, lo), hi);`,
      tests:[[50,0,100],[ -5,0,100],[150,0,100]]
    },
    {
      file:"guard.ts",name:"divSafe",safeNumberAsInt:false,
      source:`export function divSafe(a: bigint, b: bigint): bigint { if (b <= 0n) throw new Error("bad"); return a / b; }`,
      domain:{a:[-100000n,100000n],b:[1n,100000n]},
      tests:[[100n,5n],[7n,2n]]
    },
    {
      file:"rec.ts",name:"fee",safeNumberAsInt:true,
      source:`type Order = { amount: number; bps: number; };
export function fee(order: Order): number {
  if (!Number.isSafeInteger(order.amount) || order.amount < 0) throw new Error("bad");
  const raw = Math.trunc((order.amount * order.bps) / 10000);
  return raw < 1 ? 1 : raw;
}`,
      domain:{"order.amount":[0n,10000000n],"order.bps":[0n,10000n]},
      tests:[[{amount:10000,bps:25}],[{amount:10,bps:1}]]
    },
    {
      file:"helper.ts",name:"total",safeNumberAsInt:false,
      source:`function tax(x: bigint): bigint { return x / 10n; }
export function total(x: bigint): bigint { return x + tax(x); }`,
      domain:{x:[-1000000n,1000000n]},
      tests:[[100n],[55n]]
    },
    {
      file:"sw.ts",name:"tier",safeNumberAsInt:false,
      source:`export function tier(code: bigint): bigint { switch (code) { case 1n: return 10n; case 2n: return 25n; default: return 0n; } }`,
      domain:{code:[-10n,10n]},
      tests:[[1n],[2n],[9n]]
    },
    {
      file:"union.ts",name:"isTestnet",safeNumberAsInt:true,
      source:`type Net = "mainnet" | "testnet";
export function isTestnet(net: Net): boolean { return net === "testnet"; }`,
      tests:[["testnet"],["mainnet"]]
    }
  ];

  for(const tc of cases){
    const parsed=parseZeroTs(tc.source,tc.file);
    const lowered=lowerZeroTsFunction(parsed,tc.name,{safeNumberAsInt:tc.safeNumberAsInt});
    assert.equal(lowered.frontend,zeroTsFrontendVersion);
    const js=transpileZeroTs(lowered.closureSource);
    assert.ok(js.includes(tc.name));

    const res=await compileMigratedToLinuxElf(tc.source,{
      file:tc.file,
      name:tc.name,
      domain:tc.domain,
      safeNumberAsInt:tc.safeNumberAsInt,
      tsFrontend:"zero",
      cases:tc.tests,
      verifyOnCpu:true
    });
    assert.equal(res.status,"verified",`Expected verified for ${tc.file}: ${res.reason??res.status}`);
    assert.equal(res.differential.passedCount,tc.tests.length);
  }
});

test("scanRepositoryForZeroRewrite supports tsFrontend: 'zero' end-to-end",async()=>{
  const dir=mkdtempSync(path.join(tmpdir(),"gs-zero-ts-scan-"));
  try{
    writeFileSync(path.join(dir,"math.ts"),`
export function addPositive(a: number, b: number): number {
  if (!Number.isSafeInteger(a) || a < 0 || b < 0) throw new Error("neg");
  return a + b;
}
export const clampZero = (x: number, hi: number): number => Math.min(Math.max(x, 0), hi);
`);
    const scan=await scanRepositoryForZeroRewrite(dir,{
      compileElfs:true,
      safeNumberAsInt:true,
      tsFrontend:"zero"
    });
    assert.equal(scan.tsFrontend,"zero");
    assert.equal(scan.summary.verifiedElf,2);
  }finally{
    rmSync(dir,{recursive:true,force:true});
  }
});

test("zero-dep-schema ArraySchema supports length() and nonempty() and auditZeroDepBoundary reports strict metrics",()=>{
  const arr=z.array(z.string()).length(2);
  assert.deepEqual(arr.parse(["a","b"]),["a","b"]);
  assert.throws(()=>arr.parse(["a"]));
  const nonEmpty=z.array(z.number()).nonempty();
  assert.deepEqual(nonEmpty.parse([1]),[1]);
  assert.throws(()=>nonEmpty.parse([]));

  const audit=auditZeroDepBoundary("src");
  assert.equal(audit.externalDepFiles,0);
  assert.equal(audit.zeroDepPct,100);
  assert.equal(typeof audit.strictZeroDepFiles,"number");
  assert.equal(typeof audit.strictZeroDepPct,"number");
  assert.ok(audit.strictZeroDepFiles<=audit.zeroDepFiles);
  assert.ok(!audit.requireExternalFiles.some(e=>e.file==="native-module-identity.mjs"));
});
