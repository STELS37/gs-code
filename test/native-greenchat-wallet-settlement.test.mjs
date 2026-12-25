import assert from "node:assert/strict";
import test from "node:test";
import {verifyGreenChatWalletSettlement} from "../integration/greenchat/verify-wallet-settlement.mjs";

test("GreenChat wallet settlement & escrow contract proves natively and lowers to verified standalone Linux ELFs",async()=>{
  const receipt=await verifyGreenChatWalletSettlement();
  assert.equal(receipt.proof.status,"proven");
  assert.equal(receipt.proof.solverInitialized,false);
  if(process.platform==="linux"&&process.arch==="x64"){
    assert.equal(Object.keys(receipt.elfs).length,7);
    for(const [name,info] of Object.entries(receipt.elfs)){
      assert.equal(info.verified,true,name);
      assert.ok(info.bytes>0&&info.bytes<4096,`${name}: ${info.bytes} bytes`);
    }
  }
});
