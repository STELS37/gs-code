// Exercise the actual GS-authored compiler semantics and GreenChat contract.
// These are context/storage tests, not claims about deployed app latency.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import path from "node:path";
import {tmpdir} from "node:os";
import {compileNative} from "../src/native-language.mjs";
import {nativeGraphSchema,exportNativeProgramGraph} from "../src/native-program-codec.mjs";
import {verifyNativeContextMembership} from "../src/native-context-membership.mjs";
import {createNativeResourcePool} from "../src/native-resources.mjs";
import {openNativeStore} from "../src/native-store.mjs";
const semantic=({storageRead,...r})=>r;
const reads=r=>(r.storageRead.programReads??0)+(r.storageRead.programPageReads??0);

for(const [name,file] of [["compiler-semantics","../src/selfhost/semantics.gs"],
  ["greenchat-message-contract","../integration/greenchat/message-contract.gs"]])
  for(const transport of ["dag","objects","source"])
    test(`${name}: ${transport} retains exact independently authenticated projection across eviction`,t=>{
      const source=readFileSync(new URL(file,import.meta.url),"utf8"),program=compileNative(source,{schema:nativeGraphSchema});
      const graph=exportNativeProgramGraph(program),dir=mkdtempSync(path.join(tmpdir(),"gs-app-context-reuse-"));
      t.after(()=>rmSync(dir,{recursive:true,force:true}));
      const resources=createNativeResourcePool({maxBytes:4*1024*1024}),options={backend:"native",resources,
        indexCheckpoints:false,autoCompact:false};
      const store=openNativeStore(dir,options);t.after(()=>store.close());store.initialize(program);
      const query={limit:program.functions.length,mode:"implementation",transport,includeMembership:true};
      const cold=store.context(query),warm=store.context(query);
      assert.ok(reads(cold)>0);assert.equal(reads(warm),0);
      assert.deepEqual(semantic(warm),semantic(cold));
      const receipt=verifyNativeContextMembership(warm,{expectedRoot:graph.root,
        requiredNames:program.functions.map(f=>f.name),requireExpressions:transport!=="source"});
      assert.equal(receipt.status,"authenticated");
      // Text is a presentation, not an expression witness. Cache reuse may
      // authenticate descriptors, never silently upgrade the source view.
      if(transport==="source")assert.throws(()=>verifyNativeContextMembership(warm,
        {expectedRoot:graph.root,requireExpressions:true}),/source presentation is not authenticated/);
      const isolated=structuredClone(warm);isolated.functions[0].name="tampered";
      assert.throws(()=>verifyNativeContextMembership(isolated,{expectedRoot:graph.root}));
      assert.deepEqual(semantic(store.context(query)),semantic(cold));
      resources.setBudget(0);
      const evicted=store.context(query);
      assert.ok(reads(evicted)>0);assert.deepEqual(semantic(evicted),semantic(cold));
      assert.equal(resources.stats().estimatedBytes,0);
      store.close();
      const reopened=openNativeStore(dir,options);
      try{
        assert.deepEqual(semantic(reopened.context(query)),semantic(cold));
        assert.deepEqual(exportNativeProgramGraph(reopened.head().program),graph);
      }finally{reopened.close();}
    });
