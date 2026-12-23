// A context is an authenticated projection of a committed program, not a
// replacement program or a proof of its contracts. All selected functions
// are reached through the original ordered Merkle index. Expressions use
// the same content-addressed objects as the compiler and storage adapters.
import {createNativeObjectReader,createNativeFunctionDirectory,isNativeObjectHash} from "./native-program-codec.mjs";
import {isNativeInvocation} from "./native-values.mjs";
import {renderNativeDeclaration,NativeSourceProjectionOverflow} from "./native-source.mjs";
import {projectNativeSourcePieces,nativeSourceViewProfile,nativeSourceViewNeedsTrace} from "./native-source-view.mjs";
import {traceNativeContextDeclaration} from "./native-language.mjs";
import {nativeContextMembershipSchema} from "./native-context-membership.mjs";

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
