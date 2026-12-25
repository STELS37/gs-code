import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {test} from "node:test";
import {Client} from "../src/zero-dep-mcp-client.mjs";
import {StdioClientTransport} from "../src/zero-dep-mcp-client.mjs";
import {compileNativeModules} from "../src/native-source.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {openNativeStore} from "../src/native-store.mjs";

test("existing MCP clients export ownership from the appended store revision",async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),"gs-admit-mcp-"));
  const store=openNativeStore(dir,{backend:"native"});
  const first={path:"selfhost/test-base.gs",source:"fn base(x:int) -> int = x + 1;"};
  const added={path:"selfhost/test-added.gs",source:"fn added(x:int) -> int = base(x) + 2;"};
  const {program,moduleLayout}=compileNativeModules([first],{schema:nativeGraphSchema});
  const clients=[];
  try{
    store.initialize(program,{moduleLayout});
    for(const name of ["reader-a","reader-b"]){
      const client=new Client({name,version:"1"});
      clients.push(client);
      await client.connect(new StdioClientTransport({command:process.execPath,args:[
        fileURLToPath(new URL("../src/mcp-stdio.mjs",import.meta.url)),"--native-store",dir]}));
    }
    const exportModules=(client,expectedRevision,moduleBaseRevision)=>client.callTool({name:"gs_native_export",
      arguments:{expectedRevision,format:"modules",...(moduleBaseRevision===undefined?{}:{moduleBaseRevision})}});
    for(const c of clients){
      const initial=await exportModules(c,0,0);
      assert.notEqual(initial.isError,true,JSON.stringify(initial));
      assert.deepEqual(initial.structuredContent.modules.map(m=>m.path),[first.path]);
    }
    await store.admitModules(0,[added]);
    for(const c of clients){
      assert.equal((await exportModules(c,1)).isError,true);
      const refresh=await c.callTool({name:"gs_native_refresh",arguments:{}});
      assert.notEqual(refresh.isError,true,JSON.stringify(refresh));
      const next=await exportModules(c,1);
      assert.notEqual(next.isError,true,JSON.stringify(next));
      assert.equal(next.structuredContent.baseRevision,1);
      assert.deepEqual(next.structuredContent.modules.map(m=>m.path),[first.path,added.path]);
      assert.deepEqual(next.structuredContent.modules[1].dependencies,[first.path]);
      assert.equal(next.structuredContent.semanticHash,store.checkout(1).program.semanticHash);
      assert.equal((await exportModules(c,1,0)).isError,true);
    }
    assert.deepEqual(store.moduleLayout(0).modules.map(m=>m.path),[first.path]);
  }finally{
    await Promise.allSettled(clients.map(c=>c.close()));
    store.close();
    await rm(dir,{recursive:true,force:true});
  }
});
