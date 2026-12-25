// Primitive type constraints over indexed source. The native solver
// owns traversal, cycle detection and type decisions. The adapter
// resolves source-owned symbol IDs and encodes canonical rule selections;
// full structural types and lexical closures still use the reference
// validator. No result type is copied from a compiled program.
import {nativeFunctions as gs} from "../scripts/legacy-archive/generated/native-type-graph.mjs";
import {nativeTypeCode,nativeTypeName,nativeIterationRule} from "./native-values.mjs";
import {parseNativeExpressionWindow} from "./native-parser-graph.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";

const fail=m=>{throw new Error("GS indexed type graph: "+m);};
const opcodes=Object.freeze({add:3,sub:3,mul:3,lt:4,lte:4,gt:4,gte:4,eq:5,ne:5,
  and:6,or:6,neg:7,not:8,if:9,text_len:10,text_at:11,text_slice:12,text_concat:13,
  ints_len:14,ints_get:15,ints_concat:16,ints_set:17});
export function prepareNativeIndexedTypes(source,index){
  const {declarations,tokenBuffer,symbols}=index;
  if(!Array.isArray(symbols)||symbols.length!==Number(tokenBuffer[1])+1)fail("expected native symbol identities");
  const names=new Map(),reverse=new Map(),rows=[],labels=[],functions=new Map(),
    exactTokens=tokenBuffer.map(BigInt);
  for(let i=0;i<symbols.length-1;i++){
    const id=symbols[i];if(!id)continue;
    const at=8+7*i,name=source.slice(Number(tokenBuffer[at+5]),Number(tokenBuffer[at+6]));
    if(names.has(name)&&names.get(name)!==id||reverse.has(id)&&reverse.get(id)!==name)fail("inconsistent symbol identity");
    names.set(name,id);reverse.set(id,name);
  }
  const add=(op,args=[],label="expression")=>{
    if(args.length>3)fail("invalid type operand count");
    rows.push([op,...args,...Array(3-args.length).fill(0)]);labels.push(label);return rows.length;
  };
  const literals=new Map();
  function literal(code){
    code=Number(code);if(code<1||code>4)fail("unsupported structural type");
    if(!literals.has(code))literals.set(code,add(1,[code],"type "+nativeTypeName(code)));
    return literals.get(code);
  }
  function type(span){
    if(!span||span.end!==span.start+1)fail("structural type requires canonical frontend");
    const code=nativeTypeCode(source.slice(span.sourceStart,span.sourceEnd));
    if(!code)fail("unknown primitive type");
    return literal(code);
  }
  const eq=(a,b,label)=>add(18,[a,b],label);
  for(const d of declarations){
    const symbol=symbols[d.nameToken];
    if(!symbol||functions.has(symbol))fail("duplicate function "+d.name);
    const params=[],scope=new Map();
    for(const p of d.parameters){
      const id=symbols[p.nameToken];
      if(!id||scope.has(id))fail("duplicate parameter "+p.name);
      const node=type(p.type);scope.set(id,node);params.push(node);
    }
    const result=d.resultType?type(d.resultType):add(0,[],"result of "+d.name);
    functions.set(symbol,{d,params,scope,result,explicit:!!d.resultType});
  }
  function expression(root,scope,label){
    return mapNativeExpressionGraph([root],(e,args)=>{
      if(e.op==="literal")return literal(e.type==="text"?3:typeof e.value==="boolean"?2:1);
      if(e.op==="var"){
        const v=scope.get(names.get(e.name));if(!v)fail("unknown variable "+e.name+" in "+label);
        return v;
      }
      if(e.op==="ints"){
        for(const a of args)eq(a,literal(1),label+" integer element");
        return literal(4);
      }
      if(e.op==="call"||["iterate","fold","map_ints"].includes(e.op)){
        const symbol=names.get(e.callee),callee=functions.get(symbol);
        if(!callee||scope.has(symbol))fail("unknown or shadowed callable "+e.callee);
        let parameters=args,result=callee.result;
        if(e.op!=="call"){
          const rule=nativeIterationRule(e.op);
          if(!rule||args.length<rule.minimum)fail("invalid iteration "+e.op);
          const resolve=code=>code===-1?args[1]:literal(code);
          if(rule.firstA)add(19,[args[0],literal(rule.firstA),literal(rule.firstB)],label+" iteration source");
          parameters=[...rule.prefix.map(resolve),...args.slice(rule.minimum)];
          eq(callee.result,resolve(rule.step),label+" step result");
          result=resolve(rule.result);
        }
        if(parameters.length!==callee.params.length)fail("argument count of "+e.callee);
        parameters.forEach((a,i)=>eq(a,callee.params[i],label+" argument "+(i+1)+" of "+e.callee));
        return add(2,[result],label+" call "+e.callee);
      }
      const code=opcodes[e.op];
      if(!code)fail("operation requires canonical frontend: "+e.op);
      const arity=Number(gs.tg_arity(BigInt(code)));
      if(args.length!==arity)fail("invalid operands for "+e.op);
      return add(code,args,label+" "+e.op);
    })[0];
  }
  for(const f of functions.values()){
    const {d,scope,result,explicit}=f,postScope=new Map(scope);
    const resultSymbol=names.get("result");if(resultSymbol)postScope.set(resultSymbol,result);
    const clauses=d.clauses.map(c=>({c,raw:parseNativeExpressionWindow(source,exactTokens,c.start,c.end).expression}));
    const body=clauses.find(x=>x.c.kind==="body");
    if(clauses.filter(x=>x.c.kind==="body").length>1)fail("multiple function bodies");
    let inferred;
    if(body)inferred=expression(body.raw,scope,d.name+" body");
    else if(!explicit){
      for(const {c,raw} of clauses){
        if(c.kind!=="ensures"||raw.op!=="eq")continue;
        const [a,b]=raw.args,other=a.op==="var"&&a.name==="result"?b:b.op==="var"&&b.name==="result"?a:null;
        if(!other)continue;
        let usesResult=false;
        mapNativeExpressionGraph([other],e=>{if(e.op==="var"&&e.name==="result")usesResult=true;});
        if(!usesResult){inferred=expression(other,scope,d.name+" constructive result");break;}
      }
      if(inferred===undefined)fail("result needs constructive type inference of "+d.name);
    }
    if(inferred!==undefined){
      if(explicit)eq(result,inferred,d.name+" result");
      else rows[result-1]=[2,inferred,0,0];
    }
    for(const {c,raw} of clauses)if(c.kind!=="body")
      eq(expression(raw,c.kind==="ensures"?postScope:scope,d.name+" "+c.kind),literal(2),d.name+" contract");
  }
  if(rows.some(r=>r[0]===0))fail("unresolved result type");
  return {graph:rows.flat(),count:rows.length,labels,results:[...functions.values()].map(f=>({name:f.d.name,node:f.result})),
    workspace:Number(gs.tg_capacity(BigInt(rows.length)))};
}
export function decodeNativeIndexedTypes(plan,state){
  if(state.length!==plan.workspace)fail("invalid type state extent");
  const status=Number(state[0]),id=Number(state[4]);
  if(status!==1)fail((status===2?"inconsistent type":status===3?"cyclic type dependency":"invalid or incomplete graph")+
    " at "+(plan.labels[id-1]??id));
  if(Number(state[3])!==plan.count)fail("incomplete type solution");
  const types=Array.from({length:plan.count},(_,i)=>{
    const type=nativeTypeName(state[9+2*i]);
    if(Number(state[8+2*i])!==2||!type)fail("invalid solved type");return type;
  });
  return Object.fromEntries(plan.results.map(f=>[f.name,types[f.node-1]]));
}
export function inferNativeIndexedTypes(source,index){
  const plan=prepareNativeIndexedTypes(source,index);
  const state=gs.tg_solve(Array(plan.workspace).fill(0n),plan.graph.map(BigInt),BigInt(plan.count));
  return {types:decodeNativeIndexedTypes(plan,state),plan};
}
