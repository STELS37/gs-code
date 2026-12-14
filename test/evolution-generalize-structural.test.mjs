import test from "node:test";
import assert from "node:assert/strict";
import {hashObject} from "../src/snapshot.mjs";
import {nativeGraphSchema} from "../src/native-program-codec.mjs";
import {nativeExpressionObjectHash,nativeExpressionGraphStats,encodeNativeExpressionGraph,
  isNativeExpressionGraph,unpackNativeExpressionGraph} from "../src/native-expression-graph.mjs";
import {generalizedGoalFamily,compileGeneralizedRecipe,instantiateGeneralizedRecipe} from "../src/evolution-generalize.mjs";
import {createEvolutionRepairLookup} from "../src/evolution-reuse.mjs";

// Typed structural fixtures exercise graph normalization separately from
// parsing and independent semantic verification (covered by integration tests).
const int=value=>({op:"literal",type:"int",value:String(value)});
const bool=value=>({op:"literal",type:"bool",value});
const variable=name=>({op:"var",type:"int",name});
const expr=(op,...args)=>({op,type:["eq","gte","lt"].includes(op)?"bool":"int",args});
const add=(a,b)=>expr("add",a,b),mul=(a,b)=>expr("mul",a,b);
const call=(callee,...args)=>({op:"call",type:"int",callee,args});
function fn(name,parameters,body,requires=[],ensures=[]){
  const value={name,parameters:parameters.map(name=>({name,type:"int"})),resultType:"int",body,requires,ensures};
  return {...value,semanticHash:hashObject([name,value.parameters,nativeExpressionObjectHash(body),
    requires.map(nativeExpressionObjectHash),ensures.map(nativeExpressionObjectHash)])};
}
const program=(...functions)=>({schema:nativeGraphSchema,functions,semanticHash:hashObject(functions.map(f=>f.semanticHash))});
const goal=(name,result,when=bool(true),domain="baseline")=>({function:name,domain,when,
  ensures:[expr("eq",variable("after.result"),result)]});
const delta=(name,n)=>goal(name,add(variable("before.result"),int(n)));
const patch=(...names)=>({operations:names.map(name=>({target:{function:name,section:"body",path:[]}}))});
const compile=(before,after,goals,...changed)=>compileGeneralizedRecipe(before,after,goals,patch(...changed));
const roots=e=>isNativeExpressionGraph(e)?unpackNativeExpressionGraph(e):[e];
const bodyHash=e=>nativeExpressionObjectHash(roots(e)[0]);

function relativeFixture(name,param,body){
  const a=program(fn(name,[param],body)),b=program(fn(name,[param],add(body,int(3))));
  return {a,b,goals:[delta(name,3)],recipe:compile(a,b,[delta(name,3)],name)};
}
test("goal family ignores names and repetition, preserves types, literals, domain and grouping",()=>{
  const x=goal("f",add(variable("before.result"),variable("arg.x")),expr("gte",variable("arg.x"),int(0)));
  const y=goal("other",add(variable("before.result"),variable("arg.q")),expr("gte",variable("arg.q"),int(0)));
  const compact={function:y.function,domain:y.domain,graph:encodeNativeExpressionGraph([y.when,...y.ensures])};
  assert.equal(generalizedGoalFamily([x,x]),generalizedGoalFamily([compact]));
  assert.notEqual(generalizedGoalFamily([x]),generalizedGoalFamily([{...y,domain:"inputs"}]));
  assert.notEqual(generalizedGoalFamily([delta("f",3)]),generalizedGoalFamily([delta("f",4)]));
  assert.notEqual(generalizedGoalFamily([x,y]),generalizedGoalFamily([x]));
});
test("relative recipe replaces the old return graph with a different typed local graph",()=>{
  const {recipe}=relativeFixture("source","x",add(mul(variable("x"),variable("x")),int(1)));
  assert.equal(recipe.roles[0].relative,true);
  const body=mul(variable("q"),int(7)),target=program(fn("target",["q"],body));
  const found=instantiateGeneralizedRecipe(recipe,target,[delta("target",3)],1);
  assert.equal(found.relativeBodies,1);
  assert.equal(found.operations[0].target.function,"target");
  assert.equal(found.operations[0].expectedNode,nativeExpressionObjectHash(body));
  assert.equal(bodyHash(found.operations[0].expression),nativeExpressionObjectHash(add(body,int(3))));
  const second=relativeFixture("other","r",mul(variable("r"),int(12)));
  assert.equal(recipe.identity,second.recipe.identity,"relative identity is independent of old body and names");
});
test("absolute recipes rename arguments by position and keep exact structural preconditions",()=>{
  const f=fn("f",["x","y"],add(variable("x"),int(0)));
  const next=fn("f",["x","y"],add(variable("x"),variable("y")));
  const goals=[goal("f",add(variable("before.result"),variable("arg.y")))];
  const recipe=compile(program(f),program(next),goals,"f");
  assert.equal(recipe.roles[0].relative,false);
  const body=add(variable("p"),int(0)),target=program(fn("g",["p","q"],body));
  const matching=[goal("g",add(variable("before.result"),variable("arg.q")))];
  const wrongPosition=[goal("g",add(variable("before.result"),variable("arg.p")))];
  assert.equal(generalizedGoalFamily(matching),generalizedGoalFamily(wrongPosition));
  assert.equal(instantiateGeneralizedRecipe(recipe,target,wrongPosition,1),undefined);
  const found=instantiateGeneralizedRecipe(recipe,target,matching,1);
  assert.equal(bodyHash(found.operations[0].expression),nativeExpressionObjectHash(add(variable("p"),variable("q"))));
  assert.equal(instantiateGeneralizedRecipe(recipe,program(fn("g",["p","q"],mul(variable("p"),int(2)))),matching,1),undefined);
});
test("old calls are captured as the local body; new unbound calls do not become portable recipes",()=>{
  const {recipe,a}=relativeFixture("f","x",call("sourceHelper",variable("x")));
  const body=call("localHelper",variable("q"));
  const found=instantiateGeneralizedRecipe(recipe,program(fn("g",["q"],body)),[delta("g",3)],1);
  assert.equal(bodyHash(found.operations[0].expression),nativeExpressionObjectHash(add(body,int(3))));
  assert.equal(compile(a,program(fn("f",["x"],call("unknownHelper",variable("x")))),[delta("f",3)],"f"),undefined);
});
test("multiple typed roles are bound without consuming a strict role's only matching body",()=>{
  const f=fn("f",["x"],add(variable("x"),int(0))),g=fn("g",["z"],mul(variable("z"),int(2)));
  const a=program(f,g),b=program(fn("f",["x"],add(variable("x"),int(3))),fn("g",["z"],add(g.body,int(3))));
  const recipe=compile(a,b,[delta("g",3),delta("f",3)],"f","g");
  const p=fn("strict",["p"],add(variable("p"),int(0))),q=fn("relative",["q"],mul(variable("q"),int(9)));
  const target=program(q,p),goals=[delta("relative",3),delta("strict",3),delta("strict",3)];
  assert.equal(instantiateGeneralizedRecipe(recipe,target,goals,1),undefined);
  const result=instantiateGeneralizedRecipe(recipe,target,goals,2);
  assert.equal(result.operations.length,2);
  assert.equal(result.relativeBodies,1);
  assert.deepEqual(result.operations.map(op=>op.target.function),["relative","strict"]);
  assert.equal(bodyHash(result.operations[0].expression),nativeExpressionObjectHash(add(q.body,int(3))));
  assert.equal(bodyHash(result.operations[1].expression),nativeExpressionObjectHash(add(variable("p"),int(3))));
});
test("deep shared expressions remain compact throughout relative instantiation",()=>{
  let body=variable("x");for(let i=0;i<56;i++)body=add(body,body);
  const {recipe}=relativeFixture("f","x",body);
  assert.ok(recipe.roles[0].template.nodes.length<=3);
  let other=variable("q");for(let i=0;i<60;i++)other=mul(other,other);
  const result=instantiateGeneralizedRecipe(recipe,program(fn("g",["q"],other)),[delta("g",3)],1);
  const wire=result.operations[0].expression;
  assert.ok(isNativeExpressionGraph(wire));
  assert.ok(nativeExpressionGraphStats(wire).nodes<70);
  assert.ok(JSON.stringify(wire).length<10000);
  assert.equal(bodyHash(wire),nativeExpressionObjectHash(add(other,int(3))));
});
test("lookup prioritizes exact edits, lazily indexes renamed tasks and caches sparse general recipes",()=>{
  const {a,b,goals}=relativeFixture("f","x",mul(variable("x"),int(2)));
  const records=new Map([["experiment",{id:"experiment",baseline:"before",candidate:"after",goals}],
    ["before",{semanticHash:a.semanticHash}],["after",{semanticHash:b.semanticHash}]]);
  let reads=0,verdict="positive";
  const lookup=createEvolutionRepairLookup({experiments:["experiment"],summary:key=>records.get(key),
    read:key=>{reads++;return key==="before"?a:b;},readProgram:p=>p,
    evidenceFor:()=>[{id:"receipt",verdict,evaluator:"current"}],evaluatorIdentity:()=>"current"});
  const exact=[...lookup.lookup({program:a,goals,maxSites:1})];
  assert.equal(exact.length,1);assert.equal(exact[0].match,"exact-task");assert.equal(reads,2);
  const local=program(fn("g",["q"],mul(variable("q"),int(17)))),task=[delta("g",3)];
  const request={program:local,goals:task,maxSites:1};
  const first=[...lookup.lookup(request)];
  assert.equal(first.length,1);assert.equal(first[0].match,"generalized");assert.equal(first[0].evidence,"receipt");
  assert.equal(reads,4);
  const expected=structuredClone(first[0].operations);
  first[0].operations[0].expression={op:"literal",type:"int",value:"0"};
  assert.deepEqual([...lookup.lookup(request)][0].operations,expected);assert.equal(reads,4);
  verdict="negative";
  assert.deepEqual([...lookup.lookup(request)],[]);assert.equal(reads,4);
});
