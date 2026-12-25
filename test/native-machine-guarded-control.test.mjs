import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {compileMigratedToLinuxElf} from "../src/migration-native-elf.mjs";
import {verifyScalarControlRefinement} from "../src/native-machine-verify.mjs";
import {machineDomain} from "../src/native-machine-domain.mjs";

const num=v=>({op:"literal",type:"int",value:String(v)});
const vr=n=>({op:"var",type:"int",name:n});
const op=(name,args,type="int")=>({op:name,type,args});

function guardedReadEq(lenVar,lenVal,idx,charVar,expectedChar,fallback,swapped){
  const read=op("if",[
    op("and",[op("gte",[num(idx),num(0)],"bool"),op("lt",[num(idx),vr(lenVar)],"bool")],"bool"),
    vr(charVar),
    num(fallback)
  ]);
  const eq=swapped?op("eq",[num(expectedChar),read],"bool"):op("eq",[read,num(expectedChar)],"bool");
  return op("and",[op("eq",[vr(lenVar),num(lenVal)],"bool"),eq],"bool");
}

test("verifyScalarControlRefinement accepts guarded text_at with different dead fallbacks and swapped eq",()=>{
  const params=[{name:"len",type:"int"},{name:"c0",type:"int"}];
  const expected=op("if",[guardedReadEq("len",3,0,"c0",112,112,false),num(1),num(0)]);
  const actual=op("if",[guardedReadEq("len",3,0,"c0",112,102,true),num(1),num(0)]);
  const fn={name:"guarded_eq",parameters:params,resultType:"int",requires:[],ensures:[],body:expected};
  const domain=machineDomain(fn,"x86_64-sysv");
  const res=verifyScalarControlRefinement(fn,{instructions:10,controlInstructions:4},actual,domain,"x86_64-sysv",{range:[0n,1n],decisions:[],leaves:[]});
  assert.equal(res.straightLineControl,true);
  assert.equal(res.semanticRefutation?.method,"exact-guarded-control-equivalence-v1");
});

test("verifyScalarControlRefinement accepts coalesced interval run vs per-index equality chain",()=>{
  const params=[{name:"i",type:"int"}];
  const unrolled=op("if",[op("eq",[vr("i"),num(2)],"bool"),num(48),
    op("if",[op("eq",[vr("i"),num(1)],"bool"),num(48),
      op("if",[op("eq",[vr("i"),num(0)],"bool"),num(48),num(-1)])])]);
  const coalesced=op("if",[
    op("and",[op("gte",[vr("i"),num(0)],"bool"),op("lte",[vr("i"),num(2)],"bool")],"bool"),
    num(48),num(-1)]);
  // Wrap in 2-branch lookup so both chains have >=2 entries
  const expected=op("if",[op("eq",[vr("i"),num(3)],"bool"),num(97),unrolled]);
  const actual=op("if",[op("eq",[vr("i"),num(3)],"bool"),num(97),coalesced]);
  const fn={name:"coalesced_lookup",parameters:params,resultType:"int",requires:[],ensures:[],body:expected};
  const domain=machineDomain(fn,"x86_64-sysv");
  const res=verifyScalarControlRefinement(fn,{instructions:12,controlInstructions:6},actual,domain,"x86_64-sysv",{range:[-1n,97n],decisions:[],leaves:[]});
  assert.equal(res.straightLineControl,true);
  assert.equal(res.semanticRefutation?.method,"exact-guarded-control-equivalence-v1");
});

test("verifyScalarControlRefinement rejects mismatched lookup constant",()=>{
  const params=[{name:"i",type:"int"}];
  const expected=op("if",[op("eq",[vr("i"),num(3)],"bool"),num(97),
    op("if",[op("eq",[vr("i"),num(0)],"bool"),num(48),num(-1)])]);
  const actual=op("if",[op("eq",[vr("i"),num(3)],"bool"),num(98),
    op("if",[op("eq",[vr("i"),num(0)],"bool"),num(48),num(-1)])]);
  const fn={name:"bad_lookup",parameters:params,resultType:"int",requires:[],ensures:[],body:expected};
  const domain=machineDomain(fn,"x86_64-sysv");
  assert.throws(()=>verifyScalarControlRefinement(fn,{instructions:6,controlInstructions:2},actual,domain,"x86_64-sysv",{range:[-1n,98n],decisions:[],leaves:[]}));
});

test("GreenChat location_map_assets.ts::contentType compiles and verifies cleanly",{skip:!existsSync("/srv/projects/green_chat/server/src/core/location_map_assets.ts")},async()=>{
  const src=readFileSync("/srv/projects/green_chat/server/src/core/location_map_assets.ts","utf8");
  const res=await compileMigratedToLinuxElf(src,{file:"location_map_assets.ts",name:"contentType",pureGsBackend:true,safeNumberAsInt:true});
  assert.equal(res.status,"verified");
  assert.equal(res.elf.zeroDependency,true);
});
