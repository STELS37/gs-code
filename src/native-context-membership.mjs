// A portable consumer of the EXISTING canonical program and expression
// objects. No compiler, store, parser, solver, MCP or model is initialized.
// The expected root must arrive independently of the untrusted response.
// Membership authenticates content, NOT contracts, freshness or authority.
import {hashObject} from "./snapshot.mjs";

export const nativeContextMembershipSchema="gs-code/native-context-membership-v1";
const graphSchema="gs-code/native-v1",legacySchema="gs-code/native-v0";
const fail=message=>{throw new Error("Native context membership: "+message);};
const hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const natural=value=>Number.isSafeInteger(value)&&value>=0;
const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value)&&
  (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
const keys=(value,allowed)=>record(value)&&Object.keys(value).every(key=>allowed.includes(key));
const modes=["signatures","contracts","implementation"];
function own(value){
  // The synchronous checker only retains an owned snapshot, never caller
  // aliases. structuredClone also rejects proxies and functions.
  try{return structuredClone(value);}catch{fail("expected portable data");}
}
function seal(value,seen=new Set()){
  if(value&&typeof value==="object"&&!seen.has(value)){
    seen.add(value);for(const child of Object.values(value))seal(child,seen);Object.freeze(value);
  }
  return value;
}
function table(entries,kind){
  if(!Array.isArray(entries))fail("missing "+kind+" objects");
  const result=new Map();
  for(const pair of entries){
    if(!Array.isArray(pair)||pair.length!==2||!hash(pair[0])||result.has(pair[0])||
      !record(pair[1])||pair[1].kind!==kind||hashObject(pair[1])!==pair[0])fail("invalid "+kind+" fingerprint or duplicate");
    result.set(pair[0],pair[1]);
  }
  return result;
}
function descriptor(fn,graph){
  if(!record(fn)||!natural(fn.ordinal)||!hash(fn.functionHash)||!hash(fn.semanticHash)||
    !modes.includes(fn.mode))fail("invalid function selection");
  const {ordinal,functionHash,semanticHash,distance,mode,contractDependencies,dependencies,...fields}=fn;
  const value={kind:"function",...fields,...(graph?{}:{semanticHash})};
  if(graph&&semanticHash!==functionHash||hashObject(value)!==functionHash)fail("function fingerprint mismatch");
  if(typeof fields.name!=="string"||!fields.name||!Array.isArray(fields.parameters)||
    typeof fields.resultType!=="string"||!hash(fields.body)||
    !Array.isArray(fields.requires)||!fields.requires.every(hash)||
    !Array.isArray(fields.ensures)||!fields.ensures.every(hash))fail("invalid function descriptor");
  return {ordinal,functionHash,descriptor:value};
}
function verifyIndex(program,entries,functions,loadKnownObject){
  const count=program.functions===undefined?program.functionCount:program.functions.length;
  const nodes=table(entries,"function-index"),supplied=new Set(nodes.keys()),used=new Set();
  let level=0,capacity=32;
  while(capacity<count){capacity*=32;level++;}
  function node(key,depth,length){
    let n=nodes.get(key);
    if(!n&&typeof loadKnownObject==="function"){
      n=own(loadKnownObject(key));
      if(!record(n)||n.kind!=="function-index"||hashObject(n)!==key)fail("cached index fingerprint mismatch");
      nodes.set(key,n);
    }
    const stride=32**depth;
    if(!keys(n,["kind","level","children"])||n.level!==depth||!Array.isArray(n.children)||
      n.children.length!==Math.ceil(length/stride)||n.children.length>32||!n.children.every(hash))
      fail("missing or invalid index path");
    used.add(key);return n;
  }
  if(program.functions===undefined&&count===0)node(program.functionsRoot,0,0);
  for(const fn of functions){
    if(fn.ordinal>=count)fail("function ordinal outside root");
    let key;
    if(program.functions!==undefined)key=program.functions[fn.ordinal];
    else{
      key=program.functionsRoot;
      let base=0,length=count;
      for(let depth=level;depth>=0;depth--){
        const n=node(key,depth,length),stride=32**depth,index=Math.floor((fn.ordinal-base)/stride);
        key=n.children[index];
        const next=base+index*stride;
        length=Math.min(stride,base+length-next);base=next;
      }
    }
    if(key!==fn.functionHash)fail("function is not at claimed ordinal");
  }
  if([...supplied].some(key=>!used.has(key)))fail("unreferenced index objects");
  return {count,indexObjects:used.size,directoryObjects:[...used].map(key=>[key,nodes.get(key)])};
}
function expressionContent(context,functions,loadKnownObject){
  const roots=new Set();
  for(let i=0;i<functions.length;i++){
    const fn=functions[i].descriptor,mode=context.functions[i].mode;
    if(mode!=="signatures")for(const key of [...fn.requires,...fn.ensures])roots.add(key);
    if(mode==="implementation")roots.add(fn.body);
  }
  if(context.transport==="source"){
    if(typeof context.source!=="string")fail("missing presentation source");
    // Translated/human-readable source is a presentation. Returning it as
    // verified content would require a separate typed source admission.
    return {status:"commitments-only",roots:[],objects:[],sourceVerified:false};
  }
  let objects;
  if(context.transport==="dag"){
    const graph=context.graph;
    if(!keys(graph,["schema","nodes","roots"])||graph.schema!=="gs-code/native-expression-dag-v1"||
      !Array.isArray(graph.nodes)||!Array.isArray(graph.roots)||!Array.isArray(context.rootHashes))fail("invalid expression DAG");
    const identities=[],heights=[];objects=new Map();
    for(const n of graph.nodes){
      if(!record(n)||Object.hasOwn(n,"kind")||Object.hasOwn(n,"children")||typeof n.op!=="string"||typeof n.type!=="string")
        fail("invalid DAG node");
      const {args,...fields}=n;
      if(args!==undefined&&(!Array.isArray(args)||!args.every(id=>natural(id)&&id<identities.length)))fail("invalid DAG edge");
      const value={kind:"expression",...fields,...(args===undefined?{}:{children:args.map(id=>identities[id])})},
        key=hashObject(value),height=args?.reduce((h,id)=>Math.max(h,heights[id]+1),0)??0;
      if(height>128)fail("expression nesting exceeds 128");
      if(objects.has(key))fail("duplicate DAG object");
      identities.push(key);heights.push(height);objects.set(key,value);
    }
    if(!graph.roots.every(id=>natural(id)&&id<identities.length)||
      graph.roots.length!==context.rootHashes.length||
      graph.roots.some((id,i)=>identities[id]!==context.rootHashes[i]))fail("DAG root fingerprint mismatch");
    if(context.rootHashes.length!==roots.size||new Set(context.rootHashes).size!==roots.size||
      context.rootHashes.some(key=>!roots.has(key)))fail("DAG roots do not match selected commitments");
  }else if(context.transport==="objects")objects=table(context.objects,"expression");
  else fail("unsupported transport");
  const supplied=new Set(objects.keys()),done=new Map(),active=new Set(),used=new Set();
  function visit(key,depth){
    if(depth>128)fail("expression nesting exceeds 128");
    if(done.has(key)){
      if(depth+done.get(key)>128)fail("expression nesting exceeds 128");
      return done.get(key);
    }
    if(active.has(key))fail("cyclic expression content");
    let value=objects.get(key);
    if(!value&&typeof loadKnownObject==="function"){
      value=own(loadKnownObject(key));
      if(!record(value)||value.kind!=="expression"||hashObject(value)!==key)fail("cached expression fingerprint mismatch");
      objects.set(key,value);
    }
    if(!value)fail("missing expression object "+key);
    if(Object.hasOwn(value,"args")||typeof value.op!=="string"||typeof value.type!=="string"||
      value.children!==undefined&&(!Array.isArray(value.children)||!value.children.every(hash)))fail("invalid expression object");
    active.add(key);used.add(key);
    let height=0;
    for(const child of value.children??[])height=Math.max(height,1+visit(child,depth+1));
    active.delete(key);done.set(key,height);return height;
  }
  for(const key of roots)visit(key,0);
  if([...supplied].some(key=>!used.has(key)))fail("unreferenced expression objects");
  return {status:"authenticated-objects",roots:[...roots],objects:[...used].map(key=>[key,objects.get(key)]),sourceVerified:false};
}

/** Authenticate selected descriptors and optional expression objects.
 * expectedRoot MUST be obtained from a trusted/pinned checkpoint, not copied
 * from input.root. requiredNames/requiredIndices detect omitted explicit
 * requests; substring search completeness and outgoing dependency completeness
 * are NOT attested. Revision numbers, active goals, annotations, source views,
 * costs and proofs of program behavior are deliberately absent from the result.
 * minimumMode sets the minimum content for explicitly required functions
 * (or all returned functions when no explicit selection was supplied).
 * loadKnownObject supplies actual cached canonical objects, not hash claims.
 */
export function verifyNativeContextMembership(input,{expectedRoot,requiredNames=[],requiredIndices=[],
  requireExpressions=false,minimumMode="signatures",loadKnownObject}={}){
  if(!hash(expectedRoot))fail("an independently pinned expectedRoot is required");
  if(!Array.isArray(requiredNames)||!requiredNames.every(n=>typeof n==="string"&&n)||
    !Array.isArray(requiredIndices)||!requiredIndices.every(natural)||typeof requireExpressions!=="boolean"||!modes.includes(minimumMode))fail("invalid expected selection");
  const context=own(input),proof=context?.membership,program=proof?.program;
  if(context?.schema!=="gs-code/native-context-v1"||context.root!==expectedRoot||
    !keys(proof,["schema","program","index"])||proof.schema!==nativeContextMembershipSchema||
    !record(program)||program.kind!=="program"||hashObject(program)!==expectedRoot)fail("program root mismatch or missing witness");
  const graph=program.schema===graphSchema;
  if(!graph&&program.schema!==legacySchema)fail("unsupported program schema");
  if(graph?(!keys(program,["kind","schema","functionCount","functionsRoot"])||context.semanticHash!==expectedRoot):
    (!keys(program,["kind","schema","functionCount","functionsRoot","functions","semanticHash"])||
      !hash(program.semanticHash)||context.semanticHash!==program.semanticHash))fail("invalid program identity");
  const count=program.functions===undefined?program.functionCount:program.functions?.length;
  if(!natural(count)||context.functionCount!==count||context.programSchema!==program.schema||
    (program.functions===undefined?!hash(program.functionsRoot):
      !Array.isArray(program.functions)||!program.functions.every(hash))||!Array.isArray(context.functions))fail("invalid program directory");
  const functions=context.functions.map(fn=>descriptor(fn,graph)),names=new Set(),ordinals=new Set();
  for(const fn of functions){
    if(names.has(fn.descriptor.name)||ordinals.has(fn.ordinal))fail("duplicate function selection");
    names.add(fn.descriptor.name);ordinals.add(fn.ordinal);
  }
  if(requiredNames.some(name=>!names.has(name))||requiredIndices.some(i=>!ordinals.has(i)))fail("required function missing");
  const explicit=requiredNames.length+requiredIndices.length>0;
  for(let i=0;i<functions.length;i++){
    const fn=functions[i];
    if((!explicit||requiredNames.includes(fn.descriptor.name)||requiredIndices.includes(fn.ordinal))&&
      modes.indexOf(context.functions[i].mode)<modes.indexOf(minimumMode))fail("required content mode was downgraded");
  }
  const index=verifyIndex(program,proof.index,functions,loadKnownObject),content=expressionContent(context,functions,loadKnownObject);
  if((requireExpressions||minimumMode!=="signatures")&&content.status!=="authenticated-objects")fail("source presentation is not authenticated expression content");
  return seal({schema:"gs-code/native-context-authentication-v1",status:"authenticated",root:expectedRoot,
    programSchema:program.schema,semanticHash:context.semanticHash,functionCount:count,functions,content,
    directoryObjects:index.directoryObjects,
    checked:{functionObjects:functions.length,indexObjects:index.indexObjects,expressionObjects:content.objects.length},
    scope:"membership and supplied canonical content only; not behavioral correctness, selection completeness, revision freshness or authority"});
}
