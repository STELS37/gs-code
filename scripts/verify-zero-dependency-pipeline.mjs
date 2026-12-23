#!/usr/bin/env node
// Zero-Dependency Self-Compilation & Migration Verification Pipeline.
// 1) Audits the pure-GS Preview 14 5-stage self-compiled toolchain (gs-builder,
//    gs-resolver, gs-projector, gs-emitter, gs-linker) + src/generated/gs-native-linux.elf
//    to prove ZERO dynamic linker (PT_INTERP) and ZERO shared libraries (PT_DYNAMIC / libc).
// 2) Compiles migrated TypeScript & Python functions through the standalone zero-dependency
//    `gs-native-linux.elf` compiler in an empty environment (`env: { PATH: "" }`, zero Node.js
//    codegen, zero Z3, zero libc) and executes the emitted ELFs on real Linux x86-64 CPU.
import {spawnSync} from "node:child_process";
import {chmodSync,existsSync,mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {auditZeroDependencyElf,compileGsWithPureNativeElf,DEFAULT_PURE_GS_COMPILER} from "../src/migration-pure-gs-backend.mjs";
import {compileMigratedToLinuxElf} from "../src/migration-native-elf.mjs";

const PREVIEW14_TARBALL="/srv/artifacts/gs-code/releases/gs-native-2026.12.21-preview.14-linux-x86_64.tar.gz";

function runScalarElf(elfPath,args){
  const input=Buffer.alloc(args.length*8);
  for(let i=0;i<args.length;i++)input.writeBigInt64LE(BigInt(args[i]),i*8);
  const res=spawnSync(elfPath,[],{input,env:{PATH:""},timeout:3000});
  if(res.error)throw res.error;
  if(res.status!==0||res.stdout.length!==8){
    throw new Error(`ELF ${elfPath} failed: status=${res.status} stdoutBytes=${res.stdout.length}`);
  }
  return res.stdout.readBigInt64LE(0);
}

const report={
  schema:"gs-code/zero-dependency-verification-v1",
  compilerToolchainAudit:[],
  pureGsMigrationCompilations:[]
};

// 1. Audit src/generated/gs-native-linux.elf
const mainAudit=auditZeroDependencyElf(DEFAULT_PURE_GS_COMPILER);
report.compilerToolchainAudit.push({name:"gs-native-linux.elf",path:DEFAULT_PURE_GS_COMPILER,...mainAudit});
if(!mainAudit.ok)throw new Error("gs-native-linux.elf failed zero-dependency ELF audit");

// 2. Audit Preview 14 5-stage self-compiled toolchain if present
const workDir=mkdtempSync(path.join(tmpdir(),"gs-zero-dep-"));
try{
  if(existsSync(PREVIEW14_TARBALL)){
    const untar=spawnSync("tar",["-xzf",PREVIEW14_TARBALL,"-C",workDir],{timeout:5000});
    if(untar.status!==0){
      throw new Error(`Failed to extract Preview 14 tarball: status=${untar.status} stderr=${(untar.stderr??"").toString().trim()}`);
    }
    if(untar.status===0){
      const binDir=path.join(workDir,"gs-native-2026.12.21-preview.14-linux-x86_64","bin");
      for(const name of ["gs-builder","gs-resolver","gs-projector","gs-emitter","gs-linker"]){
        const p=path.join(binDir,name);
        if(existsSync(p)){
          const a=auditZeroDependencyElf(p);
          report.compilerToolchainAudit.push({name,path:p,...a});
          if(!a.ok)throw new Error(`Preview 14 ${name} failed zero-dependency ELF audit`);
        }
      }
    }
  }

  // 3. End-to-end Zero-Rewrite TS/Python -> GS IR -> Pure-GS zero-dependency ELF compiler -> Real CPU
  const samples=[
    {
      label:"ts-bigint-escrow-fee",
      file:"escrow.ts",
      name:"feeBps",
      domain:{amount:[-1000000000n,1000000000n],bps:[-10000n,10000n]},
      source:`export function feeBps(amount: bigint, bps: bigint): bigint {
        if (amount <= 0n || bps <= 0n) return 0n;
        return amount * bps;
      }`,
      cases:[[1000n,25n,25000n],[0n,25n,0n],[-5n,10n,0n]]
    },
    {
      label:"ts-arrow-math-clamp-safeint",
      file:"clamp.ts",
      name:"clampScore",
      safeNumberAsInt:true,
      source:`export const clampScore = (x: number, lo: number, hi: number): number => Math.min(Math.max(x, lo), hi);`,
      cases:[[50n,0n,100n,50n],[-10n,0n,100n,0n],[150n,0n,100n,100n]]
    },
    {
      label:"py-abs-delta",
      file:"delta.py",
      name:"abs_delta",
      domain:{a:[-1000000n,1000000n],b:[-1000000n,1000000n]},
      source:`def abs_delta(a: int, b: int) -> int:
    return abs(a - b)`,
      cases:[[10n,4n,6n],[4n,10n,6n],[-3n,7n,10n]]
    }
  ];

  for(const s of samples){
    const mig=await compileMigratedToLinuxElf(s.source,{
      file:s.file,
      name:s.name,
      domain:s.domain,
      safeNumberAsInt:Boolean(s.safeNumberAsInt),
      tsFrontend:"zero",
      verifyOnCpu:false
    });
    if(mig.status!=="verified")throw new Error(`Migration lowering failed for ${s.label}: ${mig.status} ${mig.reason??""}`);
    // Strip requires lines for gs-native-linux.elf pure scalar compilation test
    const pureGsSource=mig.nativeSource
      .split("\n")
      .filter(line=>!/^\s*(requires|ensures)\b/.test(line))
      .join("\n");
    const compiled=compileGsWithPureNativeElf(pureGsSource,mig.wrapperName);
    if(!compiled.ok){
      throw new Error(`Pure-GS native compilation failed for ${s.label}: status=${compiled.status} stderr=${compiled.stderr}`);
    }
    const elfOut=path.join(workDir,`${s.label}.elf`);
    writeFileSync(elfOut,compiled.image,{mode:0o755});
    chmodSync(elfOut,0o755);
    const checks=[];
    for(const row of s.cases){
      const args=row.slice(0,-1);
      const expected=row[row.length-1];
      const got=runScalarElf(elfOut,args);
      if(got!==expected){
        throw new Error(`CPU mismatch for ${s.label}(${args.join(",")}): got=${got} expected=${expected}`);
      }
      checks.push({args:args.map(String),expected:expected.toString(),got:got.toString(),passed:true});
    }
    report.pureGsMigrationCompilations.push({
      label:s.label,
      file:s.file,
      name:s.name,
      elfBytes:compiled.bytes,
      compileMs:compiled.compileMs,
      zeroDependency:compiled.audit.zeroDependency,
      hasInterp:compiled.audit.hasInterp,
      hasDynamic:compiled.audit.hasDynamic,
      independentVerificationStatus:compiled.independentVerification?.status??"unknown",
      cpuChecksPassed:checks.length,
      cpuChecksTotal:checks.length
    });
  }
}finally{
  rmSync(workDir,{recursive:true,force:true});
}

console.log(JSON.stringify(report,null,2));
