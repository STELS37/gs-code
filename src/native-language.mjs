import { createHash } from "node:crypto";
import { pathSegmentArity, pathCoordinateKey, nativePathTopology } from "./native-path.mjs";
import { canonical, hashObject } from "./snapshot.mjs";
import { nativeFunctions as typeKernel } from "../scripts/legacy-archive/generated/native-types.mjs";
import { nativeTypes, isNativeType, isNativeRecordType, nativeRecordFields, nativeRecordType, nativeSequenceType, nativeSequenceElementType, isNativeGenericSequenceType, nativeGenericSequenceType, nativeSequenceValue, persistentNativeSequenceValue, nativeChoiceType, nativeChoiceCases, nativeCaseType, isNativeChoiceType, nativeVariantType, variant, nativeFieldName, nativeFieldType, nativeRecordValueObject, nativeTypeCode as typeCode, nativeTypeName, nativeValueType, nativePrimitives, nativeWordPrimitives, iterationPrimitives, isNativeInvocation, isNativeIteration, invocationSignature, encodeNativeValue, nativeRuntimePrimitives, nativeRuntimeIterationPrimitives, nativeEqual } from "./evolution.mjs";
import { countedRecurrence, countedFoldRecurrence, executeStateRecurrence } from "./evolution.mjs";
import { nativePolynomialDemandPlan, createNativePolynomialAdmission, admitNativePolynomialOperand, executeNativePolynomialDemand, shareNativeExpressionRoots, nativeExpressionReferenceStats, evaluateNativeGraph, everyNativeGraph, mapNativeExpressionGraph, nativeExpressionObjectHash } from "./evolution.mjs";
import { recurrencePolynomialTerms, termExpression } from "./evolution.mjs";
import { nativeConstructiveResults, nativeDefaultExpression, nativePointwiseEquation } from "./evolution.mjs";
import { nativeSequenceBuilderPlan, executeNativeAppend, tryNativeOwnedRegion } from "./evolution.mjs";
import { lexNative, lexNativeRevision } from "./native-parser-graph.mjs";
import { createNativeExpressionParser } from "./native-parser.mjs";
import { nativeLazyOperators, nativeStrictOperators } from "./native-semantics.mjs";
import { isNativePersistentSequence, persistentNativeSequence, knownNativeSequence, isNativePersistentStorage } from "./cli.mjs";
import { nativeGraphSchema, nativeFunctionObject, nativeFunctionIndex, nativeProgramRoot, isNativeProgramGraph, importNativeProgramGraph } from "./evolution.mjs";
import { nativeFunctions as algebra } from "../scripts/legacy-archive/generated/native-linear.mjs";

// Native GS Code v0: compact typed, pure expression functions.
// The compiler emits position-independent semantic IR; int is mathematical BigInt.



let _reserved;
const getReserved=()=>_reserved??=new Set(["fn","int","bool","text","requires","ensures","true","false","result",...Object.keys(nativePrimitives),...Object.keys(iterationPrimitives).filter(name=>name!=="map"&&name!=="filter")]);
const types=Object.freeze({has:t=>isNativeType(t)});
const int=(value)=>({op:"literal",type:"int",value:BigInt(value).toString()});
const bool=(value)=>({op:"literal",type:"bool",value});
const text=(value)=>({op:"literal",type:"text",value});
const fail=(message,pos)=>{throw new Error("GS "+message+(pos===undefined?"":" at offset "+pos));};
// Operator semantics are implemented in src/selfhost/types.gs. The host
// maps syntax and type names to its typed ABI; both frontends use these rules.
let _operatorRules;
const getOperatorRules=()=>_operatorRules??=Object.freeze({
  if:typeKernel.type_conditional,not:typeKernel.type_not,neg:typeKernel.type_neg,
  and:typeKernel.type_logical,or:typeKernel.type_logical,
  eq:typeKernel.type_equality,ne:typeKernel.type_equality,
  add:typeKernel.type_arithmetic,sub:typeKernel.type_arithmetic,mul:typeKernel.type_arithmetic,
  lt:typeKernel.type_order,lte:typeKernel.type_order,gt:typeKernel.type_order,gte:typeKernel.type_order,
  text_len:typeKernel.type_text_len,text_at:typeKernel.type_text_at,
  text_slice:typeKernel.type_text_slice,text_concat:typeKernel.type_text_concat,
  ints_len:typeKernel.type_ints_len,ints_get:typeKernel.type_ints_get,ints_concat:typeKernel.type_ints_concat,ints_set:typeKernel.type_ints_set,
  ...Object.fromEntries(Object.entries(nativeWordPrimitives).map(([op,fn])=>[op,fn.length===1?typeKernel.type_neg:
    fn.length===2?typeKernel.type_arithmetic:
    (a,b,c)=>typeKernel.type_arithmetic(typeKernel.type_arithmetic(a,b),c)]))
});
function checked(op,args,pos){
  if(op==="variant"){
    const [label,tag,value]=args,type=label?.op==="literal"&&label.type==="text"?label.value:undefined;
    if(args.length!==3||tag?.op!=="literal"||tag.type!=="text"||
      nativeCaseType(type,tag.value)!==value?.type||!value)fail("invalid choice constructor",pos);
    return {op,type,args};
  }
  if(op==="is_case"||op==="case_get"){
    const [value,tag,fallback]=args,payload=tag?.op==="literal"&&tag.type==="text"?nativeCaseType(value?.type,tag.value):undefined;
    if(!payload||(op==="is_case"?args.length!==2:args.length!==3||fallback.type!==payload))
      fail("incompatible choice projection "+op,pos);
    return {op,type:op==="is_case"?"bool":payload,args};
  }
  if(op==="seq"){
    const [label,...values]=args,element=label?.op==="literal"&&label.type==="text"?label.value:undefined;
    if(!isNativeType(element)||values.some(v=>v.type!==element))fail("incompatible sequence element types",pos);
    if(element==="int")return checked("ints",values,pos);
    return {op,type:nativeSequenceType(element),args};
  }
  if(["seq_len","seq_get","seq_concat","seq_set"].includes(op)){
    const a=args[0]?.type,element=nativeSequenceElementType(a);
    if(!element)fail("expected sequence operand for "+op,pos);
    if(a==="ints")return checked("ints"+op.slice(3),args,pos);
    const ok=op==="seq_len"?args.length===1:op==="seq_concat"?args.length===2&&args[1].type===a:
      args.length===3&&args[1].type==="int"&&args[2].type===element;
    if(!ok)fail("incompatible operands for "+op,pos);
    return {op,type:op==="seq_len"?"int":op==="seq_get"?element:a,args};
  }
  if(op==="record"){
    const fields=[],names=new Set();
    if(args.length%2)fail("record fields require names and values",pos);
    for(let i=0;i<args.length;i+=2){
      const label=args[i];
      if(label.op!=="literal"||label.type!=="text"||!nativeFieldName(label.value)||names.has(label.value))
        fail("invalid or duplicate record field "+label.value,pos);
      names.add(label.value);fields.push({name:label.value,type:args[i+1].type});
    }
    // Named products are unordered values. Canonicalize call-free
    // constructions by field name; preserve the order of eager
    // invocations, which may have distinct failing preconditions.
    if(fields.length>1){
      let calls=false;
      mapNativeExpressionGraph(args.filter((_,i)=>i%2===1),node=>{if(isNativeInvocation(node))calls=true;});
      if(!calls){
        const order=fields.map((f,i)=>({name:f.name,i})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
        args=order.flatMap(({i})=>[args[2*i],args[2*i+1]]);
      }
    }
    return {op,type:nativeRecordType(fields),args};
  }
  if(op==="field"){
    const [value,label]=args,type=args.length===2&&label.op==="literal"&&label.type==="text"?
      nativeFieldType(value.type,label.value):undefined;
    if(!type)fail("unknown or nonstatic record field "+label?.value,pos);
    return {op,type,args};
  }
  // Structural equality and selection use the exact canonical type, not
  // a lossy numeric code for all record shapes.
  if((op==="eq"||op==="ne")&&args.length===2&&(isNativeRecordType(args[0].type)||isNativeGenericSequenceType(args[0].type)||isNativeChoiceType(args[0].type))&&args[0].type===args[1].type)
    return {op,type:"bool",args};
  if(op==="if"&&args.length===3&&args[0].type==="bool"&&(isNativeRecordType(args[1].type)||isNativeGenericSequenceType(args[1].type)||isNativeChoiceType(args[1].type))&&args[1].type===args[2].type)
    return {op,type:args[1].type,args};
  if(op==="ints"){
    if(args.some(a=>a.type!=="int"))fail("incompatible operands for ints",pos);
    return {op,type:"ints",args};
  }
  const rules=getOperatorRules(),rule=Object.hasOwn(rules,op)?rules[op]:undefined;
  if(!rule||args.length!==rule.length)fail("incompatible operands for "+op,pos);
  const a=typeCode(args[0].type);
  const code=args.length===1?rule(a):args.length===2?rule(a,typeCode(args[1].type)):
    rule(a,typeCode(args[1].type),typeCode(args[2].type));
  const type=nativeTypeName(code);
  if(!type)fail("incompatible operands for "+op,pos);
  return {op,type,args};
}
// Retype only the result variable in a canonical contract. The ordinary
// operator kernel determines whether another result type is admissible.
// Export uses this to elide an annotation only when the contract determines it.
export function nativeContractResultTypes(ensures){
  return nativeTypes.filter(type=>{
    try{
      return mapNativeExpressionGraph(ensures,(e,args)=>{
        if(e.op==="literal")return e;
        if(e.op==="var")return e.name==="result"?{...e,type}:e;
        return checked(e.op,args);
      }).every(e=>e.type==="bool");
    }catch(error){
      if(String(error.message).startsWith("GS "))return false;
      throw error;
    }
  });
}
function checkedInvocation(op,callee,args,signature,pos){
  if(op==="seq_map"||op==="seq_filter")op=op.slice(4);
  if(op==="fold"&&isNativeGenericSequenceType(args[0]?.type))op="seq_fold";
  if(op==="map"&&args[0]?.type==="ints"&&signature.resultType==="int")op="map_ints";
  const shape=invocationSignature(op,args,signature.resultType);
  if(!shape||shape.parameters.length!==signature.parameterTypes.length||
    shape.parameters.some((t,i)=>t!==signature.parameterTypes[i])||
    shape.stepResult!==undefined&&shape.stepResult!==signature.resultType)
    fail("argument types do not match "+callee,pos);
  return {op,type:shape.resultType??signature.resultType,callee,args};
}
// Model expressions share the actual function parser. Record external
// environment reads, including absent dotted names and grammar probes.
const modelExpressionRevision=Symbol("GS model expression revision");
const modelSourceExpressions=new WeakSet(),modelValidatedExpressions=new WeakMap();
function observedModelScope(values,reads,shadowed=new Set()){
  function observe(name){
    if(!shadowed.has(name)&&!reads.has(name))
      reads.set(name,{present:values.has(name),value:values.get(name)});
  }
  return {
    has(name){observe(name);return values.has(name);},
    get(name){observe(name);return values.get(name);},
    set(name,value){shadowed.add(name);values.set(name,value);},
    cloneObservedScope(){return observedModelScope(new Map(values),reads,new Set(shadowed));}
  };
}
function modelReadsMatch(reads,env){
  for(const [name,{present,value}] of reads)
    if(env.has(name)!==present||!Object.is(env.get(name),value))return false;
  return true;
}
function matchingModelReceipt(revision,ts,i,env,min,depth,allowCalls){
  const prior=revision.prior;if(!prior||i>=ts.length)return;
  const start=ts[i].pos,delta=revision.lexical.source.length-prior.lexical.source.length;
  for(const pos of delta?[start,start-delta]:[start]){
    const old=prior.entries.get(pos);
    if(!old||old.min!==min||old.depth!==depth||old.allowCalls!==allowCalls)continue;
    const previous=prior.lexical.tokens,extent=old.observed-old.startToken;
    if(i+extent>=ts.length)continue;
    // Compare all observed tokens and coordinates, including lookahead.
    let same=true;
    for(let j=0;j<=extent;j++){
      const a=previous[old.startToken+j],b=ts[i+j];
      if(a.s!==b.s||a.pos-pos!==b.pos-start){same=false;break;}
    }
    if(same&&modelReadsMatch(old.reads,env))return old;
  }
}
function nativeParser(source,variableName,inlineStep,{tokens,signatures=new Map(),deferReturns=false,bindingTrace,[modelExpressionRevision]:revision}={}){
  if(typeof source!=="string")fail("expected source text");
  const ts=tokens??revision?.lexical.tokens??lexNative(source);let i=0,usedBinding=false,observation;
  function observedToken(index){
    const at=Math.min(index,ts.length-1);
    if(observation&&at>observation.observed)observation.observed=at;
    return ts[at];
  }
  const peek=revision?(offset=0)=>observedToken(i+offset).s:(offset=0)=>ts[Math.min(i+offset,ts.length-1)].s;
  const take=revision?()=>observedToken(i++):()=>ts[Math.min(i++,ts.length-1)];
  const match=s=>peek()===s?(take(),true):false;
  const need=s=>{const t=take();if(t.s!==s)fail("expected "+JSON.stringify(s)+", got "+JSON.stringify(t.s),t.pos);};
  const ident=(allowReserved=false)=>{const t=take();if(!/^[A-Za-z_][A-Za-z_0-9]*$/.test(t.s)||(!allowReserved&&getReserved().has(t.s)))fail("expected identifier",t.pos);return t.s;};
  function type(){
    const t=take();
    if(t.s==="seq"){need("(");const element=type();need(")");return nativeSequenceType(element);}
    if(t.s==="record"||t.s==="choice"){
      need("(");const fields=[],names=new Set(),positions=bindingTrace?[]:undefined;
      if(peek()!==")")do{
        const name=ident(true);
        if(positions)positions.push(ts[i-1].pos);
        if(names.has(name))fail("duplicate record type field "+name,t.pos);
        names.add(name);need(":");fields.push({name,type:type()});
      }while(match(","));
      need(")");
      if(t.s==="choice"&&!fields.length)fail("expected inhabited choice type",t.pos);
      const ownerType=t.s==="choice"?nativeChoiceType(fields):nativeRecordType(fields);
      if(positions)for(const [j,f] of fields.entries())bindingTrace.member?.(ownerType,f.name,t.s==="choice"?"choice-case":"record-field",f.type,positions[j]);
      return ownerType;
    }
    if(!types.has(t.s))fail("expected native type",t.pos);
    return t.s;
  }
  const parseExpression=createNativeExpressionParser({peek,take,match,need,ident,type,signatures,variableName,inlineStep,deferReturns,bindingTrace,
    peekPosition:revision?()=>observedToken(i).pos:()=>ts[Math.min(i,ts.length-1)].pos,checked,checkedInvocation,int,bool,text,fail,
    noteBinding:()=>{usedBinding=true;if(observation)observation.usedBinding=true;}});
  const expr=revision?function(env,min=0,depth=0,allowCalls=false){
    const startToken=i,start=ts[Math.min(i,ts.length-1)].pos;
    const old=matchingModelReceipt(revision,ts,i,env,min,depth,allowCalls);
    if(old){
      bindingTrace?.replayExpression(old.trace,env,start);
      i+=old.endToken-old.startToken;usedBinding||=old.usedBinding;
      revision.entries.set(start,{...old,startToken,endToken:i,observed:startToken+old.observed-old.startToken});
      revision.reused++;return old.node;
    }
    const reads=new Map(),scope=observedModelScope(env,reads);
    bindingTrace?.clone(env,scope);bindingTrace?.beginExpression(scope,start);
    observation={observed:startToken,usedBinding:false};
    const node=parseExpression(scope,min,depth,allowCalls);
    const trace=bindingTrace?.finishExpression(),{observed,usedBinding:bound}=observation;observation=undefined;
    // The ordinary model compiler still validates this exact tree.
    freezeTree(node);modelSourceExpressions.add(node);
    revision.entries.set(start,{startToken,endToken:i,observed,reads,trace,node,min,depth,allowCalls,usedBinding:bound});
    revision.parsed++;return node;
  }:parseExpression;
  return {peek,take,match,need,ident,type,expr,signatures,mark:()=>i,restore:offset=>{i=offset;usedBinding=false;},reset:()=>{i=0;usedBinding=false;},bindingUsed:()=>usedBinding,position:()=>ts[Math.max(0,Math.min(i-1,ts.length-1))].pos,
    nextPosition:()=>ts[Math.min(i,ts.length-1)].pos,
    sourceSpan:(start,end)=>({sourceStart:ts[start].pos,sourceEnd:ts[end-1].pos+ts[end-1].s.length}),
    fork:(step,deferReturns=false)=>nativeParser(source,variableName,step,{tokens:ts,signatures,deferReturns})};
}
// An agent can state a result directly against the baseline signature. Parse
// one GS expression in contract scope, then use the ordinary task compiler.
function resultGoal(name,fn,value,when,forward){
  if(when&&when.type!=="bool")fail("goal guard must be bool");
  if(value.type!==fn.resultType)fail("goal type differs from result type of "+name);
  return {function:name,...(when?{when}:{}),
    ensures:[{op:"eq",args:[{op:"var",name:"after.result"},value]}],
    ...(forward?{forward:true}:{})};
}
// Parse a single expression in a caller-supplied typed lexical scope.
// The ordinary expression compiler remains the only language frontend.
export function parseNativeExpression(source,scope){
  const {expr,match,need}=nativeParser(source);
  const value=expr(scope);match(";");need("");return value;
}
// Application linking captures module sources at the file boundary and
// parses all author-written expressions through the ordinary typed frontend.
export function parseNativeCompositionSource(source,{resolve,describe}){
  const {peek,take,need,match,ident,type,expr,mark,restore}=nativeParser(source);
  need("compose");need(";");
  const components=Object.create(null),share=Object.create(null),initial=[];
  while(match("use")){
    const name=ident(true),file=take();
    if(Object.hasOwn(components,name)||typeof file.value!=="string")fail("invalid component import",file.pos);
    need(";");components[name]=resolve(file.value);
  }
  while(match("share")){
    const name=ident(true),members=[];
    if(Object.hasOwn(share,name))fail("duplicate shared field "+name);
    need("=");do{members.push(take().s);}while(match(","));
    need(";");share[name]=members;
  }
  while(match("initial")){
    const field=ident(true);need("=");initial.push({field,expression:expr(new Map())});need(";");
  }
  const base={schema:"gs-code/native-application-composition-v3",components,share,initial};
  const linked=describe(base),before=new Map(linked.fields.map(f=>["before."+f.name,f.type]));
  const invariants=[],views=[],workflows=[];
  while(match("invariant")){invariants.push(expr(before));need(";");}
  const viewScope=new Map([...linked.fields.map(f=>["state."+f.name,f.type]),...linked.views.map(v=>["view."+v.name,v.type])]),start=mark();
  while(match("view")){
    const name=ident(true);need(":");const t=type();need("=");
    if(viewScope.has("view."+name))fail("duplicate view "+name);
    viewScope.set("view."+name,t);
    while(peek()!==";"&&peek()!=="")take();
    need(";");
  }
  restore(start);
  while(match("view")){
    const name=ident(true);need(":");const t=type();need("=");
    views.push({name,type:t,expression:expr(viewScope)});need(";");
  }
  while(match("flow")){
    const name=ident(true),parameters=[],scope=new Map(before),steps=[],ensures=[];
    need("(");
    if(peek()!==")")do{
      const arg=ident(true);need(":");const t=type();
      if(scope.has("arg."+arg))fail("duplicate flow parameter "+arg);
      parameters.push({name:arg,type:t});scope.set("arg."+arg,t);
    }while(match(","));
    need(")");
    while(match("call")){
      const operation=take().s,step={operation};
      if(match("(")){
        step.arguments=[];
        if(peek()!==")")do{step.arguments.push(expr(scope));}while(match(","));
        need(")");
      }
      if(match("repeat"))step.repeat=expr(scope);
      steps.push(step);
    }
    const output=new Map([...scope,...linked.fields.map(f=>["after."+f.name,f.type])]);
    while(match("ensures"))ensures.push(expr(output));
    need(";");workflows.push({name,parameters,steps,ensures});
  }
  // A linked application can author the same unrestricted presentation
  // tree as a standalone one. Reuse the screen parser and validate its
  // bindings against the final linked interface, not synthetic stubs.
  if(peek()==="screen"){
    const start=take().pos,{presentation}=parseNativeStateSource(source.slice(start),{withViews:true});
    return {...base,invariants,views,workflows,presentation};
  }
  need("");
  return {...base,invariants,views,workflows};
}
export function parseNativeGoal(source,functions){
  // Target-bound observations are projections of the same typed relations,
  // not generated source fragments. Each expression has its own scope and EOF.
  if(typeof source!=="string"){
    if(!source||typeof source!=="object"||Array.isArray(source)||
      !Object.hasOwn(source,"function")||!Object.hasOwn(source,"result")||
      Object.keys(source).some(key=>!["function","result","when","forward"].includes(key))||
      typeof source.function!=="string"||!functions.has(source.function)||
      typeof source.result!=="string"||!source.result.trim()||
      source.when!==undefined&&(typeof source.when!=="string"||!source.when.trim())||
      source.forward!==undefined&&typeof source.forward!=="boolean")
      fail("invalid target-bound result goal");
    const name=source.function,fn=functions.get(name);
    const inputs=new Map(fn.parameters.map(p=>[p.name,p.type]));
    function expression(text,scope){
      const {expr,match,need}=nativeParser(text,s=>s==="before.result"?s:"arg."+s);
      const value=expr(scope);match(";");need("");return value;
    }
    const when=Object.hasOwn(source,"when")&&source.when!==undefined?expression(source.when,inputs):undefined;
    const value=expression(source.result,new Map([...inputs,["before.result",fn.resultType]]));
    return resultGoal(name,fn,value,when,Object.hasOwn(source,"forward")&&source.forward);
  }
  let relational=false;
  const {ident,need,match,expr}=nativeParser(source,s=>s==="before.result"?s:
    relational&&(s==="result"||s==="after.result")?"after.result":"arg."+s);
  const name=ident(),fn=functions.get(name);
  if(!fn)fail("Unknown goal function "+name);
  const inputs=new Map(fn.parameters.map(p=>[p.name,p.type]));
  const when=match("when")?expr(inputs):undefined;
  if(when&&when.type!=="bool")fail("goal guard must be bool");
  relational=match(":");
  // Guarded result notation is another projection of the existing typed
  // relation; it does not introduce a new goal representation or evaluator.
  if(relational){
    const scope=new Map([...inputs,["result",fn.resultType],["after.result",fn.resultType],["before.result",fn.resultType]]);
    const predicate=expr(scope);match(";");need("");
    if(predicate.type!=="bool")fail("goal relation must be bool");
    return {function:name,...(when?{when}:{}),ensures:[predicate]};
  }
  const forward=match("=>");
  if(!forward)need("=");
  inputs.set("before.result",fn.resultType);
  const value=expr(inputs);
  match(";");need("");
  return resultGoal(name,fn,value,when,forward);
}
// Divide an integer polynomial at construction time. A non-arithmetic
// input expression is a single opaque atom, so its value and definedness
// are still owned by the ordinary source semantics. Only the constant
// term may be rounded for an integer inequality.
const integerRingNode=n=>n.type==="int"&&["literal","add","sub","neg","mul"].includes(n.op);
function projectIntegerRing(root,atom){
  return integerRingNode(root)?mapNativeExpressionGraph([root],(n,args)=>
    args===undefined?n:{...n,args:args.map((a,i)=>integerRingNode(n.args[i])?a:atom(n.args[i]))},
    n=>!integerRingNode(n))[0]:atom(root);
}
function scaledIntegerExpression(root,divisor,rounding){
  const atoms=[],slots=new Map(),names=[];
  function atom(n){
    const key=nativeExpressionObjectHash(n);
    if(!slots.has(key)){
      const name="$scaled"+atoms.length;
      names.push({name});atoms.push(n);slots.set(key,{op:"var",type:"int",name});
    }
    return slots.get(key);
  }
  const normalized=projectIntegerRing(root,atom);
  const terms=recurrencePolynomialTerms(normalized,names);
  if(!terms)return;
  const divided=[];
  for(const t of terms){
    let q=t.coefficient/divisor,r=t.coefficient%divisor;
    if(r){
      if(t.powers.length||rounding==="exact")return;
      if(rounding==="floor"&&r<0n)q--;
      if(rounding==="ceil"&&r>0n)q++;
    }
    if(q)divided.push({...t,coefficient:q});
  }
  return mapNativeExpressionGraph([termExpression(divided,names.map(n=>n.name))],(n,args)=>
    n.op==="var"?atoms[Number(n.name.slice(7))]:args===undefined?n:{...n,args})[0];
}
// One integer result, a constant coefficient, and an arbitrary expression
// over the other operands. Use the existing exact polynomial basis;
// independent subgraphs are opaque atoms, not expanded computations.
// The returned bound is a constructive identity, not a proof of the
// feasibility of all surrounding constraints.
export function nativeIntegerResultBound(predicate,resultName="after.result",{affine=false}={}){
  const operator=predicate.op;
  if(!["eq","lt","lte","gt","gte"].includes(operator)||predicate.args?.length!==2||
    predicate.args.some(a=>a.type!=="int"))return;
  let [left,right]=predicate.args;
  if(operator==="gt"||operator==="gte")[left,right]=[right,left];
  const strict=operator==="lt"||operator==="gt",equality=operator==="eq";
  const result=n=>n.op==="var"&&n.name===resultName;
  const dependent=new Map();
  mapNativeExpressionGraph([left,right],(n,args)=>{
    const value=result(n)||!!args?.some(Boolean);dependent.set(n,value);return value;
  });
  const node=(op,...args)=>({op,type:"int",args});
  function bound(value,lower){
    return {kind:equality?"exact":lower?"lower":"upper",
      expression:strict?node(lower?"add":"sub",value,int(1)):value};
  }
  // Avoid normalization of an already isolated result or its bound.
  if(affine&&!equality)return;
  if(result(left)&&!dependent.get(right))return affine?{coefficient:1n,expression:right}:bound(right,false);
  if(result(right)&&!dependent.get(left))return affine?{coefficient:1n,expression:left}:bound(left,true);
  if(!dependent.get(left)&&!dependent.get(right))return;
  const atoms=[],slots=new Map(),names=[{name:"$result"}];
  const variable=name=>({op:"var",type:"int",name});
  function atom(n){
    const key=nativeExpressionObjectHash(n);
    if(!slots.has(key)){
      const name="$atom"+atoms.length;
      slots.set(key,variable(name));atoms.push(n);names.push({name});
    }
    return slots.get(key);
  }
  // A result-dependent non-ring operation is outside this exact
  // construction. An independent one is simply an input expression.
  const input=n=>n.type!=="int"?undefined:n.op==="literal"?n:atom(n);
  // Skip the interior of an independent operand; only its maximal
  // boundary becomes a polynomial variable, not every descendant.
  const [a,b]=mapNativeExpressionGraph([left,right],(n,args)=>{
    if(result(n))return variable("$result");
    if(n.type!=="int"||!["add","sub","neg","mul"].includes(n.op))return;
    const children=args.map((v,i)=>dependent.get(n.args[i])?v:input(n.args[i]));
    if(children.every(Boolean))return {...n,args:children};
  },n=>!dependent.get(n)).map((v,i)=>dependent.get(i===0?left:right)?v:input(i===0?left:right));
  if(!a||!b)return;
  let terms=recurrencePolynomialTerms(node("sub",a,b),names),
    carrying=terms?.filter(t=>t.powers[0]===0);
  const constantSlope=ts=>ts?.length===1&&ts[0].powers.length===2&&ts[0].powers[1]===1;
  if(!constantSlope(carrying)){
    // The opaque fast path cannot see arithmetic inside a coefficient
    // such as -6, or x-x+2. Expand the exact ring only when necessary.
    // Non-ring operands containing the result remain unsupported.
    if(!terms)return;
    atoms.length=0;names.length=1;slots.clear();
    let supported=true;
    const leaf=n=>{
      if(result(n))return variable("$result");
      if(dependent.get(n)){supported=false;return int(0);}
      return atom(n);
    };
    const aa=projectIntegerRing(left,leaf),bb=projectIntegerRing(right,leaf);
    if(!supported)return;
    terms=recurrencePolynomialTerms(node("sub",aa,bb),names);
    carrying=terms?.filter(t=>t.powers[0]===0);
    if(!constantSlope(carrying))return;
  }
  const slope=carrying[0].coefficient,offset=terms.filter(t=>t.powers[0]!==0),
    unit=slope===1n||slope===-1n,sign=slope<0n?-1n:1n,
    isolated=termExpression(offset.map(t=>({...t,coefficient:-(affine?1n:sign)*t.coefficient})),names.map(n=>n.name));
  const expression=mapNativeExpressionGraph([isolated],(n,args)=>{
    if(n.op==="var")return atoms[Number(n.name.slice(5))];
    return args===undefined?n:{...n,args};
  })[0];
  if(affine)return {coefficient:slope,expression};
  if(unit)return bound(expression,slope===-1n);
  const lower=slope<0n,divisor=lower?-slope:slope,
    adjusted=strict?node(lower?"add":"sub",expression,int(1)):expression,
    quotient=scaledIntegerExpression(adjusted,divisor,equality?"exact":lower?"ceil":"floor");
  if(quotient)return {kind:equality?"exact":lower?"lower":"upper",expression:quotient};
}
// An affine integer comparison partitions the ordinal line exactly.
// Compound total predicates retain a sufficient interval on the branch
// actually evaluated. This is a stability certificate, not sampling:
// every ordinal in the interval yields the same Boolean observation.
export function nativeOrdinalPredicatePlan(root,ordinal){
  const depends=new Map(),zero=int(0);
  mapNativeExpressionGraph([root],(e,args)=>{
    const dependent=e.op==="var"&&e.name===ordinal||!!args?.some(Boolean);
    depends.set(e,dependent);return dependent;
  });
  return mapNativeExpressionGraph([root],(e,args)=>{
    let plan;
    if(e.type==="bool"){
      if(!depends.get(e))plan={kind:"constant",expression:e};
      else if(["and","or","not","if"].includes(e.op)&&args.every(Boolean))plan={kind:e.op,args};
      else if(["lt","lte","gt","gte","eq","ne"].includes(e.op)&&e.args.every(a=>a.type==="int")){
        // Force the signed left-minus-right relation even if either
        // operand is the ordinal itself. The equality fast path alone
        // would not retain the orientation of a right-hand coordinate.
        const relation={op:"eq",type:"bool",args:[{op:"sub",type:"int",args:e.args},zero]},
          affine=nativeIntegerResultBound(relation,ordinal,{affine:true});
        if(affine)plan={kind:"affine",operator:e.op,...affine};
      }
    }
    return plan;
  })[0];
}
export function intersectNativeOrdinalIntervals(left,right,offset=0n){
  const lo=right.lower===undefined?undefined:right.lower-offset,
    hi=right.upper===undefined?undefined:right.upper-offset;
  return {
    lower:left.lower===undefined?lo:lo===undefined?left.lower:left.lower>lo?left.lower:lo,
    upper:left.upper===undefined?hi:hi===undefined?left.upper:left.upper<hi?left.upper:hi
  };
}
export function nativeOrdinalIntervalContains(interval,index){
  return (interval.lower===undefined||index>=interval.lower)&&
    (interval.upper===undefined||index<=interval.upper);
}
export function evaluateNativeOrdinalPredicate(plan,index,evaluateTerm){
  const floor=(a,b)=>{const q=a/b;return a<0n&&a%b!==0n?q-1n:q;};
  function visit(p){
    if(p.kind==="constant")return {value:evaluateTerm(p.expression)};
    if(p.kind==="not"){const a=visit(p.args[0]);return {...a,value:!a.value};}
    if(p.kind==="and"||p.kind==="or"||p.kind==="if"){
      const a=visit(p.args[0]);
      if(p.kind==="and"&&!a.value||p.kind==="or"&&a.value)return a;
      const b=visit(p.args[p.kind==="if"&&!a.value?2:1]);
      return {...intersectNativeOrdinalIntervals(a,b),value:b.value};
    }
    let k=p.coefficient,b=evaluateTerm(p.expression),op=p.operator;
    if(k<0n){
      k=-k;b=-b;
      op=({lt:"gt",lte:"gte",gt:"lt",gte:"lte"})[op]??op;
    }
    const q=floor(b,k),exact=b%k===0n;
    if(op==="eq"||op==="ne"){
      const equal=exact&&index===q,value=op==="eq"?equal:!equal;
      if(!exact)return {value};
      return equal?{value,lower:q,upper:q}:index<q?{value,upper:q-1n}:{value,lower:q+1n};
    }
    const lower=op==="gt"||op==="gte",
      boundary=op==="lt"?floor(b-1n,k):op==="lte"?q:op==="gt"?q+1n:exact?q:q+1n,
      value=lower?index>=boundary:index<=boundary;
    return lower?(value?{value,lower:boundary}:{value,upper:boundary-1n}):
      (value?{value,upper:boundary}:{value,lower:boundary+1n});
  }
  return visit(plan);
}
// An exact result equality supplies a target expression independent of
// the candidate result. Repair and consistency use the same extraction.
export function nativeExactGoalResults(e){
  return exactResultExpressions(e,"after.result");
}
// Exact constructive clauses use the same extractor as repair. This
// is a definition of the result, not a heuristic proof or a second
// implementation of the expression.
function exactResultExpressions(e,resultName){
  const result=n=>n.op==="var"&&n.name===resultName;
  const independent=root=>{
    const seen=new Set(),pending=[root];
    while(pending.length){
      const n=pending.pop();
      if(seen.has(n))continue;
      seen.add(n);
      if(result(n))return false;
      for(const arg of n.args??[])pending.push(arg);
    }
    return true;
  };
  const seen=new Set(),pending=[e],out=[];
  while(pending.length){
    const n=pending.pop();
    if(seen.has(n))continue;
    seen.add(n);
    if(n.op==="and"){pending.push(n.args[1],n.args[0]);continue;}
    if(n.op!=="eq")continue;
    const [a,b]=n.args;
    if(result(a)&&independent(b))out.push(b);
    else if(result(b)&&independent(a))out.push(a);
    else {
      const bound=nativeIntegerResultBound(n,resultName);
      if(bound?.kind==="exact")out.push(bound.expression);
    }
  }
  return out;
}
// Deterministically select a constructively specified result. The
// ordinary verifier must still establish all other contract clauses.
export function nativeConstructiveBody(ensures,resultType,iteration,requires){
  for(const predicate of ensures){
    const value=exactResultExpressions(predicate,"result")[0];
    if(value)return value;
  }
  if(iteration&&nativeSequenceElementType(resultType)){
    const result=e=>e.op==="var"&&e.name==="result";
    const pending=ensures.slice().reverse(),seen=new Set();
    while(pending.length){
      const e=pending.pop();
      if(seen.has(e))continue;
      seen.add(e);
      if(e.op==="and"){pending.push(e.args[1],e.args[0]);continue;}
      const equation=nativePointwiseEquation(e,iteration.resolve,result);
      if(!equation||equation.target.type!==resultType||
        equation.projection.type!==nativeSequenceElementType(resultType)||
        !nativeSequenceElementType(equation.source.type))continue;
      let dependent=false;
      mapNativeExpressionGraph([equation.source,...equation.captures],n=>{if(result(n))dependent=true;});
      if(dependent)continue;
      return iteration.declare("map",equation.parameters,equation.projection,[equation.source,...equation.captures]);
    }
  }
  // A missing implementation is a deterministic witness request.
  // Exact equations retain their historical canonical identities.
  const baseline=nativeDefaultExpression(resultType);
  if(!baseline)return;
  return nativeConstructiveResults({baseline,rows:[{guard:{op:"literal",type:"bool",value:true},predicates:ensures}],
    assumptions:Array.isArray(requires)?requires:undefined,
    resultName:"result",isolate:nativeIntegerResultBound,force:true,syntheticBaseline:true}).next().value;
}
export function compileNative(source,{schema:version=schema}={}){
  return compileNativeDeclarations(source,version);
}
// Source coordinates are observations of the authoritative parse, never IR.
export function compileNativeWithSourceLayout(source,{schema:version=schema}={}){
  const layout=new Map(),program=compileNativeDeclarations(source,version,undefined,undefined,undefined,layout);
  return {program,declarations:[...layout.values()]};
}
// The source delta is another projection of the same canonical language.
// Existing signatures and contracts are retained, and only the supplied
// declarations/expressions are parsed. Publication is still a typed edit.
export function compileNativeDelta(input,source){
  const baseline=validateNativeProgram(input);
  return compileNativeDeclarations(source,baseline.schema,baseline);
}
// Generated iteration declarations share one content identity with the
// reversible source projection; a name alone never establishes equivalence.
export function nativeInlineStepName(parameters,resultType,bodyHash){
  return "gs_step_"+hashObject([parameters,resultType,bodyHash]).slice(0,24);
}
// Observe the same binding decisions made by the authoritative parser.
// Nothing from this view enters the canonical program or its hashes.
// Both complete compilation and authenticated source fragments observe
// the same function header and typed contract grammar.
function readNativeFunctionHeader(cursor,bindingTrace,checkName){
  const {peek,need,ident,match,type,position}=cursor;
  need("fn");const name=ident();need("(");checkName?.(name);
  const parameters=[],parameterTypes=[],env=new Map(),parameterPositions=bindingTrace?[]:undefined;
  let duplicate;
  if(peek()!==")")do{
    const name=ident();if(parameterPositions)parameterPositions.push(position());need(":");const t=type();
    if(env.has(name)&&!duplicate)duplicate={name,pos:position()};
    env.set(name,t);parameters.push({name,type:t});parameterTypes.push(t);
  }while(match(","));
  need(")");const resultType=match("->")?type():undefined;
  return {name,parameters,parameterTypes,resultType,env,duplicate,parameterPositions};
}
function readNativeFunctionClause(take,expr,env,postEnv,requires,ensures,bindingTrace){
  const kind=take();
  bindingTrace?.section(kind.s+"_"+(kind.s==="requires"?requires.length:ensures.length));
  const x=expr(kind.s==="requires"?env:postEnv,0,0,kind.s==="ensures");
  if(x.type!=="bool")fail(kind.s+" must be bool",kind.pos);
  (kind.s==="requires"?requires:ensures).push(x);
}
// Observe a source fragment rendered from a committed descriptor. The
// caller supplies its exact signature and lazily resolves actual calls.
// No body is synthesized for a signature or a contract-only fragment.
export function traceNativeContextDeclaration(source,descriptor,resolve){
  const trace=createNativeBindingTrace({legacyIds:false}),known=new Map();
  function signature(name){
    if(!known.has(name)){
      const f=name===descriptor.name?descriptor:resolve(name);
      known.set(name,f?{parameterTypes:f.parameters.map(p=>p.type),resultType:f.resultType}:undefined);
    }
    return known.get(name);
  }
  const cursor=nativeParser(source,undefined,undefined,{bindingTrace:trace,
    signatures:{get:signature,has:name=>signature(name)!==undefined}});
  const {peek,take,match,need,expr}=cursor;
  const {name,parameters,resultType:explicitType,env,duplicate,parameterPositions}=readNativeFunctionHeader(cursor,trace);
  const resultType=descriptor.resultType;
  if(duplicate)fail("duplicate parameter "+duplicate.name,duplicate.pos);
  if(name!==descriptor.name||explicitType!==undefined&&explicitType!==resultType||
     parameters.length!==descriptor.parameters.length||
     parameters.some((p,i)=>p.name!==descriptor.parameters[i].name||p.type!==descriptor.parameters[i].type))
    fail("context declaration differs from committed signature "+name);
  trace.begin(name,env,parameters,parameterPositions);
  const postEnv=new Map(env);trace.clone(env,postEnv);postEnv.set("result",resultType);
  const requires=[],ensures=[];
  const clause=()=>readNativeFunctionClause(take,expr,env,postEnv,requires,ensures,trace);
  if(descriptor.mode!=="signatures"){
    while(peek()==="requires"||peek()==="ensures")clause();
    if(descriptor.mode==="implementation"){
      if(match("=")){
        trace.section("body");
        const body=expr(env,0,0,true);
        if(body.type!==resultType)fail("context implementation type differs from result type of "+name);
        while(peek()==="ensures")clause();
      }
      need(";");
    }
    if(requires.length!==descriptor.requires.length||ensures.length!==descriptor.ensures.length)
      fail("context declaration contract count differs "+name);
  }
  need("");
  return {bindings:trace.records(source)};
}
// Observe the actual signature reads, including negative name lookups
// that influence primitive/iteration selection. A function's existing call
// summary alone cannot establish that its source still parses identically.
function signatureStamp(signature){
  return signature===undefined?undefined:JSON.stringify([signature.parameterTypes,signature.resultType]);
}
class ObservedSourceSignatures extends Map {
  reads;
  observe(name){
    if(this.reads&&!this.reads.has(name))this.reads.set(name,signatureStamp(super.get(name)));
  }
  get(name){this.observe(name);return super.get(name);}
  has(name){this.observe(name);return super.has(name);}
  matches(reads,staged){
    for(const [name,stamp] of reads){
      const actual=staged?.get(name);
      if(signatureStamp(actual?sourceFunctionSignature(actual):super.get(name))!==stamp)return false;
    }
    return true;
  }
}
function sourceFunctionSignature(fn){
  return {parameterTypes:fn.parameters.map(p=>p.type),resultType:fn.resultType};
}
// One compiler-owned analysis session retains a single complete generation.
// Failed parses cannot replace it. No caller-supplied receipt is accepted.
const sourceAnalysisSessions=new WeakMap();
export function createNativeSourceAnalysis({schema:version=schema}={}){
  if(version!==schema&&version!==nativeGraphSchema)fail("unknown native program schema");
  const session=Object.freeze({
    analyze:source=>traceNativeSourceBindings(source,{schema:version,analysis:session}),
    stats(){
      const state=sourceAnalysisSessions.get(session);
      return state.generation?nativeValidationStats(state.generation.program):undefined;
    }
  });
  sourceAnalysisSessions.set(session,{version,generation:undefined});
  return session;
}
export function traceNativeSourceBindings(source,{baseline,schema:version=schema,analysis}={}){
  const trace=createNativeBindingTrace();
  const prior=baseline===undefined?undefined:validateNativeProgram(baseline);
  const state=prior===undefined?sourceAnalysisSessions.get(analysis):undefined;
  if(state&&state.version===version){
    const old=state.generation;
    if(old&&old.source===source)return {program:old.program,bindings:structuredClone(old.bindings)};
    const incremental={prior:old,next:new Map(),inference:new Map(),generated:new Map()};
    const program=compileNativeDeclarations(source,version,undefined,trace,incremental);
    const bindings=trace.records(source);
    state.generation={source,program,bindings,entries:incremental.next,inference:incremental.inference,
      generated:incremental.generated,lexical:incremental.lexical};
    return {program,bindings:structuredClone(bindings)};
  }
  const program=compileNativeDeclarations(source,prior?.schema??version,prior,trace);
  return {program,bindings:trace.records(source)};
}
// Addition-only delta: share the parser/type checker while declining the
// edit shorthand even for a no-op rewrite of an already-owned declaration.
export function compileNativeAdditions(input,source){
  const baseline=validateNativeProgram(input);
  return compileNativeDeclarations(source,baseline.schema,baseline,undefined,undefined,undefined,true);
}
// Cohort diagnostics observe the same parser that admits the program. The
// trace is ephemeral provenance; it is never part of semantic identity.
export function compileNativeCohortTrace(source,{baseline,schema:version=schema}={}){
  const layout=new Map(),steps=new Map();
  if(baseline){baseline=validateNativeProgram(baseline);version=baseline.schema;}
  const program=compileNativeDeclarations(source,version,baseline,undefined,undefined,layout,!!baseline,steps);
  return {program,declarations:[...layout.values()],steps};
}
function compileNativeDeclarations(source,version,baseline,bindingTrace,incremental,sourceLayout,additionOnly=false,stepTrace){
  if(version!==schema&&version!==nativeGraphSchema)fail("unknown native program schema");
  if(typeof source!=="string")fail("expected source text");
  if(incremental)incremental.lexical=lexNativeRevision(source,incremental.prior?.lexical);
  const cursor=nativeParser(source,undefined,declareInlineStep,{bindingTrace,
    ...(incremental?{signatures:new ObservedSourceSignatures(),tokens:incremental.lexical.tokens}:{})});
  const {peek,take,match,need,ident,expr,signatures,mark,restore,position,nextPosition,bindingUsed,fork,sourceSpan}=cursor;
  const existing=new Map((baseline?.functions??[]).map(f=>[f.name,f])),changed=new Set(),generated=new Map();
  for(const f of existing.values())signatures.set(f.name,{parameterTypes:f.parameters.map(p=>p.type),resultType:f.resultType});
  // Discover each signature once. Body offsets retain forward references
  // without re-reading or re-allocating the declaration's parameter syntax.
  const declarations=[];
  while(peek()!==""){
    if(baseline&&peek()!=="fn"){
      if(additionOnly)fail("module admission requires new function declarations",position());
      const name=ident(),fn=existing.get(name);
      if(!fn)fail("Unknown delta function "+name);
      if(changed.has(name))fail("duplicate delta function "+name);
      changed.add(name);need("=");
      declarations.push({name,fn,bodyStart:mark()});
      while(peek()!==";"&&peek()!=="")take();
      need(";");continue;
    }
    const layoutStart=sourceLayout?mark():undefined;
    const start=incremental?nextPosition():undefined;
    const header=readNativeFunctionHeader(cursor,bindingTrace,name=>{
      if(signatures.has(name))fail("duplicate function "+name);
    });
    const {name,parameterTypes,resultType}=header;
    if(resultType===undefined&&!(["=","requires","ensures"].includes(peek())))
      fail("expected a result type or a body of "+name,position());
    signatures.set(name,{parameterTypes,resultType});
    const declaration={...header,bodyStart:mark()};
    declarations.push(declaration);
    while(peek()!==";"&&peek()!=="")take();
    need(";");
    if(incremental){declaration.start=start;declaration.end=position()+1;}
    if(sourceLayout)sourceLayout.set(name,{name,...sourceSpan(layoutStart,mark()),clauses:[]});
  }
  // Infer only omitted result types, using the ordinary typed expression
  // parser over the same lexical token array. An unresolved call exposes a
  // real dependency, rather than guessing from identifier spellings. The
  // work stack handles forward references without recursive parser calls.
  const inferred=new Map(declarations.filter(d=>!d.fn&&d.resultType===undefined).map(d=>[d.name,d]));
  let sourceInferenceBodiesParsed=0,sourceInferenceBodiesReused=0,sourceInferenceResumptions=0;
  const unchanged=(old,start,end)=>old&&source.slice(start,end)===incremental.prior.source.slice(old.start,old.end);
  if(inferred.size){
    // Closure conversion does not need to allocate declarations in a
    // type-discovery pass. Implicit captures extend both ABI lists equally.
    function stepType(op,locals,body,args,pos){
      return checkedInvocation(op,"inline step",args,{parameterTypes:locals.map(v=>v.type),resultType:body.type},pos);
    }
    const headers=new Map();
    function header(d){
      if(headers.has(d.name))return headers.get(d.name);
      const cursor=fork(stepType,true);cursor.restore(d.bodyStart);
      function readClause(c,scope){
        const kind=c.take();
        if(c.expr(scope,0,0,kind.s==="ensures").type!=="bool")fail(kind.s+" must be bool",kind.pos);
      }
      while(cursor.peek()==="requires")readClause(cursor,d.env);
      let types,bodyStart=cursor.mark();
      if(cursor.peek()==="ensures"){
        types=[];let firstError;
        // A body can determine an unbounded structural result type. A
        // contract-only declaration can also mention a record type via a
        // known parameter or a result-independent record constructor.
        const candidates=new Set(nativeTypes);
        for(const t of d.env.values())if(isNativeRecordType(t)||isNativeGenericSequenceType(t)||isNativeChoiceType(t))candidates.add(t);
        const probe=fork(stepType,true);probe.restore(bodyStart);
        let separator;
        while(probe.peek()!==";"&&probe.peek()!==""){
          if(["record","seq","variant"].includes(probe.peek())&&probe.peek(1)==="("){
            const p=fork(stepType,true);p.restore(probe.mark());
            try{const e=p.expr(d.env);if(isNativeRecordType(e.type)||isNativeGenericSequenceType(e.type)||isNativeChoiceType(e.type))candidates.add(e.type);}
            catch(error){if(!String(error.message).startsWith("GS "))throw error;}
          }
          if(probe.peek()==="="){
            const p=probe.mark(),back=fork(stepType,true);back.restore(Math.max(0,p-2));
            const prior=back.take().s,binding=back.take().s;
            if(!(prior==="let"||prior===",")||!nativeFieldName(binding)){separator=p;break;}
          }
          probe.take();
        }
        // Include distinct sequence shapes so a length-only relation
        // cannot infer a spurious unique integer sequence type.
        candidates.add(nativeSequenceType("bool"));candidates.add(nativeSequenceType("text"));
        for(const type of candidates){
          const candidate=fork(stepType,true);candidate.restore(cursor.mark());
          const postEnv=new Map(d.env);postEnv.set("result",type);
          try{
            while(candidate.peek()==="requires"||candidate.peek()==="ensures")
              readClause(candidate,candidate.peek()==="requires"?d.env:postEnv);
            if(types.length&&bodyStart!==candidate.mark())fail("inconsistent contract boundary of "+d.name);
            bodyStart=candidate.mark();types.push(type);
          }catch(error){
            if(!String(error.message).startsWith("GS "))throw error;
            firstError??=error;
          }
        }
        if(separator!==undefined){
          // A uniquely determined existing scalar signature may resolve
          // unused forward references without evaluating a dead alias.
          // Open structural result shapes are inferred from the body.
          bodyStart=separator;
          if(types.length!==1||!nativeTypes.includes(types[0]))types=undefined;
        }else if(!types.length)throw firstError;
      }
      const result={types,bodyStart};headers.set(d.name,result);return result;
    }
    // A uniquely typed relation is sufficient to determine a signature.
    // Its implementation is still checked normally in the main pass.
    for(const d of inferred.values()){
      if(d.duplicate)fail("duplicate parameter "+d.duplicate.name,d.duplicate.pos);
      const {types}=header(d);
      if(types?.length===1)signatures.get(d.name).resultType=types[0];
    }
    for(const start of inferred.values()){
      if(signatures.get(start.name).resultType!==undefined)continue;
      const stack=[{d:start}],active=new Set([start.name]);
      while(stack.length){
        const frame=stack.at(-1),d=frame.d,{types,bodyStart}=header(d);
        let body,inferenceReads;
        if(frame.resume){
          if(incremental)sourceInferenceResumptions++;
          body=frame.resume();
        }else{
          // Reuse a previously completed, uninterrupted inference
          // observation only after ordinary contract/header discovery.
          // Unknown dependencies retain the original continuation path.
          if(incremental){
            const old=incremental.prior?.inference?.get(d.name),offset=bodyStart-d.bodyStart,typesStamp=JSON.stringify(types??null);
            if(unchanged(old,d.start,d.end)&&old.offset===offset&&old.typesStamp===typesStamp&&signatures.matches(old.reads)){
              signatures.get(d.name).resultType=old.resultType;
              incremental.inference.set(d.name,{...old,start:d.start,end:d.end});
              sourceInferenceBodiesReused++;
              active.delete(d.name);stack.pop();continue;
            }
            signatures.reads=new Map();sourceInferenceBodiesParsed++;
          }
          const cursor=fork(stepType,true);cursor.restore(bodyStart);
          if(!cursor.match("=")){
            if(cursor.peek()===";")fail("ambiguous result type of "+d.name+": "+(types??nativeTypes).join(", "));
            cursor.need("=");
          }
          body=cursor.expr(d.env,0,0,true);
          if(incremental){inferenceReads=signatures.reads;signatures.reads=undefined;}
        }
        if(body.dependency!==undefined){
          const name=body.dependency,dependency=inferred.get(name);
          if(active.has(name))fail("recursive function dependency not implemented: "+name);
          if(!dependency)fail("unresolved result type of "+name);
          frame.resume=body.resume;active.add(name);stack.push({d:dependency});continue;
        }
        if(types&&!types.includes(body.type))fail("body type conflicts with result contract of "+d.name);
        signatures.get(d.name).resultType=body.type;
        if(incremental&&inferenceReads)
          incremental.inference.set(d.name,{start:d.start,end:d.end,offset:bodyStart-d.bodyStart,
            typesStamp:JSON.stringify(types??null),resultType:body.type,reads:inferenceReads});
        active.delete(d.name);stack.pop();
      }
    }
  }
  const functions=[],replacements=new Map();
  let sourceDeclarationsReused=0,sourceDeclarationsParsed=0,sourceConstructiveReused=0,sourceConstructiveParsed=0;
  let bodyEffects;
  const completed=new Map(),reusedGenerated=incremental?new Set():undefined;
  const unfinished=new Set(declarations.map(d=>d.name)),waiting=new Map(),ready=[];
  let sourceConstructiveDeferred=0,sourceConstructiveSyntaxReused=0,sourceConstructiveResynthesized=0;
  // A constructive result may demand a forward body. Keep the typed
  // clauses, and resume on publication of that actual dependency.
  class ConstructiveDemand {
    constructor(name){this.name=name;}
  }
  function complete(name,fn){
    completed.set(name,fn);unfinished.delete(name);
    const tasks=waiting.get(name);
    if(tasks){waiting.delete(name);ready.push(...tasks);}
  }
  function finishSyntax(start){
    if(!incremental)return;
    const syntax={reads:signatures.reads,effects:bodyEffects,trace:bindingTrace.receipt(start)};
    signatures.reads=undefined;bodyEffects=undefined;
    return syntax;
  }
  function construct(task){
    const {descriptor,usedBinding,slot,prior}=task;
    const {name,resultType,requires,ensures}=descriptor;
    let result,reused=false;
    if(incremental&&prior&&reuseEffects(prior)){
      result=prior;reused=true;
    }else{
      if(incremental){bodyEffects=[];signatures.reads=new Map();}
      try{
        const body=nativeConstructiveBody(ensures,resultType,{
          resolve:callee=>{
            const found=resolveCompleted("constructive",callee);
            if(!found&&unfinished.has(callee))throw new ConstructiveDemand(callee);
            return observeCompleted("constructive",callee,found);
          },
          declare:(op,locals,body,args,pos)=>declareInlineStep(op,locals,body,args,pos,usedBinding)
        },requires);
        if(!body)fail("expected a body or a constructive result of "+name);
        if(body.type!==resultType)fail("body type differs from result type of "+name);
        admitBindings([body,...requires,...ensures],usedBinding);
        const fn=baseline?{...descriptor,body}:canonicalFunction({...descriptor,body},version);
        result={fn,reads:signatures.reads,effects:bodyEffects};
      }catch(error){
        if(!(error instanceof ConstructiveDemand))throw error;
        if(!task.deferred){task.deferred=true;sourceConstructiveDeferred++;}
        const tasks=waiting.get(error.name);
        if(tasks)tasks.push(task);else waiting.set(error.name,[task]);
        return;
      }finally{
        if(incremental){signatures.reads=undefined;bodyEffects=undefined;}
      }
    }
    functions[slot]=result.fn;
    if(incremental){
      if(reused){
        sourceConstructiveReused++;
        if(task.reusedSyntax)sourceDeclarationsReused++;
      }else{
        sourceConstructiveParsed++;
        if(task.reusedSyntax)sourceConstructiveResynthesized++;
      }
      incremental.next.set(name,{...task.syntax,start:task.start,end:task.end,fn:result.fn,
        constructive:true,descriptor,usedBinding,synthesis:result});
    }
    complete(name,result.fn);
  }
  function drainConstructive(){
    // A newly completed result can awaken several dependants. Iterate
    // the actual readiness queue, not every suspended declaration.
    for(let i=0;i<ready.length;i++)construct(ready[i]);
    ready.length=0;
  }
  // Generated symbols enter the signature environment in source order.
  // A receipt is a sequence of read epochs separated by those writes,
  // not a snapshot of the final environment. Synthesis also observes
  // exact completed function bodies (and missing ones).
  function observeEffect(effect){
    if(!bodyEffects)return;
    if(signatures.reads.size)bodyEffects.push({kind:"reads",reads:signatures.reads});
    signatures.reads=new Map();
    bodyEffects.push(effect);
  }
  function resolveCompleted(kind,name,staged){
    const value=staged?.get(name)??generated.get(name);
    if(value)return value;
    if(kind==="constructive"){
      const ready=completed.get(name);
      if(ready)return ready;
    }
    return !changed.has(name)?existing.get(name):undefined;
  }
  function observeCompleted(kind,name,value=resolveCompleted(kind,name)){
    if(bodyEffects)observeEffect({kind:"resolve",lookup:kind,name,hash:value?.semanticHash});
    return value;
  }
  function publishGenerated(fn,signature,reused=false){
    signatures.set(fn.name,signature);
    generated.set(fn.name,fn);
    if(incremental&&reused)reusedGenerated.add(fn.name);
  }
  function reuseEffects(receipt){
    // Replay is speculative until every observed read agrees. A late
    // mismatch cannot leave a generated symbol in the real environment.
    let staged;
    for(const effect of receipt.effects){
      if(effect.kind==="reads"){
        if(!signatures.matches(effect.reads,staged))return false;
      }else if(effect.kind==="resolve"){
        if(resolveCompleted(effect.lookup,effect.name,staged)?.semanticHash!==effect.hash)return false;
      }else{
        const fn=effect.fn;
        if(staged?.has(fn.name)||signatures.has(fn.name))return false;
        (staged??=new Map()).set(fn.name,fn);
      }
    }
    if(!signatures.matches(receipt.reads,staged))return false;
    if(staged)for(const fn of staged.values())publishGenerated(fn,sourceFunctionSignature(fn),true);
    return true;
  }
  function admitBindings(roots,usedBinding=bindingUsed()){
    if(!usedBinding)return;
    // Native-v0 hashes an expanded legacy tree; do not expand a compact
    // source graph beyond the existing repair materialization envelope.
    if(version===schema&&nativeExpressionReferenceStats(roots).occurrences>262144)
      fail("compact source requires the native-v1 graph schema");
    // Typed source bindings are already checked in their lexical scope.
    // Cache the expression facts before a delta's normal signature check.
    for(const root of roots)registerExpression(root);
  }
  // Closure conversion uses the existing typed declarations and invocation
  // ABI. Only free variables are captured; computations named by lexical
  // aliases remain expressions in the step and retain their demand semantics.
  let traceOwner;
  function declareInlineStep(op,locals,body,args,pos,usedBinding=bindingUsed()){
    const variables=locals.slice(),slots=new Map(locals.map((v,i)=>[v.name,i])),captures=[],callees=new Set();
    mapNativeExpressionGraph([body],e=>{
      if(isNativeInvocation(e))callees.add(e.callee);
      if(e.op==="var"&&!slots.has(e.name)){
        slots.set(e.name,variables.length);variables.push(e);captures.push(e);
      }
    });
    const parameters=variables.map((v,i)=>{
      let name="gs_arg_"+i;
      while(callees.has(name))name+="_";
      return {name,type:v.type};
    });
    const [normalized]=mapNativeExpressionGraph([body],(e,children)=>
      e.op==="var"?{...e,name:parameters[slots.get(e.name)].name}:
      children===undefined?e:{...e,args:children});
    admitBindings([normalized],usedBinding);
    const signature={parameterTypes:parameters.map(p=>p.type),resultType:normalized.type};
    const bodyHash=nativeExpressionObjectHash(normalized);
    let name=nativeInlineStepName(parameters,normalized.type,bodyHash);
    const same=f=>f&&f.resultType===normalized.type&&f.requires.length===0&&
      f.ensures.length===1&&f.ensures[0].op==="literal"&&f.ensures[0].value===true&&
      f.parameters.length===parameters.length&&f.parameters.every((p,i)=>
        p.name===parameters[i].name&&p.type===parameters[i].type)&&nativeExpressionObjectHash(f.body)===bodyHash;
    while(signatures.has(name)&&!same(observeCompleted("generated",name)))name+="_";
    const invocation=checkedInvocation(op,name,[...args,...captures],signature,pos);
    if(stepTrace&&traceOwner){
      if(!stepTrace.has(traceOwner))stepTrace.set(traceOwner,new Set());
      stepTrace.get(traceOwner).add(name);
    }
    if(!signatures.has(name)){
      const prior=incremental?.prior?.generated.get(name),reused=same(prior);
      const fn=reused?prior:canonicalFunction({name,parameters,resultType:normalized.type,
        requires:[],ensures:[bool(true)],body:normalized},version);
      observeEffect({kind:"generate",fn});
      publishGenerated(fn,signature,reused);
    }
    return invocation;
  }
  for(const {name,fn,parameters,env,duplicate,parameterPositions,bodyStart,start,end} of declarations){
    if(stepTrace)traceOwner=name;
    if(fn){
      restore(bodyStart);
      const scope=new Map(fn.parameters.map(p=>[p.name,p.type]));
      bindingTrace?.begin(name,scope,fn.parameters);
      const body=expr(scope,0,0,true);need(";");
      if(body.type!==fn.resultType)fail("body type differs from result type of "+name);
      admitBindings([body]);
      const {semanticHash,...descriptor}=fn;
      const replacement={...descriptor,body};
      replacements.set(name,replacement);complete(name,replacement);drainConstructive();continue;
    }
    const layout=sourceLayout?.get(name);
    if(duplicate)fail("duplicate parameter "+duplicate.name,duplicate.pos);
    restore(bodyStart);
    const resultType=signatures.get(name).resultType;
    if(incremental){
      const old=incremental.prior?.entries.get(name);
      if(unchanged(old,start,end)&&old.fn.resultType===resultType&&reuseEffects(old)){
        bindingTrace.replay(old.trace,start);
        if(old.constructive){
          sourceConstructiveSyntaxReused++;
          const slot=functions.length;functions.push(undefined);
          construct({descriptor:old.descriptor,usedBinding:old.usedBinding,slot,prior:old.synthesis,
            syntax:{reads:old.reads,effects:old.effects,trace:old.trace},start,end,reusedSyntax:true});
        }else{
          functions.push(old.fn);complete(name,old.fn);
          incremental.next.set(name,{...old,start,end});sourceDeclarationsReused++;
        }
        drainConstructive();continue;
      }
      sourceDeclarationsParsed++;bodyEffects=[];
      signatures.reads=new Map();bindingTrace.checkpoint();
    }
    bindingTrace?.begin(name,env,parameters,parameterPositions);
    const postEnv=new Map(env);bindingTrace?.clone(env,postEnv);postEnv.set("result",resultType);
    const requires=[],ensures=[];
    const clause=()=>{
      const start=layout?mark():undefined,kind=peek();
      readNativeFunctionClause(take,expr,env,postEnv,requires,ensures,bindingTrace);
      if(layout)layout.clauses.push({kind,...sourceSpan(start+1,mark())});
    };
    while(peek()==="requires"||peek()==="ensures")clause();
    let body;
    bindingTrace?.section("body");
    if(match("=")){
      const start=layout?mark():undefined;
      body=expr(env,0,0,true);
      if(layout)layout.clauses.push({kind:"body",...sourceSpan(start,mark())});
    }
    else if(peek()===";"){
      need(";");
      const slot=functions.length;functions.push(undefined);
      construct({descriptor:{name,parameters,resultType,requires,ensures},usedBinding:bindingUsed(),
        slot,syntax:finishSyntax(start),start,end});
      drainConstructive();continue;
    }else need("=");
    while(peek()==="ensures")clause();
    need(";");
    if(body.type!==resultType)fail("body type differs from result type of "+name);
    admitBindings([body,...requires,...ensures]);
    const declaration={name,parameters,resultType,requires,ensures,body};
    const canonical=baseline?declaration:canonicalFunction(declaration,version);
    functions.push(canonical);
    if(incremental)incremental.next.set(name,{...finishSyntax(start),start,end,fn:canonical,constructive:false});
    complete(name,canonical);drainConstructive();
  }
  if(unfinished.size)fail("recursive constructive dependency not implemented: "+unfinished.values().next().value);
  let sourceGeneratedReused=0,sourceGeneratedCreated=0;
  if(generated.size){
    // An unused lexical expression cannot introduce a live declaration.
    // Include only steps reachable from the explicit declarations/deltas.
    const needed=new Set(),pending=[];
    for(const f of [...functions,...replacements.values()])
      for(const root of [f.body,...f.requires,...f.ensures])
        pending.push(...registerExpression(root).calls.keys());
    while(pending.length){
      const name=pending.pop();
      if(needed.has(name)||!generated.has(name))continue;
      needed.add(name);pending.push(...nativeDependencies(generated.get(name)));
    }
    for(const [name,fn] of generated)if(needed.has(name)){
      functions.push(fn);
      if(incremental){if(reusedGenerated.has(name))sourceGeneratedReused++;else sourceGeneratedCreated++;}
    }
  }
  if(incremental)incremental.generated=generated;
  if(baseline){
    if(!declarations.length)fail("empty native delta");
    return validateNativeProgram({schema:version,functions:[
      ...baseline.functions.map(f=>replacements.get(f.name)??f),...functions
    ]},{prior:baseline});
  }
  const stats=incremental?{mode:"incremental-source",functionsValidated:functions.length-sourceDeclarationsReused-sourceGeneratedReused,
    functionsReused:sourceDeclarationsReused+sourceGeneratedReused,expressionsValidated:null,expressionSubtreesReused:0,
    sourceDeclarationsParsed,sourceDeclarationsReused,sourceDeclarationsUncached:0,
    sourceConstructiveParsed,sourceConstructiveReused,sourceConstructiveDeferred,sourceConstructiveSyntaxReused,
    sourceConstructiveResynthesized,sourceGeneratedReused,sourceGeneratedCreated,
    sourceInferredSignatures:inferred.size,sourceInferenceBodiesParsed,sourceInferenceBodiesReused,sourceInferenceResumptions,
    sourceLexicalUnitsScanned:incremental.lexical.scannedUnits,
    sourceLexicalTokensReused:incremental.lexical.reusedTokens,
    sourceLexicalFallback:incremental.lexical.fallback}:undefined;
  return finalizeNative(functions,stats,version,incremental?.prior?.program);
}
// State declarations are another frontend of the same expression parser.
export function parseNativeStateSource(source,{withViews=false,modelTrace,[modelExpressionRevision]:revision}={}){
  const {peek,take,match,need,ident,type,expr,mark,restore,position}=nativeParser(source,undefined,undefined,{bindingTrace:modelTrace,[modelExpressionRevision]:revision});
  const fieldId=name=>"state:field:"+name,viewId=name=>"application:view:"+name,operationId=name=>"state:operation:"+name;
  const parameterId=(operation,name)=>operationId(operation)+":parameter:"+name;
  const nodeId=id=>"application:node:"+id;
  const presentationReference=(name,pos)=>{
    const [scope,value]=name.split(".");
    if(scope==="state"||scope==="view")modelTrace?.reference((scope==="state"?fieldId:viewId)(value),pos+scope.length+1);
  };
  const fields=[],invariants=[],operations=[],initial=[];
  const fieldEnv=new Map();
  while(match("state")){
    const name=ident(true),pos=position();need(":");const t=type();
    if(fieldEnv.has("before."+name))fail("duplicate state field "+name);
    fields.push({name,type:t});fieldEnv.set("before."+name,t);
    modelTrace?.add(fieldId(name),name,"state-field",t,pos);
    modelTrace?.bind(fieldEnv,"before."+name,fieldId(name),7);
    if(match("=")){
      modelTrace?.context(fieldId(name));
      const expression=expr(new Map());
      if(expression.type!==t)fail("initial value type differs from "+name);
      initial.push({field:name,expression});
    }
    need(";");
  }
  while(match("invariant")){
    modelTrace?.context("state:invariant:"+invariants.length);
    invariants.push(expr(fieldEnv));need(";");
  }
  const views=[];
  if(withViews){
    // Discover view types first; their dependency graph, not source order,
    // determines evaluation order.
    const env=new Map(fields.map(f=>["state."+f.name,f.type])),start=mark();
    if(modelTrace)for(const field of fields)modelTrace.bind(env,"state."+field.name,fieldId(field.name),6);
    while(match("view")){
      const name=ident(true),pos=position();need(":");const t=type();need("=");
      if(env.has("view."+name))fail("duplicate view "+name);
      env.set("view."+name,t);
      modelTrace?.add(viewId(name),name,"application-view",t,pos);
      modelTrace?.bind(env,"view."+name,viewId(name),5);
      while(peek()!==";"&&peek()!=="")take();
      need(";");
    }
    restore(start);
    while(match("view")){
      const name=ident(true);need(":");const t=type();need("=");
      modelTrace?.context(viewId(name));
      const expression=expr(env);need(";");
      if(expression.type!==t)fail("view type differs from "+name);
      views.push({name,type:t,expression});
    }
  }
  while(peek()!==""&&!(withViews&&peek()==="screen")){
    need("op");const name=ident(true),opPos=position();need("(");
    modelTrace?.add(operationId(name),name,"state-operation","operation",opPos);
    modelTrace?.context(operationId(name));
    const parameters=[],inputEnv=new Map(fieldEnv);
    modelTrace?.clone(fieldEnv,inputEnv);
    if(peek()!==")")do{
      const arg=ident(true),pos=position();need(":");const t=type();
      if(inputEnv.has("arg."+arg))fail("duplicate state parameter "+arg);
      parameters.push({name:arg,type:t});inputEnv.set("arg."+arg,t);
      modelTrace?.add(parameterId(name,arg),arg,"operation-parameter",t,pos,{owner:operationId(name)});
      modelTrace?.bind(inputEnv,"arg."+arg,parameterId(name,arg),4);
    }while(match(","));
    need(")");
    const outputEnv=new Map(inputEnv);
    modelTrace?.clone(inputEnv,outputEnv);
    for(const field of fields){
      outputEnv.set("after."+field.name,field.type);
      modelTrace?.bind(outputEnv,"after."+field.name,fieldId(field.name),6);
    }
    const requires=[],updates=[],ensures=[];
    while(["requires","set","ensures"].includes(peek())){
      const clause=take().s;
      if(clause==="set"){
        if(match("*"))updates.push({field:"*"});
        else{
          const field=ident(true);
          modelTrace?.reference(fieldId(field),position());
          updates.push(match("=")?{field,expression:expr(inputEnv)}:{field});
        }
      }else (clause==="requires"?requires:ensures).push(expr(clause==="requires"?inputEnv:outputEnv));
    }
    need(";");
    operations.push({name,parameters,requires,updates,ensures});
  }
  let presentation;
  if(withViews&&match("screen")){
    const literal=()=>{const t=take();if(!t.s.startsWith('"'))fail("expected presentation text",t.pos);return t.value;};
    const binding=()=>{const t=take();presentationReference(t.s,t.pos);return t.s;};
    const natural=label=>{const t=take();if(!/^\d+$/.test(t.s))fail("expected "+label,t.pos);return Number(t.s);};
    const coordinate=()=>{
      const negative=match("-"),token=take();
      if(/^\d+$/.test(token.s))return {literal:String(BigInt((negative?"-":"")+token.s))};
      if(negative||!(/^(state|view)\.[A-Za-z_][A-Za-z_0-9]*$/.test(token.s)||token.s==="item.key"))fail("expected vector coordinate",token.pos);
      presentationReference(token.s,token.pos);
      return {binding:token.s};
    };
    const shapes=()=>{
      const children=[];
      while(peek()!=="end"){
        const kind=ident(true),id=ident(true);
        modelTrace?.add(nodeId(id),id,"presentation-node",kind,position());
        if(!["rect","ellipse","line","bezier","path"].includes(kind))fail("unknown vector shape "+kind);
        const keys=kind==="path"?[]:kind==="bezier"?["x1","y1","cx1","cy1","cx2","cy2","x2","y2"]:["x1","y1","x2","y2"];
        const coordinates=Object.fromEntries(keys.map(key=>[key,coordinate()]));
        const item={kind,id,coordinates};
        if(match("gradient")){
          item.gradient={gx1:coordinate(),gy1:coordinate(),gx2:coordinate(),gy2:coordinate(),from:literal(),to:literal()};
        }else item.color=literal();
        while(["when","stroke","animate","transform","opacity","fill"].includes(peek())){
          const clause=take().s,key=clause==="animate"?"motion":clause;
          if(Object.hasOwn(item,key))fail("duplicate vector "+clause);
          item[key]=clause==="when"?binding():clause==="animate"?
            {duration:natural("motion duration"),easing:ident(true)}:clause==="transform"?
            Object.fromEntries(["m11","m12","m21","m22","tx","ty"].map(k=>[k,coordinate()])):clause==="opacity"?coordinate():clause==="fill"?ident(true):natural("vector stroke width");
        }
        need(";");
        if(kind==="path"){
          const segments=[];let offset=0;
          while(peek()!=="end"){
            const segment=ident(true),count=pathSegmentArity(segment);
            segments.push(segment);
            for(let i=0;i<count;i++)coordinates[pathCoordinateKey(offset++)]=coordinate();
            need(";");
          }
          nativePathTopology(segments);item.segments=segments;need("end");need(";");
        }
        children.push(item);
      }
      need("end");need(";");return children;
    };
    const nodes=(depth=0,composing=false)=>{
      if(depth>128)fail("presentation nesting exceeds 128");
      const children=[];
      while(peek()!=="end"&&!(composing&&peek()==="arrange")){
        const kind=ident(true),id=ident(true),pos=position(),label=literal();
        modelTrace?.add(nodeId(id),id,"presentation-node",kind,pos);
        const item={kind,id,label};
        if(kind==="grid"){
          item.columns=natural("grid column count");
        }else if(kind==="scene"){item.width=natural("scene width");item.height=natural("scene height");}
        else if(kind==="value"||kind==="repeat")item.binding=binding();
        else if(kind==="action"){item.operation=ident(true);modelTrace?.reference(operationId(item.operation),position());}
        else if(kind!=="section"&&kind!=="text"&&kind!=="compose")fail("unknown presentation node "+kind);
        while(["when","tone","min","gap","span","layer","bind","viewport","estimate"].includes(peek())){
          const clause=take().s,key=clause==="min"?"minWidth":clause;
          if(clause==="bind"){
            if(kind!=="action")fail("only actions bind parameters");
            const parameter=ident(true);modelTrace?.reference(parameterId(item.operation,parameter),position());item.bound??=Object.create(null);
            if(Object.hasOwn(item.bound,parameter))fail("duplicate bound parameter "+parameter);
            item.bound[parameter]=binding();continue;
          }
          if(Object.hasOwn(item,key))fail("duplicate presentation "+clause);
          item[key]=clause==="when"?binding():clause==="tone"?ident(true):natural("presentation "+clause);
        }
        need(";");
        if(kind==="section"||kind==="grid"||kind==="repeat"){item.children=nodes(depth+1);need("end");need(";");}
        else if(kind==="compose"){
          item.children=nodes(depth+1,true);item.arrangements=[];
          const env=nativeCompositionBindings(item.children);
          if(modelTrace)for(const key of env.keys())modelTrace.bind(env,key,nodeId(key.split(".")[0]),0);
          modelTrace?.context(nodeId(id));
          while(match("arrange")){
            const minWidth=natural("arrangement minimum width"),relations=[],preferences=[];let searchBudget;need(";");
            while(peek()!=="end"){
              if(match("prefer")){
                const id=ident(true),weight=natural("preference weight"),bundle=[];
                if(match(";")){
                  while(peek()!=="end"){bundle.push(expr(env));need(";");}
                  need("end");need(";");
                }else{bundle.push(expr(env));need(";");}
                preferences.push({id,weight,relations:bundle});
              }else if(match("search")){
                if(searchBudget!==undefined)fail("duplicate preference search budget");
                searchBudget=natural("preference search budget");need(";");
              }else{relations.push(expr(env));need(";");}
            }
            need("end");need(";");item.arrangements.push({minWidth,relations,
              ...(preferences.length?{preferences}:{}),...(searchBudget===undefined?{}:{searchBudget})});
          }
          need("end");need(";");
        }else if(kind==="scene")item.children=shapes();
        children.push(item);
      }
      return children;
    };
    presentation={title:literal()};need(";");
    while(peek()==="description"||peek()==="accent"){
      const key=take().s;if(Object.hasOwn(presentation,key))fail("duplicate screen "+key);
      presentation[key]=literal();need(";");
    }
    presentation.children=nodes();need("end");need(";");
    if(peek()!=="")fail("unexpected declaration after screen");
  }
  return {schema:"gs-code/native-state-v1",fields,invariants,operations,...(initial.length?{initial}:{}),...(withViews?{views}:{}),...(presentation?{presentation}:{})};
}
// One private lexical/expression generation per model inspection.
// Publication is transactional with the ordinary model compiler and trace
// validation. No externally constructed receipt enters nativeParser.
export function createNativeModelExpressionAnalysis(){
  let generation,stats;
  return Object.freeze({
    analyze(source,kind,modelTrace,admit){
      if(typeof admit!=="function"||!modelTrace?.beginExpression)fail("expected model expression admission");
      const prior=generation?.kind===kind?generation:undefined;
      const revision={prior,lexical:lexNativeRevision(source,prior?.lexical),entries:new Map(),parsed:0,reused:0};
      const options={modelTrace,[modelExpressionRevision]:revision};
      const parsed=kind==="state"?parseNativeStateSource(source,{...options,withViews:true}):
        kind==="relations"?parseNativeRelationsSource(source,options):
        kind==="physical"?parseNativePhysicalSource(source,options):fail("unknown model expression family");
      // Parsed model data is owned by this compiler invocation. Freeze
      // once so the ordinary model compilers can retain exact receipts.
      freezeTree(parsed);
      const value=admit(parsed);
      generation={kind,lexical:revision.lexical,entries:revision.entries};
      stats={family:kind,expressionsParsed:revision.parsed,expressionsReused:revision.reused,
        lexicalUnitsScanned:revision.lexical.scannedUnits,lexicalTokensReused:revision.lexical.reusedTokens};
      return value;
    },
    stats:()=>stats?{...stats}:undefined
  });
}
// Physical word/effect declarations reuse the native expression parser.
// Word32 is explicit at this ABI boundary; exact mathematical fn semantics
// remain unchanged. Load bindings and lets are immutable SSA values.
export function parseNativePhysicalSource(source,{modelTrace,[modelExpressionRevision]:revision}={}){
  const {peek,take,match,need,ident,expr,position}=nativeParser(source,undefined,undefined,{bindingTrace:modelTrace,[modelExpressionRevision]:revision});
  const cellId=name=>"physical:cell:"+name,bindingId=name=>"physical:binding:"+name;
  modelTrace?.context("physical");
  const cells=[],locals=[],steps=[],env=new Map();let indexed=false,arena;
  const natural=()=>{const token=take();if(!/^\d+$/.test(token.s))fail("expected natural number",token.pos);return Number(token.s);};
  for(;;){
    if(match("cell")){
      const name=ident(true),pos=position();need(":");const mode=ident(true);need("=");
      const token=take(),address=/^\d+$/.test(token.s)?Number(token.s):token.s;
      const cell={name,mode,address};
      if(match("count")){cell.count=natural();indexed=true;}
      need(";");cells.push(cell);
      modelTrace?.add(cellId(name),name,"physical-cell","word32",pos,{mode,address,count:cell.count??1});
    }else if(match("arena")){
      if(arena)fail("duplicate physical arena");
      need("=");const address=natural();need("count");const count=natural();need(";");arena={address,count};
    }else if(match("local")){
      const name=ident(true),pos=position();need("count");const count=natural();need(";");locals.push({name,count});
      modelTrace?.add(cellId(name),name,"physical-local","word32",pos,{count});
    }else break;
  }
  need("physical");const name=ident(true);
  modelTrace?.add("physical:program:"+name,name,"physical-program","word32",position());
  modelTrace?.context("physical:program:"+name);
  need("(");const parameters=[];
  if(peek()!==")")do{
    const p=ident(true);if(env.has(p))fail("duplicate physical parameter "+p);
    env.set(p,"int");
    modelTrace?.add(bindingId(p),p,"physical-parameter","word32",position());
    modelTrace?.bind(env,p,bindingId(p),0);
    if(match(":")){need("index");need("(");const limit=natural();need(")");parameters.push({name:p,limit});indexed=true;}
    else parameters.push(p);
  }while(match(","));
  need(")");need("->");need("word32");
  function location(){
    const cell=ident(true);
    modelTrace?.reference(cellId(cell),position());
    if(!match("("))return {cell};
    indexed=true;const index=expr(env);need(")");return {cell,index};
  }
  while(peek()!=="return"){
    const kind=take().s;
    if(kind==="store"){
      const at=location();need("=");steps.push({op:"store",...at,value:expr(env)});need(";");
    }else if(kind==="load"||kind==="let"){
      const bind=ident(true),pos=position();if(env.has(bind))fail("duplicate physical binding "+bind);
      need("=");const step=kind==="load"?{op:kind,bind,...location()}:{op:kind,bind,value:expr(env)};
      need(";");steps.push(step);env.set(bind,"int");
      modelTrace?.add(bindingId(bind),bind,"physical-value","word32",pos,{operation:kind});
      modelTrace?.bind(env,bind,bindingId(bind),0);
    }else fail("expected physical load, let, store or return");
  }
  need("return");const result=expr(env);need(";");need("");
  if(arena||locals.length)return {schema:"gs-code/native-physical-v3",name,parameters,cells,arena,locals,steps,result};
  return {schema:indexed?"gs-code/native-physical-v2":"gs-code/native-physical-v1",name,parameters,cells,steps,result};
}
// Declarative relations use the same typed expression frontend. Discover
// relation names first, then parse dependent declarations in graph order.
export function parseNativeRelationsSource(source,{modelTrace,[modelExpressionRevision]:revision}={}){
  const {peek,take,match,need,ident,type,expr,mark,restore,position}=nativeParser(source,undefined,undefined,{bindingTrace:modelTrace,[modelExpressionRevision]:revision});
  const relationId=name=>"relation:"+name,fieldId=(table,name)=>relationId(table)+":field:"+name;
  const actionId=name=>"relation-action:"+name,parameterId=(action,name)=>actionId(action)+":parameter:"+name;
  let fieldOwner;
  const referenceName=(identity,owner)=>{const name=ident(true);modelTrace?.reference(identity(owner,name),position());return name;};
  const relationName=()=>{const name=ident(true);modelTrace?.reference(relationId(name),position());return name;};
  function bindColumns(env,table,prefix){
    if(!modelTrace)return;
    for(const f of table.fields){
      const id=fieldId(table.name,f.name);
      if(!modelTrace.has(id))modelTrace.add(id,f.name,"relation-field",f.type,undefined,{owner:relationId(table.name)});
      modelTrace.bind(env,prefix+f.name,id,prefix.length);
    }
  }
  const declarations=new Map(),relations=[],views=[],constraints=[],actionDecls=[],operations=[],resolved=new Map(),visiting=new Set();
  function field(){
    const name=ident(true),pos=position();need(":");const t=type();
    if(fieldOwner)modelTrace?.add(fieldOwner+":field:"+name,name,"relation-field",t,pos,{owner:fieldOwner});
    return {name,type:t};
  }
  function list(read,closing){
    const items=[];
    if(peek()!==closing)do{items.push(read());}while(match(","));
    return items;
  }
  while(peek()!==""){
    const kind=take().s;
    if(kind==="action"){
      const name=ident(true);modelTrace?.add(actionId(name),name,"relation-action","action",position());need("(");
      const parameters=list(()=>{
        const arg=ident(true),pos=position();need(":");
        if(!match("rows")){
          const t=type();modelTrace?.add(parameterId(name,arg),arg,"relation-parameter",t,pos,{owner:actionId(name)});
          return {name:arg,type:t};
        }
        modelTrace?.add(parameterId(name,arg),arg,"relation-parameter","rows",pos,{owner:actionId(name)});
        fieldOwner=parameterId(name,arg);
        need("(");const fields=list(field,")");need(")");
        let key;
        if(match("key")){need("(");key=list(()=>referenceName((owner,n)=>owner+":field:"+n,fieldOwner),")");need(")");}
        return {name:arg,type:"rows",fields,...(key?{key}:{})};
      },")");need(")");
      const start=mark();
      while(peek()!=="end"){
        while(peek()!==";"&&peek()!=="")take();
        need(";");
      }
      const end=mark();need("end");need(";");
      actionDecls.push({name,parameters,start,end});continue;
    }
    if(kind==="assert"){
      need("empty");const relation=relationName();need(";");
      constraints.push({kind:"empty",relation});continue;
    }
    if(kind==="reference"){
      const source=relationName();need("(");const fields=list(()=>referenceName(fieldId,source),")");need(")");
      need("to");const target=relationName();need("(");const key=list(()=>referenceName(fieldId,target),")");need(")");need(";");
      constraints.push({kind:"reference",source,fields,target,key});continue;
    }
    const name=ident(true);
    modelTrace?.add(relationId(name),name,"relation-"+kind,"relation",position());
    fieldOwner=relationId(name);
    if(declarations.has(name))fail("duplicate relation "+name);
    if(kind==="relation"){
      need("(");const fields=list(field,")");need(")");need("key");need("(");
      const key=list(()=>referenceName(fieldId,name),")");need(")");need(";");
      const declaration={name,fields,key};
      declarations.set(name,{kind});relations.push(declaration);resolved.set(name,declaration);
    }else if(kind==="derive"||kind==="group"||kind==="join"){
      need("from");const from=relationName();
      let right;
      if(kind==="join"){need(",");right=relationName();}
      const start=mark();
      while(peek()!==";"&&peek()!=="")take();
      const end=mark();need(";");
      declarations.set(name,{kind,source:from,right,start,end});
    }else fail("expected relation, derive, group, join, reference or assert declaration");
  }
  function resolve(name){
    if(resolved.has(name))return resolved.get(name);
    const d=declarations.get(name);
    if(!d)fail("unknown relation "+name);
    if(visiting.has(name))fail("cyclic relation dependency at "+name);
    visiting.add(name);
    const source=resolve(d.source),right=d.kind==="join"?resolve(d.right):undefined;
    const leftEnv=new Map(source.fields.map(f=>[(right?"left.":"row.")+f.name,f.type]));
    const rightEnv=right?new Map(right.fields.map(f=>["right."+f.name,f.type])):undefined;
    const env=right?new Map([...leftEnv,...rightEnv]):leftEnv;
    bindColumns(leftEnv,source,right?"left.":"row.");
    if(right){bindColumns(rightEnv,right,"right.");bindColumns(env,source,"left.");bindColumns(env,right,"right.");}
    fieldOwner=relationId(name);modelTrace?.context(fieldOwner);
    restore(d.start);
    let on;
    if(right){
      need("on");on=[];
      do{
        need("(");const left=expr(leftEnv);need(",");const right=expr(rightEnv);need(")");
        on.push({left,right});
      }while(match(","));
    }
    const where=match("where")?expr(env):undefined;
    const item=()=>{const f=field();need("=");return {...f,expression:expr(env)};};
    let declaration,output;
    if(d.kind==="derive"){
      need("select");const fields=list(item,";");declaration={kind:"select",name,source:d.source,fields};
      output={name,fields:[...source.key.map(k=>source.fields.find(f=>f.name===k)),...fields.map(({name,type})=>({name,type}))],key:source.key};
    }else if(right){
      need("select");const fields=list(item,";");
      declaration={kind:"join",name,left:d.source,right:d.right,on,fields};
      const keys=[...source.key.map(k=>({name:"left_"+k,type:source.fields.find(f=>f.name===k).type})),
        ...right.key.map(k=>({name:"right_"+k,type:right.fields.find(f=>f.name===k).type}))];
      output={name,fields:[...keys,...fields.map(({name,type})=>({name,type}))],key:keys.map(k=>k.name)};
    }else{
      const by=match("by")?list(item,"aggregate"):[];
      need("aggregate");const aggregates=list(()=>{
        const column=ident(true),pos=position();need("=");const op=take().s;need("(");
        const expression=op==="count"?undefined:expr(env);need(")");
        modelTrace?.add(fieldId(name,column),column,"relation-aggregate","int",pos,{owner:relationId(name),operation:op});
        return {name:column,op,...(expression?{expression}:{})};
      },";");
      declaration={kind:"group",name,source:d.source,by,aggregates};
      output={name,fields:[...by.map(({name,type})=>({name,type})),...aggregates.map(a=>({name:a.name,type:"int"}))],key:by.map(f=>f.name)};
    }
    if(mark()!==d.end)fail("unexpected relation expression");
    if(where)declaration.where=where;
    views.push(declaration);resolved.set(name,output);visiting.delete(name);return output;
  }
  for(const name of declarations.keys())resolve(name);
  // Resolve reusable read-only actions on demand. Declaration order is
  // irrelevant; recursive observation is rejected before execution.
  const actionSources=new Map(),parsedActions=new Map(),activeActions=new Set();
  for(const declaration of actionDecls){
    if(actionSources.has(declaration.name))fail("duplicate relation action "+declaration.name);
    actionSources.set(declaration.name,declaration);
  }
  function resolveAction(actionName){
    if(parsedActions.has(actionName))return parsedActions.get(actionName);
    const declaration=actionSources.get(actionName);
    if(!declaration)fail("unknown observed action "+actionName);
    if(activeActions.has(actionName))fail("cyclic action observation "+actionName);
    activeActions.add(actionName);
    const resume=mark();
    const {name,parameters,start,end}=declaration;
    const env=new Map(parameters.filter(p=>p.type!=="rows").map(p=>["arg."+p.name,p.type])),aliases=new Set(),steps=[],aliasInfo=new Map(),ordinals=new Map();
    const owner=actionId(name),returnId=field=>owner+":result:"+field;
    const rowInputs=new Map(parameters.filter(p=>p.type==="rows").map(p=>[p.name,nativeRecordType(p.fields)]));
    modelTrace?.context(owner);
    for(const p of parameters){
      const key="arg."+p.name+(p.type==="rows"?".count":"");
      if(p.type==="rows")env.set(key,"int");
      modelTrace?.bind(env,key,parameterId(name,p.name),4);
    }
    function localId(kind,spelling,pos,type){
      if(!modelTrace)return;
      const key=kind+":"+spelling,index=ordinals.get(key)??0;
      ordinals.set(key,index+1);
      return modelTrace.add(owner+":"+key+":"+index,spelling,kind,type,pos,{owner});
    }
    function local(spelling,pos,type){
      const id=localId("action-local",spelling,pos,type);
      if(id)modelTrace.bind(env,"local."+spelling,id,6);
    }
    function scopeSnapshot(){
      const priorEnv=new Map(env),priorAliases=new Set(aliases),priorInfo=new Map(aliasInfo);
      modelTrace?.clone(env,priorEnv);
      return ()=>{
        env.clear();for(const pair of priorEnv)env.set(...pair);
        aliases.clear();for(const alias of priorAliases)aliases.add(alias);
        aliasInfo.clear();for(const pair of priorInfo)aliasInfo.set(...pair);
        modelTrace?.clone(priorEnv,env);
      };
    }
    function aliasName(){
      const alias=ident(true);modelTrace?.reference(aliasInfo.get(alias)?.id,position());return alias;
    }
    function bindings(conditional=false,keyIdentity,returnFields=false){
      need("(");
      const items=list(()=>{
        const name=ident(true),pos=position();need("=");const expression=expr(env);
        const when=conditional&&match("when")?expr(env):undefined;
        if(returnFields)modelTrace?.add(returnId(name),name,"action-result",expression.type,pos,{owner});
        else if(keyIdentity)modelTrace?.reference(keyIdentity(name),pos);
        return {name,expression,...(when?{when}:{})};
      },")");
      need(")");return items;
    }
    function declareRead(alias,table,pos,identity){
      if(aliases.has(alias)||["arg","present","local"].includes(alias))fail("duplicate or reserved action read "+alias);
      aliases.add(alias);env.set("present."+alias,"bool");
      const id=localId("action-read",alias,pos,"row"),fieldIdentity=identity??(field=>fieldId(table.name,field));
      aliasInfo.set(alias,{id,fieldIdentity});
      modelTrace?.bind(env,"present."+alias,id,8);
      for(const f of table.fields){
        const key=alias+"."+f.name;env.set(key,f.type);
        if(modelTrace){
          modelTrace.bind(env,key,id,0);
          const field=fieldIdentity(f.name);
          if(!modelTrace.has(field))modelTrace.add(field,f.name,"relation-field",f.type,undefined,{owner:relationId(table.name)});
          modelTrace.bind(env,key,field,alias.length+1);
        }
      }
    }
    function readStep(allowAfter=true){
      const alias=ident(true),pos=position();need("from");const relation=relationName(),table=resolve(relation),key=bindings(false,field=>fieldId(relation,field));
      const after=allowAfter&&match("after");
      declareRead(alias,table,pos);
      return {kind:"read",alias,relation,key,...(after?{after:true}:{})};
    }
    function observeStep(){
      const alias=ident(true),pos=position();need("from");const action=ident(true);
      modelTrace?.reference(actionId(action),position());
      const args=bindings(false,field=>parameterId(action,field));
      const when=match("when")?expr(env):undefined;
      const callee=resolveAction(action);
      modelTrace?.context(owner);
      if(callee.steps.some(s=>s.kind==="set"||s.kind==="delete"||s.kind==="each"||s.after))
        fail("observed action must be read-only "+action);
      const result=callee.steps.at(-1);
      if(result?.kind!=="return")fail("observed action requires a result");
      declareRead(alias,{name:action,fields:result.fields.map(f=>({name:f.name,type:f.expression.type}))},pos,field=>actionId(action)+":result:"+field);
      return {kind:"observe",alias,action,args,...(when?{when}:{})};
    }
    function letStep(){
      const name=ident(true),pos=position();need("=");const expression=expr(env);
      if(env.has("local."+name))fail("duplicate action local "+name);
      env.set("local."+name,expression.type);local(name,pos,expression.type);
      return {kind:"let",name,expression};
    }
    // A lexical mutation comprehension consumes typed input values, not
    // temporary persisted request relations. Its aliases remain local.
    function eachStep(){
      const name=ident(true),pos=position(),fromRows=match("from");
      let input,values;
      if(fromRows){input=ident(true);modelTrace?.reference(parameterId(declaration.name,input),position());if(!rowInputs.has(input))fail("unknown action row input "+input);}
      else {need("in");values=expr(env);}
      const distinct=!fromRows&&match("distinct"),excluded=!fromRows&&match("except")?expr(env):undefined,indexed=match("indexed")?ident(true):undefined,indexedPos=indexed===undefined?undefined:position(),when=match("when")?expr(env):undefined;
      need(";");
      const restoreScope=scopeSnapshot();
      if(env.has("local."+name))fail("duplicate action local "+name);
      const t=fromRows?rowInputs.get(input):"int";
      env.set("local."+name,t);local(name,pos,t);
      if(indexed){
        if(env.has("local."+indexed))fail("duplicate action local "+indexed);
        env.set("local."+indexed,"int");local(indexed,indexedPos,"int");
      }
      const body=[];
      while(peek()!=="endeach"){
        const kind=take().s;
        if(kind==="read")body.push(readStep(false));
        else if(kind==="observe")body.push(observeStep());
        else if(kind==="let")body.push(letStep());
        else if(kind==="each")body.push(eachStep());
        else if(kind==="require"){
          const expression=expr(env);need("else");const message=expr(env);
          body.push(message.op==="literal"&&message.type==="text"?{kind,expression,code:message.value}:{kind,expression,message});
        }else if(kind==="set"||kind==="delete"){
          const alias=aliasName(),fields=kind==="set"?bindings(false,aliasInfo.get(alias)?.fieldIdentity):undefined;
          const when=match("when")?expr(env):undefined;
          body.push({kind,alias,...(fields?{fields}:{}),...(when?{when}:{})});
        }else fail("invalid mutation comprehension step "+kind);
        need(";");
      }
      need("endeach");
      restoreScope();
      return {kind:"each",name,...(fromRows?{input}:{values}),steps:body,...(distinct?{distinct:true}:{}),...(excluded?{excluded}:{}),...(indexed?{indexed}:{}),...(when?{when}:{})};
    }
    function collectStep(){
      const name=ident(true),pos=position();need("from");const relation=relationName(),table=resolve(relation);
      function partition(){
        need("(");
        const items=list(()=>{
          const name=referenceName(fieldId,relation),many=match("in");
          if(!many)need("=");
          const expression=expr(env),when=match("when")?expr(env):undefined;
          return {name,expression,...(many?{many:true}:{}),...(when?{when}:{})};
        },")");
        need(")");return items;
      }
      const by=partition(),alternatives=[];
      while(match("or"))alternatives.push(partition());
      need("as");const alias=ident(true),aliasPos=position();need(";");
      const restoreScope=scopeSnapshot();
      if(env.has("local."+name))fail("duplicate action local "+name);
      declareRead(alias,table,aliasPos);
      const observations=[];
      while(peek()==="read"||peek()==="let"||peek()==="observe"){
        const kind=take().s;
        observations.push(kind==="read"?readStep(false):kind==="observe"?observeStep():letStep());need(";");
      }
      const matches=[];
      while(match("match")){
        const sources=list(()=>expr(env),"contains");need("contains");
        const needle=expr(env),folded=match("folded");need(";");
        matches.push({sources,needle,...(folded?{folded:true}:{})});
      }
      let search;
      if(match("search")){
        const body=expr(env);need("names");const names=expr(env);need("for");const query=expr(env);
        const mode=match("mode")?expr(env):undefined;need(";");
        search={body,names,query,...(mode?{mode}:{})};
      }
      need("where");const where=expr(env);need(";");
      need("select");const expression=expr(env);need(";");
      const order=match("order")?list(()=>{
        const expression=expr(env),direction=take().s;
        if(direction!=="asc"&&direction!=="desc")fail("expected asc or desc");
        return {expression,direction};
      },";"):undefined;
      if(order)need(";");
      restoreScope();
      function option(key){if(!match(key))return;const value=expr(env);need(";");return value;}
      const descending=option("descending"),lower=option("lower"),upper=option("upper"),limit=option("limit");
      need("endcollect");env.set("local."+name,"ints");local(name,pos,"ints");
      return {kind:"collect",name,alias,relation,by,observations,where,expression,
        ...(matches.length?{matches}:{}),...(search?{search}:{}),...(alternatives.length?{alternatives}:{}),...(order?{order}:{}),...(descending?{descending}:{}),...(lower?{lower}:{}),...(upper?{upper}:{}),...(limit?{limit}:{})};
    }
    restore(start);
    while(mark()<end){
      const kind=take().s;
      if(kind==="read"){
        steps.push(readStep());
      }else if(kind==="observe"){
        steps.push(observeStep());
      }else if(kind==="let"){
        steps.push(letStep());
      }else if(kind==="each"){
        steps.push(eachStep());
      }else if(kind==="collect"){
        steps.push(collectStep());
      }else if(kind==="choose"){
        const alias=ident(true),pos=position();need("from");const relation=relationName(),table=resolve(relation),by=bindings(true,field=>fieldId(relation,field));
        declareRead(alias,table,pos);need(";");
        const observations=[];
        while(peek()==="read"||peek()==="let"||peek()==="observe"){
          const kind=take().s;
          observations.push(kind==="read"?readStep(false):kind==="observe"?observeStep():letStep());need(";");
        }
        need("where");const where=expr(env);need(";");
        need("order");const order=list(()=>{
          const expression=expr(env),direction=take().s;
          if(direction!=="asc"&&direction!=="desc")fail("expected asc or desc");
          return {expression,direction};
        },";");
        need(";");need("endchoose");
        steps.push({kind,alias,relation,by,observations,where,order});
      }else if(kind==="require"){
        const expression=expr(env);need("else");
        const message=expr(env);
        steps.push(message.op==="literal"&&message.type==="text"?
          {kind,expression,code:message.value}:{kind,expression,message});
      }else if(kind==="set"||kind==="delete"){
        const alias=aliasName();
        const fields=kind==="set"?bindings(false,aliasInfo.get(alias)?.fieldIdentity):undefined;
        const when=match("when")?expr(env):undefined;
        steps.push({kind,alias,...(fields?{fields}:{}),...(when?{when}:{})});
      }else if(kind==="return"){
        steps.push({kind,fields:bindings(false,undefined,true)});
      }else fail("unknown relation action step "+kind);
      need(";");
    }
    if(mark()!==end)fail("invalid action boundary");
    const operation={name,parameters,steps};
    parsedActions.set(name,operation);activeActions.delete(name);operations.push(operation);
    restore(resume);return operation;
  }
  for(const declaration of actionDecls)resolveAction(declaration.name);
  return {relations,views,...(constraints.length?{constraints}:{}),...(operations.length?{operations}:{})};
}
// Immutable compiler-owned values carry private validation provenance.
// A caller-supplied hash or a caller-frozen object is not provenance.
const functionInfo=new WeakMap(),expressionInfo=new WeakMap(),programInfo=new WeakMap();
const schema="gs-code/native-v0";
function freezeTree(value){
  if(value&&typeof value==="object"&&!Object.isFrozen(value)){
    for(const child of Object.values(value))freezeTree(child);
    Object.freeze(value);
  }
  return value;
}
// Shared structural facts are independent of the enclosing scope. A
// cached node is usable only if every free binding and callable signature
// is valid in the new context. This avoids per-scope copies of pure nodes.
function registerExpression(e){
  let info=expressionInfo.get(e);
  if(info)return info;
  const calls=new Map(),variables=new Map();
  let height=0;
  if(e.op==="var")variables.set(e.name,e.type);
  if(isNativeInvocation(e)){
    const shape=invocationSignature(e.op,e.args,e.op==="map"?nativeSequenceElementType(e.type):undefined);
    calls.set(e.callee,{parameters:shape.parameters,resultType:shape.stepResult??e.type});
  }
  for(const child of e.args??[]){
    const nested=registerExpression(child);
    height=Math.max(height,nested.height+1);
    for(const [name,signature] of nested.calls)calls.set(name,signature);
    for(const [name,type] of nested.variables)variables.set(name,type);
  }
  if(height>128)fail("expression nesting exceeds 128");
  freezeTree(e);
  info={calls,variables,height};
  expressionInfo.set(e,info);return info;
}
// Preserve the public v0 canonical byte identity without keeping a
// duplicate expanded function JSON string for every declaration. Each
// immutable root owns one encoding, and function fragments refer to it.
const expressionBytes=new WeakMap();
function encodedExpression(e){
  if(!expressionBytes.has(e))
    expressionBytes.set(e,Buffer.from(JSON.stringify(canonical(e))));
  return expressionBytes.get(e);
}
function functionFragments(fn){
  const parts=['{"body":',encodedExpression(fn.body),',"ensures":['];
  const append=expressions=>{
    for(let i=0;i<expressions.length;i++){
      if(i)parts.push(",");
      parts.push(encodedExpression(expressions[i]));
    }
  };
  append(fn.ensures);
  parts.push('],"name":'+JSON.stringify(fn.name)+',"parameters":'+
    JSON.stringify(canonical(fn.parameters))+',"requires":[');
  append(fn.requires);
  parts.push('],"resultType":'+JSON.stringify(fn.resultType));
  return parts;
}
function canonicalFunction(fn,version=schema){
  const roots=shareNativeExpressionRoots([fn.body,...fn.requires,...fn.ensures],{occurrences:true});
  for(const root of roots)registerExpression(root);
  const body=roots[0],requires=roots.slice(1,1+fn.requires.length),ensures=roots.slice(1+fn.requires.length);
  const value={...fn,body,requires,ensures};
  if(version===nativeGraphSchema){
    const result={...value,semanticHash:hashObject(nativeFunctionObject(value,{graph:true}))};
    registerFunction(result,undefined,version);
    return result;
  }
  const fragments=functionFragments(value),digest=createHash("sha256");
  for(const part of fragments)digest.update(part);
  const result={...value,semanticHash:digest.update("}").digest("hex")};
  registerFunction(result,fragments,version);
  return result;
}
function registerFunction(fn,fragments,version=schema){
  let info=functionInfo.get(fn);
  if(info)return info;
  const calls=new Map();
  for(const e of [fn.body,...fn.requires,...fn.ensures])
    for(const [name,signature] of registerExpression(e).calls)calls.set(name,signature);
  freezeTree(fn);
  info={calls,version,...(version===nativeGraphSchema?{}:{fragments:Object.freeze([...(fragments??functionFragments(fn)),
    ',"semanticHash":'+JSON.stringify(fn.semanticHash)+'}'])})};
  functionInfo.set(fn,info);
  return info;
}
export function isCanonicalNativeProgram(input){return programInfo.has(input);}
// Inspect the resident source representation and the canonical execution
// graph separately; source paths remain independently addressable.
export function nativeProgramGraphStats(input){
  const program=validateNativeProgram(input);
  const roots=program.functions.flatMap(f=>[f.body,...f.requires,...f.ensures]);
  return {source:nativeExpressionReferenceStats(roots),
    computation:nativeExpressionReferenceStats(shareNativeExpressionRoots(roots))};
}
export function nativeValidationStats(program){
  const info=programInfo.get(program);
  if(!info)fail("expected compiler-owned native program");
  return {...info.stats};
}
// Structural totality is a property of a declaration in its current
// dependency graph. Non-call primitives are total on their typed domain.
export function nativeFunctionTotal(program,name){
  const info=programInfo.get(program);
  if(!info)fail("expected compiler-owned native program");
  return info.total.get(name)===true;
}
export function nativeDependencies(fn){
  const info=functionInfo.get(fn);
  if(!info)fail("expected compiler-owned native function");
  return [...info.calls.keys()];
}
function matchingCalls(info,signatures){
  for(const [name,expected] of info.calls){
    const actual=signatures.get(name);
    if(!actual||actual.resultType!==expected.resultType||
      actual.parameters.length!==expected.parameters.length||
      actual.parameters.some((p,i)=>p.type!==expected.parameters[i]))return false;
  }
  return true;
}
function finalizeNative(functions,stats={mode:"source",functionsValidated:functions.length,functionsReused:0,expressionsValidated:null,expressionSubtreesReused:0},version=schema,prior){
  // The graph walk uses validated call summaries, not every unchanged AST.
  const byName=new Map(functions.map(f=>[f.name,f])),visiting=new Set(),total=new Map();
  for(const f of functions)registerFunction(f,undefined,version);
  function visit(name){
    if(total.has(name))return total.get(name);
    if(visiting.has(name))fail("recursive function dependency not implemented: "+name);
    const fn=byName.get(name);
    if(!fn)fail("unknown function "+name);
    visiting.add(name);
    let yes=fn.requires.length===0;
    // Visit every edge even after finding a partial callee, for cycle checks.
    for(const dep of functionInfo.get(fn).calls.keys())if(!visit(dep))yes=false;
    visiting.delete(name);total.set(name,yes);
    return yes;
  }
  for(const f of functions)visit(f.name);
  // Postconditions may observe the same total operations as an
  // implementation. Their calls must have a defined result on every
  // typed argument; no proof path may erase a partial observation.
  for(const f of functions)
    for(const e of f.ensures)
      for(const name of registerExpression(e).calls.keys())
        if(!total.get(name))fail("postcondition invokes a partial function "+name+" in "+f.name);
  let semanticHash,index;
  if(version===nativeGraphSchema){
    const refs=functions.map(f=>f.semanticHash);
    index=nativeFunctionIndex(refs,programInfo.get(prior)?.index);
    semanticHash=hashObject(nativeProgramRoot(version,refs,index));
    stats={...stats,indexNodesRehashed:index.rehashed,indexNodesReused:index.reused};
  }else{
    // Stream the identical historical v0 canonical byte fingerprint.
    const digest=createHash("sha256");
    digest.update('{"functions":[');
    for(let i=0;i<functions.length;i++){
      if(i)digest.update(",");
      for(const part of functionInfo.get(functions[i]).fragments)digest.update(part);
    }
    digest.update('],"schema":'+JSON.stringify(schema)+'}');
    semanticHash=digest.digest("hex");
  }
  const program=Object.freeze({schema:version,functions:Object.freeze(functions),semanticHash});
  programInfo.set(program,{stats:Object.freeze({...stats}),total,index});
  return program;
}

// Text is one frontend to the same canonical typed IR. Structured clients
// can supply expressions without redundant type annotations or fingerprints.
let _arity;
const getArity=()=>_arity??=new Map(Object.entries(getOperatorRules()).map(([op,rule])=>[op,rule.length]));
const identifier=name=>typeof name==="string"&&/^[A-Za-z_][A-Za-z_0-9]*$/.test(name)&&!getReserved().has(name);
function shape(obj,required,optional=[]){
  if(!obj||typeof obj!=="object"||Array.isArray(obj)||
    !required.every(k=>Object.hasOwn(obj,k))||
    !Object.keys(obj).every(k=>required.includes(k)||optional.includes(k)))
    fail("invalid native IR object");
}
function matchHash(input,output){
  if(Object.hasOwn(input,"semanticHash")&&input.semanticHash!==output.semanticHash)
    fail("native IR fingerprint mismatch");
}
function isTotalContractCallee(callee,signatures,callerName,visiting=new Set()){
  if(!callee||callee===callerName||visiting.has(callee))return false;
  const sig=signatures.get(callee);
  if(!sig||!Array.isArray(sig.requires)||sig.requires.length>0)return false;
  if(!sig.body||typeof sig.body!=="object")return false;
  visiting.add(callee);
  const stack=[sig.body],seen=new Set();
  while(stack.length){
    const n=stack.pop();
    if(!n||typeof n!=="object"||seen.has(n))continue;
    seen.add(n);
    if(isNativeInvocation(n)){
      if(!isTotalContractCallee(n.callee,signatures,callerName,visiting))return false;
    }
    if(Array.isArray(n.args))for(const a of n.args)stack.push(a);
  }
  visiting.delete(callee);
  return true;
}
function checkExpression(e,env,signatures,allowCalls,stats,depth=0,validated=new WeakMap()){
  if(depth>128)fail("expression nesting exceeds 128");
  if(!e||typeof e!=="object"||Array.isArray(e))fail("invalid native IR expression");
  const known=validated.get(e)??modelValidatedExpressions.get(e)??e,cached=expressionInfo.get(known);
  if(cached&&depth+cached.height<=128&&(allowCalls===true||!cached.calls.size)&&
    [...cached.variables].every(([name,type])=>env.get(name)===type)&&
    [...cached.calls.keys()].every(name=>!env.has(name))&&matchingCalls(cached,signatures)){
    stats.expressionSubtreesReused++;return known;
  }
  stats.expressionsValidated++;
  const sub=a=>checkExpression(a,env,signatures,allowCalls,stats,depth+1,validated);
  let out;
  if(e.op==="literal"){
    shape(e,["op","value"],["type"]);
    if(e.type==="text"&&typeof e.value==="string")out=text(e.value);
    else if(typeof e.value==="boolean")out=bool(e.value);
    else if(typeof e.value==="string"&&/^-?\d+$/.test(e.value))out=int(e.value);
    else if(Number.isSafeInteger(e.value))out=int(e.value);
    else fail("invalid native IR literal");
  }else if(e.op==="var"){
    shape(e,["op","name"],["type"]);
    if(env.has(e.name))out={op:"var",type:env.get(e.name),name:e.name};
    else if(!Object.hasOwn(e,"type")&&typeof e.name==="string"&&e.name.includes(".")){
      // Untyped syntax-graph references use the same longest admitted
      // binding as the source parser. Typed portable IR stays explicit.
      const parts=e.name.split(".");let count=parts.length-1;
      while(count>0&&!env.has(parts.slice(0,count).join(".")))count--;
      if(!count)fail("unknown expression or variable "+e.name);
      const name=parts.slice(0,count).join(".");
      out={op:"var",type:env.get(name),name};
      for(const field of parts.slice(count))out=checked("field",[out,text(field)]);
    }else fail("unknown expression or variable "+e.name);
  }else if(isNativeInvocation(e)){
    shape(e,["op","callee","args"],["type"]);
    if(!allowCalls)fail("function calls in contracts are not implemented in this fragment");
    if(allowCalls!==true){
      if(!isTotalContractCallee(e.callee,signatures,allowCalls.contractCaller))
        fail("function calls in contracts are not implemented in this fragment");
    }
    if(env.has(e.callee))fail("parameter is not callable "+e.callee);
    const sig=signatures.get(e.callee);
    if(!sig)fail("unknown function "+e.callee);
    if(!Array.isArray(e.args))fail("argument types do not match "+e.callee);
    const args=e.args.map(sub);
    out=checkedInvocation(e.op,e.callee,args,{parameterTypes:sig.parameters.map(p=>p.type),resultType:sig.resultType});
  }else{
    shape(e,["op","args"],["type"]);
    if(!Array.isArray(e.args)||!["ints","record","field","seq","seq_len","seq_get","seq_concat","seq_set","variant","is_case","case_get"].includes(e.op)&&(!arity.has(e.op)||e.args.length!==getArity().get(e.op)))
      fail("unknown operator or invalid arity "+e.op);
    out=checked(e.op,e.args.map(sub));
  }
  if(Object.hasOwn(e,"type")&&e.type!==out.type)fail("native IR type annotation mismatch");
  // Validate a raw stored shared node once. Keep invocation occurrences
  // separate so code generation cannot inherit another path's evidence.
  const info=registerExpression(out);
  if(!info.calls.size)validated.set(e,out);
  return out;
}
// Shared typed, total expression frontend for read-only semantic projections.
export function validateNativeExpression(expression,bindings,resultType,{functions}={}){
  if(resultType!==undefined&&!types.has(resultType))fail("invalid expression result type");
  const stats={expressionsValidated:0,expressionSubtreesReused:0};
  const checked=checkExpression(expression,bindings,functions??new Map(),functions!==undefined,stats);
  const [typed]=shareNativeExpressionRoots([checked],{occurrences:true});
  if(resultType!==undefined&&typed.type!==resultType)fail("expression type differs from declared result type");
  const info=registerExpression(typed);
  // Only a parser-owned immutable expression can retain the result of
  // ordinary canonical validation across model compilations. The same
  // binding/type checks in checkExpression still govern every reuse.
  if(modelSourceExpressions.has(expression)&&!info.calls.size)modelValidatedExpressions.set(expression,typed);
  return typed;
}
export function nativeProgramIdentityIndex(program){
  const index=programInfo.get(program)?.index;
  if(!index)fail("expected canonical graph-native program");
  return index;
}
export function nativeNodeIdentity(program,node){
  return program.schema===nativeGraphSchema?nativeExpressionObjectHash(node):hashObject(node);
}
export function upgradeNativeProgram(input){
  const program=validateNativeProgram(input);
  if(program.schema===nativeGraphSchema)return program;
  return validateNativeProgram({schema:nativeGraphSchema,functions:program.functions.map(({semanticHash,...fn})=>fn)});
}
export function validateNativeProgram(input,{prior}={}){
  if(isCanonicalNativeProgram(input))return input;
  if(isNativeProgramGraph(input))return importNativeProgramGraph(input);
  shape(input,["schema","functions"],["semanticHash"]);
  if((input.schema!==schema&&input.schema!==nativeGraphSchema)||!Array.isArray(input.functions))fail("invalid native IR program");
  const signatures=new Map();
  for(const f of input.functions){
    shape(f,["name","parameters","resultType","requires","ensures","body"],["semanticHash"]);
    if(!identifier(f.name)||signatures.has(f.name)||!types.has(f.resultType)||!Array.isArray(f.parameters)||
      !Array.isArray(f.requires)||!Array.isArray(f.ensures))fail("invalid or duplicate native function");
    if(functionInfo.has(f)){signatures.set(f.name,f);continue;}
    const names=new Set();
    for(const p of f.parameters){
      shape(p,["name","type"]);
      if(!identifier(p.name)||names.has(p.name)||!types.has(p.type))fail("invalid or duplicate native parameter");
      names.add(p.name);
    }
    signatures.set(f.name,f);
  }
  const stats={mode:"structured",functionsValidated:0,functionsReused:0,expressionsValidated:0,expressionSubtreesReused:0};
  const validated=new WeakMap();
  const functions=input.functions.map(f=>{
    const info=functionInfo.get(f);
    if(info?.version===input.schema&&matchingCalls(info,signatures)){stats.functionsReused++;return f;}
    stats.functionsValidated++;
    const parameters=f.parameters.map(({name,type})=>({name,type}));
    const env=new Map(parameters.map(({name,type})=>[name,type]));
    const postEnv=new Map(env);postEnv.set("result",f.resultType);
    const requires=f.requires.map(e=>checkExpression(e,env,signatures,{contractCaller:f.name},stats,0,validated));
    const ensures=f.ensures.map(e=>checkExpression(e,postEnv,signatures,true,stats,0,validated));
    if([...requires,...ensures].some(e=>e.type!=="bool"))fail("native contract must be bool");
    const body=checkExpression(f.body,env,signatures,true,stats,0,validated);
    if(body.type!==f.resultType)fail("body type differs from result type of "+f.name);
    const fn={name:f.name,parameters,resultType:f.resultType,requires,ensures,body};
    const result=canonicalFunction(fn,input.schema);matchHash(f,result);return result;
  });
  const program=finalizeNative(functions,stats,input.schema,prior);matchHash(input,program);return program;
}

export class NativePreconditionError extends Error {
  constructor(callee,argumentsMap){
    super("GS precondition failed for "+callee);
    this.callee=callee;this.argumentsMap=argumentsMap;
  }
}
const bodyPlans=new WeakMap();
function sharedBody(fn){
  if(bodyPlans.has(fn))return bodyPlans.get(fn);
  const [root]=shareNativeExpressionRoots([fn.body]);
  let uniqueWork=0,uniqueOperations=0;
  const [expandedWork]=mapNativeExpressionGraph([root],(node,children)=>{
    const operation=node.args!==undefined;
    // Scalar dispatch is cheap; iteration and materialized text/collection
    // work can dominate it. Weigh the eliminated work against graph
    // bookkeeping instead of dispatching every repeated leaf via a map.
    const weight=operation?(isNativeIteration(node)?8:
      node.type==="text"||node.type==="ints"||node.args.some(a=>a.type==="text"||a.type==="ints")?4:1):0;
    uniqueWork+=weight;
    if(operation)uniqueOperations++;
    return Math.min(Number.MAX_SAFE_INTEGER,weight+(children??[]).reduce((a,b)=>a+b,0));
  });
  const plan=uniqueOperations>0&&expandedWork-uniqueWork>=2*uniqueOperations?root:null;
  bodyPlans.set(fn,plan);
  return plan;
}
function evaluateNativePreconditions(fn,env,functions,memo=new Map()){
  return functionInfo.get(fn)?.version===nativeGraphSchema||fn.schema==="gs-code/native-execution-graph-v1"?
    everyNativeGraph(fn.requires,env,functions,memo):fn.requires.every(e=>evaluateNative(e,env,functions,memo));
}
export function evaluateNativeFunctionBody(fn,env,functions,memo=new Map()){
  // Only validated immutable declarations may retain an execution plan.
  if(fn.schema==="gs-code/native-execution-graph-v1")
    return evaluateNativeGraph([fn.body],env,functions,memo)[0];
  let root=bodyPlans.get(fn);
  if(root===undefined)root=functionInfo.has(fn)?sharedBody(fn):null;
  return root?evaluateNativeGraph([root],env,functions,memo)[0]:evaluateNative(fn.body,env,functions,memo);
}
// A demand scope can supply exact computation identities and retention
// accounting. Ordinary interpretation retains its existing local Map.
function nativeMemoInvoke(memo,name,values,invoke){
  if(typeof memo.invoke==="function")return memo.invoke(name,values,()=>invoke(...values));
  const key=JSON.stringify([name,values.map(encodeNativeValue)]);
  if(memo.has(key))return memo.get(key);
  const result=invoke(...values);memo.set(key,result);return result;
}
export function evaluateNativeCountedRecurrence(count,seed,captures,recurrence,invoke,metrics){
  if(count<=0n)return seed;
  if(recurrence.schema==="gs-code/affine-state-recurrence-v1")
    return executeStateRecurrence(count,seed,captures,recurrence,invoke,metrics);
  const local=new Map([[recurrence.parameters[recurrence.index],count],
    ...recurrence.parameters.slice(recurrence.index+1).map((name,i)=>[name,captures[i]])]);
  const numerator=evaluateNativeGraph([recurrence.numerator],local)[0];
  return seed+numerator/recurrence.denominator;
}
export function evaluateNativePolynomialPlan(plan,admission,functions,memo){
  const pure=new Map();
  return executeNativePolynomialDemand(plan,admission,{
    evaluateTerm:(term,env)=>evaluateNative(term,env,pure,pure),
    evaluateStep:(fn,values)=>evaluateNativeFunctionBody(fn,new Map(fn.parameters.map((p,i)=>[p.name,values[i]])),functions,pure),
    observe:typeof memo.observe==="function"?(...args)=>memo.observe(...args):undefined,
    moment:typeof memo.moment==="function"?(...args)=>memo.moment(...args):undefined,
    counted:evaluateNativeCountedRecurrence
  });
}
export function evaluateNative(e,env,functions=new Map(),memo=new Map(),childEvaluator){
  if(!childEvaluator){
    const plan=nativePolynomialDemandPlan(e,functions);
    if(plan){
      const admission=createNativePolynomialAdmission();
      for(const operand of plan.operands)admitNativePolynomialOperand(plan,admission,evaluateNative(operand,env,functions,memo));
      return evaluateNativePolynomialPlan(plan,admission,functions,memo);
    }
  }
  if(e.op==="literal")return e.type==="int"?BigInt(e.value):e.value;
  if(e.op==="var")return env.get(e.name);
  if(isNativeInvocation(e)){
    const fn=functions.get(e.callee);
    if(!fn)fail("missing callable "+e.callee);
    const values=e.args.map(childEvaluator??(a=>evaluateNative(a,env,functions,memo)));
    // Calls propagate observations through their admitted arguments.
    // Other invocation forms may inspect their complete input, including
    // optimized iteration paths that do not visit every primitive.
    if(e.op!=="call")memo.observe?.(e.op,values,fn);
    // Ordinary iteration needs a memo for shared calls within each
    // step, not an unbounded history of every prior state. A resident
    // computation scope continues to own its own retention policy.
    const stepMemo=e.op==="iterate"&&memo.constructor===Map&&
      !memo.invoke&&!memo.observe&&!memo.project&&!memo.fold&&!memo.moment&&
      functionInfo.get(fn)?.calls.size?new Map():memo;
    const invoke=(...args)=>{
      if(stepMemo!==memo)stepMemo.clear();
      const local=new Map(fn.parameters.map(({name},i)=>[name,args[i]]));
      if(!evaluateNativePreconditions(fn,local,functions,stepMemo))
        throw new NativePreconditionError(e.callee,local);
      return evaluateNativeFunctionBody(fn,local,functions,stepMemo);
    };
    if((e.op==="map"||e.op==="map_ints"||e.op==="filter")&&typeof memo.project==="function"){
      const projected=memo.project(e.op,e.type,fn,values,invoke);
      if(projected!==undefined)return projected;
    }
    if((e.op==="fold"||e.op==="seq_fold")&&typeof memo.fold==="function"){
      // The scope receives the eagerly admitted operands, never a
      // speculative branch. Undefined delegates to ordinary evaluation.
      const incremental=memo.fold(fn,values,invoke);
      if(incremental!==undefined)return incremental;
    }
    if((e.op==="iterate"||e.op==="fold")&&functionInfo.has(fn)){
      const append=nativeSequenceBuilderPlan(fn);
      if(append?.inline&&!values.some(isNativePersistentSequence))return executeNativeAppend(append,e.op,values[0],values[1],values.slice(2),(term,local)=>evaluateNative(term,local,functions,memo));
    }
    if(e.op==="iterate"||e.op==="fold"){
      const [source,seed,...captures]=values,fold=e.op==="fold",
        count=fold?BigInt(source.length):source;
      if(count<=0n)return seed;
      const recurrence=fold?countedFoldRecurrence(fn):countedRecurrence(fn);
      if(recurrence)return evaluateNativeCountedRecurrence(count,seed,captures,recurrence,
        fold?(a,i,...cs)=>invoke(a,0n,i,...cs):invoke);
    }
    // An index-independent pure step that returns the identical seed
    // has reached an exact fixed point. This is also how an absorbing
    // rejected state transition stops without enumerating the remainder.
    if(e.op==="iterate"&&fn.requires.length===0&&functionInfo.has(fn)&&
      !expressionInfo.get(fn.body).variables.has(fn.parameters[1].name)){
      const [count,seed,...captures]=values;
      let result=seed;
      for(let i=0n;i<count;i++){
        const next=invoke(result,i,...captures);
        if(next===result)return result;
        result=next;
      }
      return result;
    }
    if(isNativeIteration(e))return nativeRuntimeIterationPrimitives[e.op](invoke,...(e.op==="map"?[e.type]:[]),...values);
    return nativeMemoInvoke(memo,e.callee,values,invoke);
  }
  const read=childEvaluator??(arg=>evaluateNative(arg,env,functions,memo));
  const selection=nativeLazyOperators[e.op];
  if(selection){
    const guard=read(e.args[0]),index=selection[guard?1:0];
    return index===0?guard:read(e.args[index]);
  }
  const rule=nativeStrictOperators[e.op];
  if(rule){
    const a=read(e.args[0]);
    if(typeof rule==="function")return rule.length===1?rule(a):rule(a,read(e.args[1]));
    const type=e.args[0].type??nativeValueType(a),b=read(e.args[1]);
    if((isNativeRecordType(type)||isNativeGenericSequenceType(type)||isNativeChoiceType(type))&&(e.op==="eq"||e.op==="ne")){
      memo.observe?.(e.op,[a,b]);
      const same=nativeEqual(a,b);return e.op==="eq"?same:!same;
    }
    if(type==="ints")memo.observe?.(e.op,[a,b]);
    if(type==="ints"&&(e.op==="eq"||e.op==="ne")&&(isNativePersistentSequence(a)||isNativePersistentSequence(b))){
      const same=nativeEqual(a,b);return e.op==="eq"?same:!same;
    }
    const evaluate=rule[type]??rule.int;
    return evaluate(a,b);
  }
  if(Object.hasOwn(nativePrimitives,e.op)){
    const values=e.args.map(read);
    if(memo.observeRead&&(e.op==="seq_get"||e.op==="ints_get")){
      const result=nativeRuntimePrimitives[e.op](...values);
      memo.observeRead(e,values,result);return result;
    }
    memo.observe?.(e.op,values,undefined,e);
    return nativeRuntimePrimitives[e.op](...values);
  }
  fail("unknown IR operator "+e.op);
}
export class NativeArgumentError extends Error {}
const argumentError=message=>{throw new NativeArgumentError("GS "+message);};
// Normalized argument arrays are immutable compiler-owned values. A
// demand may offer an earlier admitted array as an equality witness;
// every element of the new input is still admitted in its original order.
const admittedNativeSequences=new WeakSet();

export const isAdmittedNativeSequence=value=>admittedNativeSequences.has(value);
function admitNativeSequence(input,name,witness){
  if(admittedNativeSequences.has(input))return input;
  const prior=admittedNativeSequences.has(witness)?witness:undefined;
  let values=prior?undefined:[],i=0;
  for(const x of input){
    if(typeof x!=="bigint"&&!Number.isSafeInteger(x)&&!(typeof x==="string"&&/^-?\d+$/.test(x)))
      argumentError("invalid ints element in "+name);
    const value=typeof x==="bigint"?x:BigInt(x);
    if(values===undefined&&value!==prior[i])values=prior.slice(0,i);
    if(values!==undefined)values.push(value);
    i++;
  }
  if(values===undefined){
    if(i===prior.length)return prior;
    values=prior.slice(0,i);
  }
  Object.freeze(values);admittedNativeSequences.add(values);return values;
}
export function nativeArguments(fn,args,{persistentSequences=false,sequenceWitness}={}){
  if(!args||typeof args!=="object"||Array.isArray(args)||Object.keys(args).length!==fn.parameters.length)argumentError("argument shape mismatch");
  function admit(type,v,name){
    if(type==="bool"&&typeof v==="boolean"||type==="text"&&typeof v==="string")return v;
    if(type==="int"&&(typeof v==="bigint"||Number.isSafeInteger(v)||(typeof v==="string"&&/^-?\d+$/.test(v))))return BigInt(v);
    const cases=nativeChoiceCases(type);
    if(cases){
      const payload=nativeCaseType(type,v?.tag);
      if(!payload||!v||typeof v!=="object"||Object.keys(v).length!==2||!Object.hasOwn(v,"tag")||!Object.hasOwn(v,"value")||
        nativeVariantType(v)&&nativeVariantType(v)!==type)argumentError("invalid choice argument "+name);
      return variant(type,v.tag,admit(payload,v.value,name+"."+v.tag));
    }
    const element=isNativeGenericSequenceType(type)?nativeSequenceElementType(type):undefined;
    if(element){
      const input=nativeGenericSequenceType(v)===type?v.values:v;
      if(!Array.isArray(input)&&!isNativePersistentStorage(input))argumentError("invalid sequence argument "+name);
      const values=Array.from(input,(item,i)=>admit(element,item,name+"["+i+"]"));
      return persistentSequences?persistentNativeSequenceValue(type,values):nativeSequenceValue(type,values);
    }
    const fields=nativeRecordFields(type);
    if(fields){
      if(!nativeRecordValueObject(v)||Object.keys(v).length!==fields.length||
        fields.some(f=>!Object.hasOwn(v,f.name)))argumentError("invalid record argument "+name);
      return Object.freeze(Object.fromEntries(fields.map(f=>[f.name,admit(f.type,v[f.name],name+"."+f.name)])));
    }
    // Compiler-owned immutable sequence capabilities are already typed.
    // JSON callers cannot manufacture a resident storage identity.
    if(type==="ints"&&isNativePersistentSequence(v))return v;
    if(type==="ints"&&Array.isArray(v)){
      if(persistentSequences){
        const retained=knownNativeSequence(v);if(retained)return retained;
      }
      // Select a candidate witness without trusting the identity of
      // caller-owned mutable arrays. Admission still compares each cell.
      const witness=persistentSequences?undefined:
        typeof sequenceWitness==="function"?sequenceWitness(v):sequenceWitness;
      const values=admitNativeSequence(v,name,witness);
      return persistentSequences?persistentNativeSequence(values):values;
    }
    argumentError("invalid "+type+" argument "+name);
  }
  return new Map(fn.parameters.map(({name,type})=>{
    if(!Object.hasOwn(args,name))argumentError("missing argument "+name);
    return [name,admit(type,args[name],name)];
  }));
}
export function runNative(source,name,args,options){
  return executeNative(compileNative(source),name,args,undefined,undefined,options);
}
export function runNativeProgram(program,name,args,options){
  return executeNative(validateNativeProgram(program),name,args,undefined,undefined,options);
}
function executeNative(program,name,args,functions=new Map(program.functions.map(f=>[f.name,f])),memo,{physicalRegions=true,pointwiseDemand=true,denseFusion=true,algebraicDemand=true}={}){
  const fn=functions.get(name);
  if(!fn)fail("unknown function "+name);
  const env=nativeArguments(fn,args);
  if(memo===undefined&&physicalRegions&&fn.parameters.some(p=>p.type==="ints")){
    const region=tryNativeOwnedRegion(program,fn,env,functions,{pointwiseDemand,denseFusion,algebraicDemand});
    if(region!==undefined)return region.value;
  }
  return evaluateNativeEntry(fn,env,functions,memo);
}
// Internal execution boundary for already admitted native bindings.
// A sequence demand owns its bindings and never publishes mutable inputs.
export function evaluateNativeEntry(fn,env,functions,memo){
  const name=fn.name;
  if(memo===undefined){
    if(!evaluateNativePreconditions(fn,env,functions))fail("precondition failed for "+name);
    return evaluateNativeFunctionBody(fn,env,functions);
  }
  return nativeMemoInvoke(memo,name,[...env.values()],()=>{
    if(!evaluateNativePreconditions(fn,env,functions,memo))fail("precondition failed for "+name);
    return evaluateNativeFunctionBody(fn,env,functions,memo);
  });
}
// Multiple roots use the same ordinary interpreter, argument admission,
// lazy control flow and precondition checks, not a separate evaluator.
export function evaluateNativeEntries(input,requests,memo=new Map()){
  const program=validateNativeProgram(input),functions=new Map(program.functions.map(f=>[f.name,f]));
  if(!Array.isArray(requests)||!requests.length)fail("expected native execution requests");
  return requests.map(request=>executeNative(program,request.function,request.arguments,functions,memo));
}

// --- merged from src/native-binding-trace.mjs (R8) ---
// Source-only binding identities from the actual typed parser, not an
// approximation of the grammar. They are excluded from program hashing.
export function createNativeBindingTrace({legacyIds=true}={}){
  const structural=createNativeModelSourceTrace("structure");
  const scopes=new WeakMap(),bindings=[],counts=new Map(),legacyCounts=new Map();
  let declaration,section="body",capture;
  function scopeMap(scope){
    let m=scopes.get(scope);if(!m){m=new Map();scopes.set(scope,m);}return m;
  }
  function declare(scope,name,pos,kind,type,index){
    const key=kind+":"+name,sectionKey=section+":"+key,ordinal=counts.get(sectionKey)??0;
    counts.set(sectionKey,ordinal+1);
    const prior=legacyCounts.get(key)??0;legacyCounts.set(key,prior+1);
    const id=declaration+":"+kind+":"+(kind==="parameter"?index:section+":"+name+":"+ordinal);
    const legacyId=kind!=="parameter"&&legacyIds?declaration+":"+kind+":"+name+":"+prior:undefined;
    const binding={id,declaration,kind,name,type,...(kind==="parameter"?{}:{section}),
      ...(legacyId?{legacyId}:{}),...(pos===undefined?{}:{start:pos,end:pos+name.length}),references:[]};
    bindings.push(binding);scopeMap(scope).set(name,binding);return binding;
  }
  // The compiler's incremental source pass can record the observer
  // events of a declaration's body, independently from the freshly
  // observed headers. Replay preserves the original observation order
  // and the structural observer's ordinary deduplication semantics.
  function shiftBinding(binding,delta){
    return {...binding,...(binding.start===undefined?{}:{start:binding.start+delta,end:binding.end+delta}),
      references:binding.references.map(({start,end})=>({start:start+delta,end:end+delta}))};
  }
  return {
    member(owner,name,kind,type,pos){
      if(capture)capture.members.push([owner,name,kind,type,pos]);
      return structural.member(owner,name,kind,type,pos);
    },
    checkpoint(){capture={start:bindings.length,members:[]};},
    discard(){capture=undefined;},
    receipt(origin){
      const current=capture;capture=undefined;
      return {bindings:bindings.slice(current.start).map(b=>shiftBinding(b,-origin)),
        members:current.members.map(([owner,name,kind,type,pos])=>[owner,name,kind,type,pos===undefined?undefined:pos-origin])};
    },
    replay(receipt,origin){
      for(const binding of receipt.bindings)bindings.push(shiftBinding(binding,origin));
      for(const [owner,name,kind,type,pos] of receipt.members)
        structural.member(owner,name,kind,type,pos===undefined?undefined:pos+origin);
    },
    begin(name,scope,parameters,positions=[]){
      declaration=name;section="body";counts.clear();legacyCounts.clear();
      parameters.forEach((p,i)=>declare(scope,p.name,positions[i],"parameter",p.type,i));
    },
    section(name){section=name;},
    clone(from,to){scopes.set(to,new Map(scopeMap(from)));return to;},
    declare,
    use(scope,name,pos){
      const binding=scopeMap(scope).get(name);
      if(binding)binding.references.push({start:pos,end:pos+name.length});
    },
    records(source){return [...bindings.map(b=>({...b,references:b.references.slice()})),...structural.records(source)];}
  };
}

// --- Merged from src/native-language.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// Source-only observer for the authoritative typed model parsers.
// Coordinates are UTF-16 offsets, independent of the semantic graph.
export function createNativeModelSourceTrace(family){
  const records=new Map(),scopes=new WeakMap(),counts=new Map(),pending=new Map(),seenPositions=new Map();
  const structuralOwners=new Map();
  let owner=family,capture;
  function record(event){if(capture)capture.events.push(event);}
  function scopeId(scope){
    const id=capture.scopes.get(scope);
    if(id===undefined)throw Error("GS source observer missing expression scope");
    return id;
  }
  function member(ownerType,name,kind,type,pos){
    if(typeof ownerType!=="string"||typeof type!=="string"||pos===undefined)return;
    if(capture)record(["member",ownerType,name,kind,type,pos-capture.origin]);
    let digest=structuralOwners.get(ownerType);
    if(!digest){digest=createHash("sha256").update(ownerType).digest("hex");structuralOwners.set(ownerType,digest);}
    return add("structure:"+digest+":"+name,name,kind,type,pos,{ownerType,presentation:"model"});
  }
  function links(scope){
    let m=scopes.get(scope);if(!m){m=new Map();scopes.set(scope,m);}return m;
  }
  function add(id,name,kind,type,pos,details={}){
    let record=records.get(id);
    if(!record){
      record={id,name,kind,type,...details,references:[]};
      records.set(id,record);seenPositions.set(id,new Set());
    }
    if(record.name!==name)throw Error("GS source observer identity mismatch "+id);
    if(pos!==undefined){
      if(record.start===undefined){record.start=pos;record.end=pos+name.length;}
      else if(record.start!==pos)reference(id,pos);
    }
    const positions=pending.get(id);if(positions){pending.delete(id);for(const at of positions)reference(id,at);}
    return id;
  }
  function reference(id,pos){
    const b=records.get(id);
    if(pos===undefined||typeof id!=="string")return;
    if(!b){if(!pending.has(id))pending.set(id,new Set());pending.get(id).add(pos);return;}
    const seen=seenPositions.get(id);
    if(b.start===pos||seen.has(pos))return;
    seen.add(pos);b.references.push({start:pos,end:pos+b.name.length});
  }
  function bind(scope,key,id,offset){
    const record=records.get(id);
    if(!record)return;
    const at=offset??key.lastIndexOf(record.name);
    if(at<0||key.slice(at,at+record.name.length)!==record.name)return;
    const m=links(scope),list=m.get(key)??[];
    if(!list.some(v=>v.id===id&&v.offset===at))m.set(key,[...list,{id,offset:at}]);
  }
  const observer={add,reference,bind,member,has:id=>records.has(id),
    context(id){owner=id;},
    beginExpression(scope,origin){
      if(capture)throw Error("GS nested expression observation");
      capture={origin,scopes:new WeakMap([[scope,0]]),next:1,events:[]};
    },
    finishExpression(){const events=capture.events;capture=undefined;return events;},
    replayExpression(events,scope,origin){
      // Recompute identities and local ordinals in the current observer,
      // rather than copying IDs from a different lexical environment.
      const frames=[scope];
      for(const [op,...args] of events){
        if(op==="clone"){const [from,to]=args;frames[to]=observer.clone(frames[from],new Map());}
        else if(op==="use"){const [id,name,pos]=args;observer.use(frames[id],name,origin+pos);}
        else if(op==="declare"){const [id,name,pos,kind,type]=args;observer.declare(frames[id],name,origin+pos,kind,type);}
        else if(op==="member"){const [type,name,kind,result,pos]=args;member(type,name,kind,result,origin+pos);}
      }
    },
    clone(from,to){
      scopes.set(to,new Map(links(from)));
      if(capture){const id=capture.next++;capture.scopes.set(to,id);record(["clone",scopeId(from),id]);}
      return to;
    },
    use(scope,name,pos){
      if(capture)record(["use",scopeId(scope),name,pos-capture.origin]);
      for(const {id,offset} of links(scope).get(name)??[])reference(id,pos+offset);
    },
    declare(scope,name,pos,kind,type){
      if(capture)record(["declare",scopeId(scope),name,pos-capture.origin,kind,type]);
      const key=owner+":"+kind+":"+name,ordinal=counts.get(key)??0;
      counts.set(key,ordinal+1);
      const id=add(key+":"+ordinal,name,kind,type,pos,{owner});
      links(scope).delete(name);bind(scope,name,id,0);
      return id;
    },
    // Return only observed source symbols; compiler-generated objects with
    // no spelling in this source do not need a presentation label.
    records(source){
      const result=[];
      for(const record of records.values()){
        const positions=[...(record.start===undefined?[]:[{start:record.start,end:record.end}]),...record.references];
        if(!positions.length)continue;
        for(const span of positions)
          if(source.slice(span.start,span.end)!==record.name)throw Error("GS source observer coordinate mismatch "+record.id+" at "+span.start);
        result.push({...record,references:record.references.slice().sort((a,b)=>a.start-b.start)});
      }
      return result;
    }
  };
  return observer;
}

// --- Merged from src/native-visual-composition.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Exact parametric composition. Hard affine equations are reduced at
// compile time; unconstrained degrees of freedom get reversible defaults.
// The published plan contains only integer coefficients, no solver or UI.
const _r14_0_fail=m=>{throw new Error("GS composition "+m);};
class CompositionConflict extends Error{
  constructor(){super("GS composition inconsistent relations");}
}
const inconsistent=()=>{throw new CompositionConflict();};
const own=(x,k)=>Object.hasOwn(x,k);
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const abs=x=>x<0n?-x:x;
function gcd(a,b){a=abs(a);b=abs(b);while(b)[a,b]=[b,a%b];return a;}
const constant="$";
const horizontal=["left","right","width","center"];
const vertical=["top","bottom","height","middle","natural"];
const validInt=v=>typeof v==="string"&&/^(0|-?[1-9][0-9]*)$/.test(v);
const integer=(v,min)=>Number.isSafeInteger(v)&&v>=min;
function _r14_0_shape(x,required,optional=[]){
  if(!object(x)||required.some(k=>!own(x,k))||Object.keys(x).some(k=>!required.includes(k)&&!optional.includes(k)))_r14_0_fail("invalid declaration");
}
function put(map,key,n){if(n===0n)map.delete(key);else map.set(key,n);}
function combine(a,b,x=1n,y=1n){
  const out=new Map();
  for(const [key,n] of a)put(out,key,n*x);
  for(const [key,n] of b)put(out,key,algebra.linear_combination(1n,y,out.get(key)??0n,n));
  return out;
}
function row(map){
  let factor=0n;
  for(const n of map.values())factor=gcd(factor,n);
  if(factor<=1n)return map;
  return new Map([...map].map(([k,n])=>[k,n/factor]));
}
function affine(n,d=1n){
  let g=d;
  for(const c of n.values())g=gcd(g,c);
  if(g>1n)return {n:new Map([...n].map(([k,v])=>[k,v/g])),d:d/g};
  return {n,d};
}
const number=n=>affine(n===0n?new Map():new Map([[constant,n]]));
const variable=k=>affine(new Map([[k,1n]]));
const plus=(a,b,sign=1n)=>affine(combine(a.n,b.n,b.d,sign*a.d),a.d*b.d);
const scale=(a,n,d=1n)=>affine(combine(a.n,new Map(),n),a.d*d);
const numeric=a=>[...a.n.keys()].every(k=>k===constant);
export function nativeCompositionBindings(children){
  const out=new Map([["frame.width","int"]]);
  for(const {id} of children){
    if(id==="frame")_r14_0_fail("frame is the composition environment");
    for(const key of [...horizontal,...vertical])out.set(id+"."+key,"int");
  }
  return out;
}
function expand(name,bindings){
  if(!bindings.has(name))_r14_0_fail("unknown anchor "+name);
  if(name==="frame.width")return variable(name);
  const [id,key]=name.split("."),v=k=>variable(id+"."+k);
  if(key==="width")return plus(v("right"),v("left"),-1n);
  if(key==="center")return scale(plus(v("left"),v("right")),1n,2n);
  if(key==="height")return plus(v("bottom"),v("top"),-1n);
  if(key==="middle")return scale(plus(v("top"),v("bottom")),1n,2n);
  return variable(name);
}
function expression(e,bindings){
  if(!object(e)||e.type!=="int")_r14_0_fail("expected affine integer expression");
  if(e.op==="literal"){
    _r14_0_shape(e,["op","type","value"]);
    if(!validInt(e.value))_r14_0_fail("invalid affine constant");
    return number(BigInt(e.value));
  }
  if(e.op==="var"){_r14_0_shape(e,["op","type","name"]);return expand(e.name,bindings);}
  _r14_0_shape(e,["op","type","args"]);
  if(!Array.isArray(e.args)||e.args.length!==(e.op==="neg"?1:2))_r14_0_fail("invalid affine operands");
  const a=expression(e.args[0],bindings);
  if(e.op==="neg")return scale(a,-1n);
  const b=expression(e.args[1],bindings);
  if(e.op==="add"||e.op==="sub")return plus(a,b,e.op==="sub"?-1n:1n);
  if(e.op==="mul"){
    if(numeric(a))return scale(b,a.n.get(constant)??0n,a.d);
    if(numeric(b))return scale(a,b.n.get(constant)??0n,b.d);
  }
  _r14_0_fail("non-affine relation");
}
const difference=(a,b)=>row(plus(a,b,-1n).n);
function eliminate(a,b,key){
  const x=a.get(key);
  if(x===undefined)return a;
  return row(combine(a,b,b.get(key),-x));
}
function encoded(a){
  return {denominator:String(a.d),constant:String(a.n.get(constant)??0n),
    terms:[...a.n].filter(([k])=>k!==constant).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>[k,String(v)])};
}
function solve(unknowns,hard,defaults,bounds=[]){
  const basis=new Map(),inferred=[];
  function add(input,required,name){
    let r=input;
    for(const key of unknowns)if(basis.has(key))r=eliminate(r,basis.get(key),key);
    const key=unknowns.find(k=>r.has(k));
    if(key===undefined){
      if(required&&r.size){
        if(numeric({n:r}))inconsistent();
        // Parameter-dependent consistency is checked independently below.
      }
      return;
    }
    for(const [prior,b] of basis)basis.set(prior,eliminate(b,r,key));
    basis.set(key,r);
    if(!required)inferred.push(name);
  }
  for(const r of hard)add(r,true);
  for(const [name,r] of defaults)add(r,false,name);
  if(basis.size!==unknowns.length)_r14_0_fail("unresolved composition dimensions");
  const solved=new Map(unknowns.map(key=>{
    const b=basis.get(key),p=b.get(key),rest=new Map(b);rest.delete(key);
    return [key,affine(combine(rest,new Map(),p>0n?-1n:1n),abs(p))];
  }));
  // Substitute into EVERY original relation, independently of the
  // elimination trace. A nonzero residual becomes a required condition
  // on the measured environment, never a silently relaxed equality.
  function substitute(r){
    let residual=number(0n);
    for(const [key,n] of r)residual=plus(residual,scale(solved.get(key)??variable(key),n));
    return residual;
  }
  const conditions=[];
  for(const r of hard){
    const residual=substitute(r);
    if(residual.n.size){
      if(numeric(residual))inconsistent();
      conditions.push(encoded(affine(row(residual.n))));
    }
  }
  // Inequalities are obligations on the completed plan, not equations
  // used to remove degrees of freedom. Preserve even a false constant
  // bound so another preference completion can satisfy it.
  const obligations=bounds.map(substitute).filter(a=>!numeric(a)||(a.n.get(constant)??0n)<0n)
    .map(a=>encoded(affine(row(a.n))));
  return {solutions:[...solved].map(([key,a])=>[key,encoded(a)]),conditions,inferred,
    ...(obligations.length?{bounds:obligations}:{})};
}
// Each subset has exactly one parent in this two-child enumeration of
// excluded-weight sums. The heap visits preference sets in descending
// weight without constructing an exponential list of subsets.
function rankedSubsets(preferences,total){
  const heap=[];
  const higher=(a,b)=>a.score>b.score||a.score===b.score&&a.mask>b.mask;
  function push(item){
    let i=heap.length;heap.push(item);
    while(i){const p=Math.floor((i-1)/2);if(!higher(heap[i],heap[p]))break;[heap[i],heap[p]]=[heap[p],heap[i]];i=p;}
  }
  function pop(){
    const top=heap[0],last=heap.pop();
    if(heap.length){
      heap[0]=last;
      for(let i=0;;){
        const l=i*2+1,r=l+1;
        if(l>=heap.length)break;
        const best=r<heap.length&&higher(heap[r],heap[l])?r:l;
        if(!higher(heap[best],heap[i]))break;
        [heap[i],heap[best]]=[heap[best],heap[i]];i=best;
      }
    }
    return top;
  }
  push({mask:(1n<<BigInt(preferences.length))-1n,score:total,last:-1});
  return {
    next(){
      if(!heap.length)return null;
      const current=pop(),i=current.last+1;
      if(i<preferences.length){
        const bit=1n<<BigInt(i),weight=preferences[i].weight;
        push({mask:current.mask^bit,score:current.score-weight,last:i});
        if(current.last>=0){
          const prior=1n<<BigInt(current.last);
          push({mask:current.mask^bit^prior,score:current.score+preferences[current.last].weight-weight,last:i});
        }
      }
      return current;
    }
  };
}
const decode=f=>affine(new Map([[constant,BigInt(f.constant)],...f.terms.map(([k,n])=>[k,BigInt(n)])].filter(([,n])=>n!==0n)),BigInt(f.denominator));
const floorDiv=(a,b)=>a/b-(a<0n&&a%b!==0n?1n:0n);
// Exact feasible integer widths for the horizontal solution. Vertical
// feasibility depends on the target's measured intrinsic heights.
function widthInterval(plan,ids,minWidth){
  let lo=BigInt(Math.max(1,minWidth)),hi=BigInt(Number.MAX_SAFE_INTEGER);
  function nonnegative(f){
    const a=f.n.get("frame.width")??0n,b=f.n.get(constant)??0n;
    if([...f.n.keys()].some(k=>k!==constant&&k!=="frame.width"))_r14_0_fail("invalid horizontal dependency");
    if(a>0n){const q=-floorDiv(b,a);if(q>lo)lo=q;}
    else if(a<0n){const q=floorDiv(b,-a);if(q<hi)hi=q;}
    else if(b<0n)hi=0n;
  }
  for(const f of plan.horizontal.conditions){
    const a=decode(f);nonnegative(a);nonnegative(scale(a,-1n));
  }
  for(const f of plan.horizontal.bounds??[])nonnegative(decode(f));
  const solved=new Map(plan.horizontal.solutions.map(([k,f])=>[k,decode(f)]));
  for(const id of ids){
    const l=solved.get(id+".left"),r=solved.get(id+".right");
    nonnegative(l);nonnegative(plus(variable("frame.width"),r,-1n));
    nonnegative(plus(plus(r,l,-1n),number(1n),-1n));
  }
  return lo<=hi?{minWidth:Number(lo),maxWidth:Number(hi)}:null;
}
function planKey(plan){
  const axis=a=>[a.solutions,[...new Set(a.conditions.map(f=>{
    const sign=[f.constant,...f.terms.map(t=>t[1])].find(n=>n!=="0")?.startsWith("-")?-1n:1n;
    return JSON.stringify(encoded(scale(decode(f),sign)));
  }))].sort(),[...new Set((a.bounds??[]).map(f=>JSON.stringify(f)))].sort()];
  return JSON.stringify([axis(plan.horizontal),axis(plan.vertical)]);
}
const compareText=(a,b)=>a<b?-1:a>b?1:0;
const scoreOrder=(a,b)=>BigInt(a.score)>BigInt(b.score)?-1:BigInt(a.score)<BigInt(b.score)?1:compareText(a.id,b.id);
export function compileNativeComposition(children,input,gap){
  if(!integer(gap,0)||!children.length||!Array.isArray(input))_r14_0_fail("invalid composition");
  const bindings=nativeCompositionBindings(children),seen=new Set();
  const variants=input.length?input:[{minWidth:0,relations:[]}];
  const layouts=variants.map(variant=>{
    _r14_0_shape(variant,["minWidth","relations"],["preferences","searchBudget"]);
    if(!integer(variant.minWidth,0)||seen.has(variant.minWidth)||!Array.isArray(variant.relations))_r14_0_fail("invalid or repeated arrangement width");
    seen.add(variant.minWidth);
    const hDefaults=[],vDefaults=[];
    function rows(relations){
      const h=[],v=[],hBounds=[],vBounds=[];
      for(const relation of relations){
        _r14_0_shape(relation,["op","type","args"]);
        if(!["eq","gte","lte"].includes(relation.op)||relation.type!=="bool"||!Array.isArray(relation.args)||relation.args.length!==2)
          _r14_0_fail("expected an equality or non-strict affine inequality");
        const [a,b]=relation.args.map(e=>expression(e,bindings));
        const r=relation.op==="lte"?difference(b,a):difference(a,b);
        const isVertical=[...r.keys()].some(k=>/\.(top|bottom|natural)$/.test(k));
        (relation.op==="eq"?(isVertical?v:h):(isVertical?vBounds:hBounds)).push(r);
      }
      return {h,v,hBounds,vBounds};
    }
    const hard=rows(variant.relations);
    const vars=children.map(({id})=>id);
    for(const id of vars){
      const left=variable(id+".left"),right=variable(id+".right");
      hDefaults.push([id+".left",difference(left,number(0n))],[id+".right",difference(right,variable("frame.width"))]);
      vDefaults.push([id+".height",difference(plus(variable(id+".bottom"),variable(id+".top"),-1n),variable(id+".natural"))]);
    }
    for(let i=0;i<vars.length;i++){
      const id=vars[i],previous=vars[i-1];
      vDefaults.push([id+".top",difference(variable(id+".top"),previous?plus(variable(previous+".bottom"),variable(previous+".spacing")):number(0n))]);
    }
    const hu=vars.flatMap(id=>[id+".left",id+".right"]),vu=vars.flatMap(id=>[id+".top",id+".bottom"]);
    const axisCache={h:new Map(),v:new Map()};
    let axisCompilations=0,axisCacheHits=0;
    function compileAxis(key,unknowns,defaults,selected){
      const boundsKey=key+"Bounds";
      const relevant=selected.filter(p=>p[key].length||p[boundsKey].length);
      const identity=JSON.stringify(relevant.map(p=>p.id)),cache=axisCache[key];
      if(cache.has(identity)){
        axisCacheHits++;
        const value=cache.get(identity);
        if(value===null)inconsistent();
        return value;
      }
      axisCompilations++;
      try{
        const result=solve(unknowns,[...hard[key],...relevant.flatMap(p=>p[key])],defaults,
          [...hard[boundsKey],...relevant.flatMap(p=>p[boundsKey])]);
        cache.set(identity,result);return result;
      }catch(e){if(e instanceof CompositionConflict)cache.set(identity,null);throw e;}
    }
    function compile(selected=[]){
      return {horizontal:compileAxis("h",hu,hDefaults,selected),vertical:compileAxis("v",vu,vDefaults,selected)};
    }
    const base={minWidth:variant.minWidth,...compile()};
    if(!own(variant,"preferences")&&!own(variant,"searchBudget"))return base;
    const preferences=variant.preferences??[],budget=variant.searchBudget??32,ids=new Set();
    if(!Array.isArray(preferences)||!integer(budget,1))_r14_0_fail("invalid preference search");
    const ordered=preferences.map(p=>{
      _r14_0_shape(p,["id","weight","relations"]);
      if(typeof p.id!=="string"||!/^[A-Za-z_][A-Za-z_0-9]*$/.test(p.id)||ids.has(p.id)||!integer(p.weight,1)||
        !Array.isArray(p.relations)||!p.relations.length)_r14_0_fail("invalid or repeated preference bundle");
      ids.add(p.id);
      return {id:p.id,weight:BigInt(p.weight),...rows(p.relations)};
    }).sort((a,b)=>a.weight<b.weight?-1:a.weight>b.weight?1:compareText(a.id,b.id));
    if(!ordered.length)return base;
    const total=ordered.reduce((n,p)=>n+p.weight,0n),search=rankedSubsets(ordered,total),unique=new Map();
    let examined=0,conflicts=0,infeasible=0,duplicates=0,complete=false;
    while(examined<budget){
      const next=search.next();
      if(!next||next.mask===0n){complete=true;break;}
      examined++;
      const selected=ordered.filter((_,i)=>next.mask&(1n<<BigInt(i)));
      let plan;
      try{plan=compile(selected);}
      catch(e){if(e instanceof CompositionConflict){conflicts++;continue;}throw e;}
      const interval=widthInterval(plan,vars,variant.minWidth);
      if(!interval){infeasible++;continue;}
      const preferences=selected.map(p=>p.id).sort(compareText),candidate={id:preferences.join("+"),score:String(next.score),preferences,interval,...plan};
      const key=planKey(plan),old=unique.get(key);
      if(old){duplicates++;if(scoreOrder(old,candidate)<=0)continue;}
      unique.set(key,candidate);
    }
    if(BigInt(examined)===(1n<<BigInt(ordered.length))-1n)complete=true;
    // Serialize shared axis plans once, including the base axes at
    // reference 0. Candidate identities and preference provenance stay
    // independent of geometry storage.
    const horizontalPlans=[],verticalPlans=[];
    const hIndex=new Map([[JSON.stringify(base.horizontal),0]]),vIndex=new Map([[JSON.stringify(base.vertical),0]]);
    function intern(plan,table,index){
      const key=JSON.stringify(plan);
      if(index.has(key))return index.get(key);
      table.push(plan);index.set(key,table.length);return table.length;
    }
    const candidates=[...unique.values()].sort(scoreOrder).map(({horizontal,vertical,...c})=>({...c,
      horizontalPlan:intern(horizontal,horizontalPlans,hIndex),verticalPlan:intern(vertical,verticalPlans,vIndex)}));
    return {...base,synthesis:{budget,examined,complete,conflicts,infeasible,duplicates,axisCompilations,axisCacheHits,totalWeight:String(total),
      horizontalPlans,verticalPlans,candidates}};
  }).sort((a,b)=>b.minWidth-a.minWidth);
  return {schema:"gs-code/native-composition-v1",gap,layouts};
}

// Device evaluation is exact until shared edges are rounded to logical pixels.
// The same immutable plans can be evaluated by a native window adapter.
const rational=(n,d=1n)=>{
  if(d===0n)_r14_0_fail("zero denominator");
  if(d<0n){n=-n;d=-d;}
  const g=gcd(n,d);return [n/g,d/g];
};
const addR=(a,b)=>rational(a[0]*b[1]+b[0]*a[1],a[1]*b[1]);
const subtractR=(a,b)=>addR(a,[-b[0],b[1]]);
const compareR=(a,b)=>{const v=a[0]*b[1]-b[0]*a[1];return v<0n?-1:v>0n?1:0;};
function evalFormula(formula,env){
  let value=[BigInt(formula.constant),1n];
  for(const [key,n] of formula.terms){
    const input=env.get(key);
    if(input===undefined)_r14_0_fail("missing measurement "+key);
    value=addR(value,[input[0]*BigInt(n),input[1]]);
  }
  return rational(value[0],value[1]*BigInt(formula.denominator));
}
function roundR([n,d]){
  const num=2n*n+d,den=2n*d;
  const q=num/den-(num<0n&&num%den!==0n?1n:0n);
  if(q>BigInt(Number.MAX_SAFE_INTEGER)||q<BigInt(Number.MIN_SAFE_INTEGER))return null;
  return Number(q);
}
const zero=[0n,1n],one=[1n,1n];
function evaluateAxis(axis,env){
  if(axis.conditions.some(f=>evalFormula(f,env)[0]!==0n)||(axis.bounds??[]).some(f=>evalFormula(f,env)[0]<0n))return null;
  return new Map(axis.solutions.map(([key,f])=>[key,evalFormula(f,env)]));
}
export function resolveNativeComposition(plan,ids,width,measure,visible=()=>true){
  if(plan.schema!=="gs-code/native-composition-v1"||!integer(width,1)||!Array.isArray(ids)||typeof measure!=="function")
    _r14_0_fail("invalid measured environment");
  const shown=new Map(ids.map(id=>[id,!!visible(id)])),errors=[],frame=[BigInt(width),1n];
  const env=new Map([["frame.width",frame]]);
  let measuredKey,measured;
  for(const layout of plan.layouts){
    if(width<layout.minWidth)continue;
    const variants=layout.synthesis?[...layout.synthesis.candidates,{id:"",score:"0",preferences:[],horizontalPlan:0,verticalPlan:0}]:[layout];
    for(const candidate of variants){
      if(candidate.interval&&(width<candidate.interval.minWidth||width>candidate.interval.maxWidth))continue;
      const horizontal=layout.synthesis?(candidate.horizontalPlan===0?layout.horizontal:layout.synthesis.horizontalPlans[candidate.horizontalPlan-1]):layout.horizontal;
      const vertical=layout.synthesis?(candidate.verticalPlan===0?layout.vertical:layout.synthesis.verticalPlans[candidate.verticalPlan-1]):layout.vertical;
      const h=evaluateAxis(horizontal,env);
      const reason=m=>errors.push({minWidth:layout.minWidth,reason:m,...(layout.synthesis?{candidate:candidate.id}: {})});
      if(!h){reason("horizontal relations disagree at this width");continue;}
      const sizes=[];let valid=true;
      for(const id of ids){
        const l=h.get(id+".left"),r=h.get(id+".right"),left=roundR(l),right=roundR(r);
        if(compareR(l,zero)<0||compareR(r,frame)>0||compareR(subtractR(r,l),one)<0||
          left===null||right===null||right<=left){
          valid=false;break;
        }
        sizes.push({id,left,width:right-left,visible:shown.get(id)});
      }
      if(!valid){reason("horizontal region does not fit");continue;}
      const key=JSON.stringify(sizes.map(s=>[s.id,s.width,s.visible]));
      if(key!==measuredKey){
        measured=measure(sizes);
        if(!(measured instanceof Map))_r14_0_fail("expected intrinsic height map");
        measuredKey=key;
      }
      const heights=measured;
      const inputs=new Map([...env,...h]);
      for(const id of ids){
        const height=shown.get(id)?heights.get(id):0;
        if(!integer(height,0))_r14_0_fail("invalid intrinsic height for "+id);
        inputs.set(id+".natural",[BigInt(height),1n]);
        inputs.set(id+".spacing",[BigInt(shown.get(id)?plan.gap:0),1n]);
      }
      const v=evaluateAxis(vertical,inputs);
      if(!v){reason("vertical relations disagree with measured content");continue;}
      const placements=[];let height=0;
      for(const s of sizes){
        const t=v.get(s.id+".top"),b=v.get(s.id+".bottom"),top=roundR(t),bottom=roundR(b);
        // Do not truncate content to make an infeasible arrangement appear
        // valid. The caller can try another explicit variant or show recovery.
        if(compareR(t,zero)<0||compareR(subtractR(b,t),inputs.get(s.id+".natural"))<0||
          top===null||bottom===null||bottom-top<Number(inputs.get(s.id+".natural")[0])){
          valid=false;break;
        }
        placements.push({id:s.id,x:s.left,y:top,width:s.width,height:bottom-top,visible:s.visible});
        if(s.visible)height=Math.max(height,bottom);
      }
      if(!valid){reason("vertical region does not fit measured content");continue;}
      return {status:"placed",minWidth:layout.minWidth,height,placements,diagnostics:errors,
        ...(layout.synthesis?{selection:{id:candidate.id,score:candidate.score,preferences:candidate.preferences}}:{})};
    }
  }
  return {status:"unresolved",diagnostics:errors.length?errors:[{reason:"no arrangement matches this width"}]};
}
