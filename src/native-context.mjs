import { createNativeObjectReader, createNativeFunctionDirectory, isNativeObjectHash } from './native-program-codec.mjs';
import { isNativeInvocation } from './native-values.mjs';
import { renderNativeDeclaration, NativeSourceProjectionOverflow } from './native-source.mjs';
import { projectNativeSourcePieces, nativeSourceViewProfile, nativeSourceViewNeedsTrace } from './native-source-view.mjs';
import { traceNativeContextDeclaration } from './native-language.mjs';
import { hashObject } from './snapshot.mjs';

// A context is an authenticated projection of a committed program, not a
// replacement program or a proof of its contracts. All selected functions
// are reached through the original ordered Merkle index. Expressions use
// the same content-addressed objects as the compiler and storage adapters.

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const text=s=>typeof s==="string"&&s.length>0;
const fail=s=>{throw new Error("Native context "+s);};
const modes=["signatures","contracts","implementation"];
const schema="gs-code/native-context-v1";
const sourceViewDefault=options=>options.sourceView===undefined?"dag":"source";

export function createNativeContextQuery({nameOf,activeGoals}={}){
  // Only one immutable root's ordered name directory is retained. Neither
  // expression bodies nor function descriptors are kept between queries.
  let catalog;
  function read(row,options={},loadObject){
    const {names,indices,query,offset=0,limit=32,mode=names||indices?"implementation":"signatures",
      dependencyDepth=0,dependencyMode="contracts",knownObjects=[],transport=knownObjects?.length?"objects":sourceViewDefault(options),includeActiveGoals=false,includeMembership=false,sourceView}=options;
    if(!natural(offset)||!natural(limit)||!natural(dependencyDepth)||!modes.includes(mode)||!modes.includes(dependencyMode)||
      typeof includeActiveGoals!=="boolean"||typeof includeMembership!=="boolean"||names!==undefined&&(!Array.isArray(names)||!names.every(text))||
      indices!==undefined&&(!Array.isArray(indices)||!indices.every(natural))||
      query!==undefined&&typeof query!=="string"||
      [names,indices,query].filter(x=>x!==undefined).length>1||
      !Array.isArray(knownObjects)||!knownObjects.every(isNativeObjectHash)||
      !["dag","objects","source"].includes(transport)||transport!=="objects"&&knownObjects.length||
      sourceView!==undefined&&transport!=="source")
      fail("invalid selection");
    const known=new Set(knownObjects),objects=new Map(),reader=createNativeObjectReader(loadObject);
    const get=(key,kind)=>reader.get(key,kind);
    const {root,count,range}=createNativeFunctionDirectory(row,reader);
    function directory(){
      if(catalog?.root===row.root)return catalog;
      const byName=new Map(),ordered=[];
      for(const [ordinal,key] of range(0,count)){
        const name=nameOf?.(key)??get(key,"function").name;
        if(!text(name)||byName.has(name))fail("invalid function name directory");
        const entry={ordinal,key,name};
        byName.set(name,entry);ordered.push(entry);
      }
      catalog={root:row.root,byName,ordered};return catalog;
    }
    function at(ordinal){
      if(ordinal>=count)fail("unknown function ordinal "+ordinal);
      const pair=range(ordinal,ordinal+1).next().value;
      if(!pair)fail("missing function ordinal");
      return {ordinal,key:pair[1]};
    }
    function byName(name){
      const entry=directory().byName.get(name);
      if(!entry)fail("unknown function "+name);
      return entry;
    }
    let selected,total;
    if(names!==undefined){
      const items=[...new Set(names)].map(byName).sort((a,b)=>a.ordinal-b.ordinal);
      total=items.length;selected=items.slice(offset,offset+limit);
    }else if(indices!==undefined){
      const items=[...new Set(indices)].sort((a,b)=>a-b);
      if(items.some(i=>i>=count))fail("unknown function ordinal");
      total=items.length;selected=items.slice(offset,offset+limit).map(at);
    }else if(query!==undefined){
      const needle=query.toLowerCase(),items=directory().ordered.filter(e=>e.name.toLowerCase().includes(needle));
      total=items.length;selected=items.slice(offset,offset+limit);
    }else{
      total=count;selected=[...range(Math.min(count,offset),Math.min(count,offset+limit))]
        .map(([ordinal,key])=>({ordinal,key}));
    }
    const queue=selected.map(e=>({...e,distance:0})),enqueued=new Set(queue.map(e=>e.key)),functions=[],deferred=new Set();
    let reusedObjects=0,expressionObjects=0,expressionVisits=0,reusedScans=0;
    const hidden=new Set(),emittedRoots=new Set(),facts=new Map(),pending=Symbol("pending");
    // Project each canonical expression into a shared invocation-only DAG.
    // Pure nodes disappear and single-child projections share their child.
    // Keep unions as references, not a copied transitive set at every node.
    function finish(key,node){
      const invocation=isNativeInvocation(node);
      if(invocation&&!text(node.callee))fail("invalid invocation");
      let fact=invocation?node.callee:null,parts;
      for(const child of node.children??[]){
        const next=facts.get(child);
        if(next===undefined||next===pending)fail("incomplete invocation projection");
        if(next===null||next===fact)continue;
        if(fact===null){fact=next;continue;}
        (parts??=[fact]).push(next);
      }
      facts.set(key,parts??fact);
    }
    function scan(roots,emit,calls){
      if(!roots.length)return;
      if(emit)for(const key of roots)emittedRoots.add(key);
      if(roots.every(key=>facts.has(key)&&(!emit||!hidden.has(key))))reusedScans++;
      // Validation and emission are independent: a signature-only traversal
      // may establish facts before another declaration requests its objects.
      // Emit in the original depth-first order, including known-object counts.
      const stack=roots.slice();
      while(stack.length){
        const item=stack.pop();
        if(typeof item!=="string"){finish(item.key,item.node);continue;}
        const key=item,prior=facts.get(key);
        if(prior===pending)fail("cyclic expression projection");
        if(prior!==undefined&&(!emit||!hidden.has(key)))continue;
        const node=get(key,"expression");
        expressionVisits++;
        if(prior===undefined){
          expressionObjects++;
          if(node.children?.length){facts.set(key,pending);stack.push({key,node});}
          else finish(key,node);
        }
        // Only nodes first visited without emission need extra state.
        if(emit){
          hidden.delete(key);
          if(transport==="objects"){
            if(known.has(key))reusedObjects++;
            else objects.set(key,node);
          }
        }else{
          hidden.add(key);
        }
        for(let n=(node.children?.length??0)-1;n>=0;n--)stack.push(node.children[n]);
      }
      // Only visit the invocation projection to enumerate per-declaration
      // dependencies. Its size is independent of intervening pure arithmetic.
      const seen=new Set();
      for(const key of roots)stack.push(facts.get(key));
      while(stack.length){
        const fact=stack.pop();
        if(fact===null)continue;
        if(typeof fact==="string"){calls.add(fact);continue;}
        if(seen.has(fact))continue;
        seen.add(fact);
        for(const next of fact)stack.push(next);
      }
    }
    for(let i=0;i<queue.length;i++){
      const {key,ordinal,distance,name:expectedName}=queue[i],fn=get(key,"function");
      if(!text(fn.name)||expectedName!==undefined&&fn.name!==expectedName||
        !Array.isArray(fn.parameters)||!Array.isArray(fn.requires)||!Array.isArray(fn.ensures)||
        ![fn.body,...fn.requires,...fn.ensures].every(isNativeObjectHash))fail("invalid function descriptor");
      const view=distance===0?mode:dependencyMode,contracts=[...fn.requires,...fn.ensures],contractCalls=new Set();
      const contractsScanned=view!=="signatures"||distance<dependencyDepth;
      if(contractsScanned)scan(contracts,view!=="signatures",contractCalls);
      const calls=new Set(contractCalls),bodyScanned=view==="implementation"||distance<dependencyDepth;
      if(bodyScanned)scan([fn.body],view==="implementation",calls);
      const {kind,semanticHash,...descriptor}=fn;
      functions.push({ordinal,functionHash:key,semanticHash:semanticHash??key,distance,mode:view,...descriptor,
        ...(contractsScanned?{contractDependencies:[...contractCalls].sort()}:{}),
        ...(bodyScanned?{dependencies:[...calls].sort()}: {})});
      for(const name of [...calls].sort()){
        if(distance<dependencyDepth){
          const next=byName(name);
          if(!enqueued.has(next.key)){enqueued.add(next.key);queue.push({...next,distance:distance+1});}
        }else deferred.add(name);
      }
    }
    const selectedNames=new Set(functions.map(f=>f.name)),rootHashes=[...emittedRoots];
    const graph=transport!=="objects"?reader.expressionGraph(rootHashes):undefined;
    let projection=graph?{graph,rootHashes}:{objects:[...objects]},actualTransport=transport,sourceCharacters,sourceWireBytes,sourceGraphBytes,sourceSignatureReads;
    if(transport==="source"){
      // The expression DAG is the lossless fallback. Bound rendering by
      // its wire size so highly shared graphs are never expanded just
      // to present a textual view to the model.
      const graphBytes=Buffer.byteLength(JSON.stringify(projection)),pieces=[];
      // Signature-only selections have no expression graph to pay for a
      // human-readable header. Account for the authenticated signatures
      // already present in the response when source localization is asked.
      // The bound applies to canonical rendering, before explicit aliases.
      const signatureBytes=sourceView===undefined?0:Buffer.byteLength(JSON.stringify(functions.map(({name,parameters,resultType})=>({name,parameters,resultType}))));
      const budget=graphBytes+signatureBytes;
      const typed=sourceView!==undefined&&nativeSourceViewNeedsTrace(sourceView),traces=[],resolved=new Map(functions.map(f=>[f.name,f]));
      let used=0,signatureReads=0;
      function resolveSignature(name){
        if(!resolved.has(name)){
          const entry=directory().byName.get(name);
          resolved.set(name,entry?get(entry.key,"function"):undefined);
          if(entry)signatureReads++;
        }
        return resolved.get(name);
      }
      try{
        for(const fn of functions){
          const f={name:fn.name,parameters:fn.parameters,resultType:fn.resultType,
            requires:fn.mode==="signatures"?[]:fn.requires.map(k=>reader.expression(k).value),
            ensures:fn.mode==="signatures"?[]:fn.ensures.map(k=>reader.expression(k).value),
            ...(fn.mode==="implementation"?{body:reader.expression(fn.body).value}:{})};
          const piece=renderNativeDeclaration(f,{mode:fn.mode,compact:true,maxCharacters:budget-used});
          used+=piece.length+(pieces.length?2:0);
          if(used>budget)throw new NativeSourceProjectionOverflow();
          pieces.push(piece);
          if(typed)traces.push(traceNativeContextDeclaration(piece,fn,resolveSignature));
        }
        const view=sourceView===undefined?undefined:projectNativeSourcePieces(pieces,{...sourceView,includeSpans:sourceView.includeSpans===true},{
          names:functions.map(f=>f.name),schema:root.schema,...(typed?{traces}:{})});
        const source=view?.source??pieces.join("\n\n");
        if(sourceView!==undefined||Buffer.byteLength(JSON.stringify({source}))<budget){
          projection={source,...(view?{sourceView:nativeSourceViewProfile(view),sourceViewScope:view.profileScope??"selection",
            ...(sourceView.includeSpans?{sourceSpans:view.spans}:{}),
            ...(view.bindingLabelsProjected!==undefined?{bindingLabelsProjected:view.bindingLabelsProjected}:{}),
            ...(view.modelLabelsProjected!==undefined?{modelLabelsProjected:view.modelLabelsProjected}:{})}:{})};
          sourceCharacters=source.length;sourceWireBytes=Buffer.byteLength(JSON.stringify(projection));sourceGraphBytes=graphBytes;
          if(typed)sourceSignatureReads=signatureReads;
        }else actualTransport="dag";
      }catch(error){
        if(!(error instanceof NativeSourceProjectionOverflow))throw error;
        actualTransport="dag";
      }
    }
    let membership;
    if(includeMembership){
      // Revisit only selected ordinal paths, not the name-directory scan.
      // Shared index objects occur once; canonical identities never change.
      const nodes=new Map(),directory=createNativeFunctionDirectory(row,{
        get(key,kind){const value=get(key,kind);if(kind==="function-index")nodes.set(key,value);return value;},
        prefetch:reader.prefetch
      });
      for(const fn of functions){
        const pair=directory.range(fn.ordinal,fn.ordinal+1).next().value;
        if(!pair||pair[1]!==fn.functionHash)fail("membership path mismatch");
      }
      membership=structuredClone({schema:nativeContextMembershipSchema,program:root,index:[...nodes].filter(([key])=>!known.has(key))});
    }
    return {schema,revision:row.revision,semanticHash:row.semanticHash,root:row.root,programSchema:root.schema,transport:actualTransport,
      ...(membership?{membership}:{}),
      functionCount:count,total,offset,remaining:Math.max(0,total-offset-selected.length),
      selected: selected.length,functions,...projection,
      unexpandedDependencies:[...deferred].filter(n=>!selectedNames.has(n)).sort(),
      ...(includeActiveGoals?{goalEvidence:activeGoals?.(selectedNames,row)??{status:"unavailable"}}:{}),
      selection:{expressionObjects,expressionVisits,reusedScans,reusedObjects,emittedObjects:actualTransport==="source"?0:graph?.nodes.length??objects.size,
        ...(sourceCharacters!==undefined?{sourceCharacters,sourceWireBytes,sourceGraphBytes}:{})},
      ...(sourceSignatureReads!==undefined?{sourceSignatureReads}:{})};
  }
  return Object.freeze({read,clear(){catalog=undefined;}});
}

// --- Merged from src/native-context.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// A portable consumer of the EXISTING canonical program and expression
// objects. No compiler, store, parser, solver, MCP or model is initialized.
// The expected root must arrive independently of the untrusted response.
// Membership authenticates content, NOT contracts, freshness or authority.

export const nativeContextMembershipSchema="gs-code/native-context-membership-v1";
const graphSchema="gs-code/native-v1",legacySchema="gs-code/native-v0";
const _r12g1_fail=message=>{throw new Error("Native context membership: "+message);};
const hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const _r12g1_natural=value=>Number.isSafeInteger(value)&&value>=0;
const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value)&&
  (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
const keys=(value,allowed)=>record(value)&&Object.keys(value).every(key=>allowed.includes(key));
const _r12g1_modes=["signatures","contracts","implementation"];
function own(value){
  // The synchronous checker only retains an owned snapshot, never caller
  // aliases. structuredClone also rejects proxies and functions.
  try{return structuredClone(value);}catch{_r12g1_fail("expected portable data");}
}
function seal(value,seen=new Set()){
  if(value&&typeof value==="object"&&!seen.has(value)){
    seen.add(value);for(const child of Object.values(value))seal(child,seen);Object.freeze(value);
  }
  return value;
}
function table(entries,kind){
  if(!Array.isArray(entries))_r12g1_fail("missing "+kind+" objects");
  const result=new Map();
  for(const pair of entries){
    if(!Array.isArray(pair)||pair.length!==2||!hash(pair[0])||result.has(pair[0])||
      !record(pair[1])||pair[1].kind!==kind||hashObject(pair[1])!==pair[0])_r12g1_fail("invalid "+kind+" fingerprint or duplicate");
    result.set(pair[0],pair[1]);
  }
  return result;
}
function descriptor(fn,graph){
  if(!record(fn)||!_r12g1_natural(fn.ordinal)||!hash(fn.functionHash)||!hash(fn.semanticHash)||
    !_r12g1_modes.includes(fn.mode))_r12g1_fail("invalid function selection");
  const {ordinal,functionHash,semanticHash,distance,mode,contractDependencies,dependencies,...fields}=fn;
  const value={kind:"function",...fields,...(graph?{}:{semanticHash})};
  if(graph&&semanticHash!==functionHash||hashObject(value)!==functionHash)_r12g1_fail("function fingerprint mismatch");
  if(typeof fields.name!=="string"||!fields.name||!Array.isArray(fields.parameters)||
    typeof fields.resultType!=="string"||!hash(fields.body)||
    !Array.isArray(fields.requires)||!fields.requires.every(hash)||
    !Array.isArray(fields.ensures)||!fields.ensures.every(hash))_r12g1_fail("invalid function descriptor");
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
      if(!record(n)||n.kind!=="function-index"||hashObject(n)!==key)_r12g1_fail("cached index fingerprint mismatch");
      nodes.set(key,n);
    }
    const stride=32**depth;
    if(!keys(n,["kind","level","children"])||n.level!==depth||!Array.isArray(n.children)||
      n.children.length!==Math.ceil(length/stride)||n.children.length>32||!n.children.every(hash))
      _r12g1_fail("missing or invalid index path");
    used.add(key);return n;
  }
  if(program.functions===undefined&&count===0)node(program.functionsRoot,0,0);
  for(const fn of functions){
    if(fn.ordinal>=count)_r12g1_fail("function ordinal outside root");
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
    if(key!==fn.functionHash)_r12g1_fail("function is not at claimed ordinal");
  }
  if([...supplied].some(key=>!used.has(key)))_r12g1_fail("unreferenced index objects");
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
    if(typeof context.source!=="string")_r12g1_fail("missing presentation source");
    // Translated/human-readable source is a presentation. Returning it as
    // verified content would require a separate typed source admission.
    return {status:"commitments-only",roots:[],objects:[],sourceVerified:false};
  }
  let objects;
  if(context.transport==="dag"){
    const graph=context.graph;
    if(!keys(graph,["schema","nodes","roots"])||graph.schema!=="gs-code/native-expression-dag-v1"||
      !Array.isArray(graph.nodes)||!Array.isArray(graph.roots)||!Array.isArray(context.rootHashes))_r12g1_fail("invalid expression DAG");
    const identities=[],heights=[];objects=new Map();
    for(const n of graph.nodes){
      if(!record(n)||Object.hasOwn(n,"kind")||Object.hasOwn(n,"children")||typeof n.op!=="string"||typeof n.type!=="string")
        _r12g1_fail("invalid DAG node");
      const {args,...fields}=n;
      if(args!==undefined&&(!Array.isArray(args)||!args.every(id=>_r12g1_natural(id)&&id<identities.length)))_r12g1_fail("invalid DAG edge");
      const value={kind:"expression",...fields,...(args===undefined?{}:{children:args.map(id=>identities[id])})},
        key=hashObject(value),height=args?.reduce((h,id)=>Math.max(h,heights[id]+1),0)??0;
      if(height>128)_r12g1_fail("expression nesting exceeds 128");
      if(objects.has(key))_r12g1_fail("duplicate DAG object");
      identities.push(key);heights.push(height);objects.set(key,value);
    }
    if(!graph.roots.every(id=>_r12g1_natural(id)&&id<identities.length)||
      graph.roots.length!==context.rootHashes.length||
      graph.roots.some((id,i)=>identities[id]!==context.rootHashes[i]))_r12g1_fail("DAG root fingerprint mismatch");
    if(context.rootHashes.length!==roots.size||new Set(context.rootHashes).size!==roots.size||
      context.rootHashes.some(key=>!roots.has(key)))_r12g1_fail("DAG roots do not match selected commitments");
  }else if(context.transport==="objects")objects=table(context.objects,"expression");
  else _r12g1_fail("unsupported transport");
  const supplied=new Set(objects.keys()),done=new Map(),active=new Set(),used=new Set();
  function visit(key,depth){
    if(depth>128)_r12g1_fail("expression nesting exceeds 128");
    if(done.has(key)){
      if(depth+done.get(key)>128)_r12g1_fail("expression nesting exceeds 128");
      return done.get(key);
    }
    if(active.has(key))_r12g1_fail("cyclic expression content");
    let value=objects.get(key);
    if(!value&&typeof loadKnownObject==="function"){
      value=own(loadKnownObject(key));
      if(!record(value)||value.kind!=="expression"||hashObject(value)!==key)_r12g1_fail("cached expression fingerprint mismatch");
      objects.set(key,value);
    }
    if(!value)_r12g1_fail("missing expression object "+key);
    if(Object.hasOwn(value,"args")||typeof value.op!=="string"||typeof value.type!=="string"||
      value.children!==undefined&&(!Array.isArray(value.children)||!value.children.every(hash)))_r12g1_fail("invalid expression object");
    active.add(key);used.add(key);
    let height=0;
    for(const child of value.children??[])height=Math.max(height,1+visit(child,depth+1));
    active.delete(key);done.set(key,height);return height;
  }
  for(const key of roots)visit(key,0);
  if([...supplied].some(key=>!used.has(key)))_r12g1_fail("unreferenced expression objects");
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
  if(!hash(expectedRoot))_r12g1_fail("an independently pinned expectedRoot is required");
  if(!Array.isArray(requiredNames)||!requiredNames.every(n=>typeof n==="string"&&n)||
    !Array.isArray(requiredIndices)||!requiredIndices.every(_r12g1_natural)||typeof requireExpressions!=="boolean"||!_r12g1_modes.includes(minimumMode))_r12g1_fail("invalid expected selection");
  const context=own(input),proof=context?.membership,program=proof?.program;
  if(context?.schema!=="gs-code/native-context-v1"||context.root!==expectedRoot||
    !keys(proof,["schema","program","index"])||proof.schema!==nativeContextMembershipSchema||
    !record(program)||program.kind!=="program"||hashObject(program)!==expectedRoot)_r12g1_fail("program root mismatch or missing witness");
  const graph=program.schema===graphSchema;
  if(!graph&&program.schema!==legacySchema)_r12g1_fail("unsupported program schema");
  if(graph?(!keys(program,["kind","schema","functionCount","functionsRoot"])||context.semanticHash!==expectedRoot):
    (!keys(program,["kind","schema","functionCount","functionsRoot","functions","semanticHash"])||
      !hash(program.semanticHash)||context.semanticHash!==program.semanticHash))_r12g1_fail("invalid program identity");
  const count=program.functions===undefined?program.functionCount:program.functions?.length;
  if(!_r12g1_natural(count)||context.functionCount!==count||context.programSchema!==program.schema||
    (program.functions===undefined?!hash(program.functionsRoot):
      !Array.isArray(program.functions)||!program.functions.every(hash))||!Array.isArray(context.functions))_r12g1_fail("invalid program directory");
  const functions=context.functions.map(fn=>descriptor(fn,graph)),names=new Set(),ordinals=new Set();
  for(const fn of functions){
    if(names.has(fn.descriptor.name)||ordinals.has(fn.ordinal))_r12g1_fail("duplicate function selection");
    names.add(fn.descriptor.name);ordinals.add(fn.ordinal);
  }
  if(requiredNames.some(name=>!names.has(name))||requiredIndices.some(i=>!ordinals.has(i)))_r12g1_fail("required function missing");
  const explicit=requiredNames.length+requiredIndices.length>0;
  for(let i=0;i<functions.length;i++){
    const fn=functions[i];
    if((!explicit||requiredNames.includes(fn.descriptor.name)||requiredIndices.includes(fn.ordinal))&&
      _r12g1_modes.indexOf(context.functions[i].mode)<_r12g1_modes.indexOf(minimumMode))_r12g1_fail("required content mode was downgraded");
  }
  const index=verifyIndex(program,proof.index,functions,loadKnownObject),content=expressionContent(context,functions,loadKnownObject);
  if((requireExpressions||minimumMode!=="signatures")&&content.status!=="authenticated-objects")_r12g1_fail("source presentation is not authenticated expression content");
  return seal({schema:"gs-code/native-context-authentication-v1",status:"authenticated",root:expectedRoot,
    programSchema:program.schema,semanticHash:context.semanticHash,functionCount:count,functions,content,
    directoryObjects:index.directoryObjects,
    checked:{functionObjects:functions.length,indexObjects:index.indexObjects,expressionObjects:content.objects.length},
    scope:"membership and supplied canonical content only; not behavioral correctness, selection completeness, revision freshness or authority"});
}
