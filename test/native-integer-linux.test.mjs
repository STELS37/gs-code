import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {compileNative,runNativeProgram} from "../src/native-language.mjs";
import {compileNativeIntegerArena,verifyNativeLinuxIntegerArena,packNativeIntegerArena,unpackNativeIntegerArena} from "../src/native-integer-arena.mjs";

const linux=process.platform==="linux"&&process.arch==="x64";
const B=1n<<110n;

test("exact integer ELF reuses the packed arena for scalar, record and collection results",{skip:!linux},()=>{
  const dir=mkdtempSync(join(tmpdir(),"gs-integer-linux-"));
  try{
    const cases=[
      ["fn f(x:int,y:int)->int=x*y;",[{x:B+1n,y:-B},{x:0n,y:B},{x:-1n,y:1n}],{}],
      ["fn f(x:int)->int=x<0?-x:x;",[{x:-(1n<<63n)},{x:-B},{x:B}],{}],
      ["fn f(x:int,y:int)->record(a:int,b:bool)=record(a:x*y,b:x<y);",[{x:B,y:-B},{x:-B,y:0n}],{}],
      ["fn f(xs:ints)->int=sum(xs,fn(x)=>x*x);",[{xs:[]},{xs:[B,-B,3n]}],{collectionLengths:8}],
      ["fn f(xs:ints)->ints=map(xs,fn(x)=>x*x);",[{xs:[]},{xs:[B,-B,3n]}],{collectionLengths:8}]
    ];
    for(const [source,inputs,extra] of cases){
      const p=compileNative(source),options={target:"linux-x86_64-elf",argumentBits:130,...extra};
      const a=compileNativeIntegerArena(p,"f",options),v=verifyNativeLinuxIntegerArena(p,"f",a.image,options);
      assert.equal(v.manifest.status,"reproduced");
      assert.equal(v.arenaHash,a.arenaHash);
      assert.equal(v.projectionHash,a.projectionHash);
      assert.deepEqual(v.manifest,a.manifest);
      assert.equal(v.manifest.options.preciseDomains,true);
      assert.equal(a.manifest.input.recordExtent,a.arena.words);
      assert.equal(a.manifest.runtime.libc,false);
      const file=join(dir,"f"),header=Buffer.alloc(8);
      writeFileSync(file,a.image,{mode:0o700});header.writeBigUInt64LE(BigInt(a.arena.words));
      for(const args of inputs){
        const r=spawnSync(file,[],{input:Buffer.concat([header,packNativeIntegerArena(a,args)]),env:{PATH:""},timeout:5000});
        assert.equal(r.status,0,String(r.error??r.signal??r.stderr));
        assert.deepEqual(unpackNativeIntegerArena(a,r.stdout),runNativeProgram(p,"f",args));
      }
      const wrong=Buffer.alloc(8);wrong.writeBigUInt64LE(BigInt(a.arena.words+1));
      const bad=spawnSync(file,[],{input:wrong,env:{PATH:""},timeout:5000});
      assert.equal(bad.status,3);assert.equal(bad.stdout.length,0);
      const changed=Buffer.from(a.image);changed[0]^=1;
      assert.throws(()=>verifyNativeLinuxIntegerArena(p,"f",changed,options));
      const body=Buffer.from(a.image);body[body.length-1]^=1;
      assert.throws(()=>verifyNativeLinuxIntegerArena(p,"f",body,options));
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
