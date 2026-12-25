// Compare the same actual preview response with and without an eagerly
// serialized complete execution receipt. No timing or external UI claim.
import assert from "node:assert/strict";
import {createNativeApplication} from "../src/native-application.mjs";
import {createNativeRendererProtocol} from "../src/native-app-desktop.mjs";
const count=Number(process.argv[2]??256);
if(!Number.isSafeInteger(count)||count<1)throw new Error("Expected a positive reserve field count");
const fields=Array.from({length:count},(_,i)=>"state reserve"+i+":int;");
const model=["state count:int;",...fields,"op inc(n:int) set count = before.count + arg.n;",
  'screen "Sparse";','value counter "Counter" state.count;','action add "Add" inc;','end;'].join("\n");
const initial={count:"0",...Object.fromEntries(fields.map((_,i)=>["reserve"+i,String(i)]))};
const app=await createNativeApplication({model,storePath:":memory:",initialState:initial,solver:"native"});
try{
  const protocol=createNativeRendererProtocol(app),init=protocol.initialize();
  const preview=protocol.receive({type:"invoke",id:1,revision:0,mode:"preview",action:"add",arguments:{n:"1"}});
  const details=protocol.receive({id:2,type:"details"});
  assert.equal(preview.status,"preview");
  assert.deepEqual(preview.preview,[{id:"counter",slot:"value",value:"1"}]);
  assert.equal(details.receipt.status,"ok");
  assert.equal(app.snapshot().revision,0);
  assert.equal(init.slots.length,1);
  const bytes=value=>Buffer.byteLength(JSON.stringify(value));
  const compact=bytes(preview),eager=bytes({...preview,result:details.receipt});
  console.log(JSON.stringify({stateFields:count+1,initialBoundSlots:init.slots.length,previewSlots:preview.preview.length,
    compactResponseBytes:compact,sameResponseWithFullReceiptBytes:eager,fullReceiptBytes:bytes(details.receipt),ratio:eager/compact,
    scope:"Same preview and receipt; UTF-8 JSON bytes, excludes framing, startup, rendering, details requests and execution time."},null,2));
}finally{app.close();}
