import test from "node:test";
import assert from "node:assert/strict";
import {verifyGreenChatFormulaContracts} from "../integration/native-formula-checker/greenchat.mjs";
test("source-bound GS kernel checks existing GreenChat scalar helpers without editing application code",()=>{
  const report=verifyGreenChatFormulaContracts();
  assert.equal(report.checkedContracts,4);assert.equal(report.sourceModified,false);
  assert.ok(report.nativeArithmeticBranches>0);assert.equal(report.changedHelper.status,"rejected");
  for(const result of report.checked)assert.equal(result.native.status,"verified");
});
