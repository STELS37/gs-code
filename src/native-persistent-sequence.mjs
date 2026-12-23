// Immutable sequence storage. A leaf owns at most BLOCK primitive values;
// an internal AVL node owns only lengths, height and two child references.
// Roots are private capabilities. Existing GS integer-sequence semantics
// and the flat external ABI do not depend on a particular tree shape.
const BLOCK=128,THRESHOLD=1024,roots=new WeakMap(),typedStorage=new WeakSet(),encoded=new WeakMap(),decoded=new WeakMap(),encodedLeaves=new WeakMap();
const PACKED_THRESHOLD=32,SAFE=9007199254740991n,S32_MIN=-2147483648n,S32_MAX=2147483647n;
const packedLeaves=new WeakMap(),lazyWordSources=new WeakMap();
const wideBytes=v=>24+Math.ceil((v<0n?-v:v).toString(2).length/8);
const packedInfo=(values,bytes,wide=0)=>({packedBytes:wide?0:bytes,wideCells:wide,packedCells:values.length-wide,
  estimatedBytes:96+bytes,leaves:1,nodes:1});
function leafAt(node,index){
  const source=lazyWordSources.get(node);
  if(source?.at){
    const value=source.at(index);
    if(typeof value!=="bigint")fail("invalid lazy integer");
    return value;
  }
  const packed=node.packed&&packedLeaves.get(node);
  return packed?typeof packed[index]==="number"?BigInt(packed[index]):packed[index]:node.values[index];
}
function leafArray(node){
  const packed=packedLeaves.get(node);
  return packed?Array.from(packed,BigInt):node.values;
}
const fail=m=>{throw new Error("GS persistent sequence: "+m);};
const length=n=>n?.length??0,height=n=>n?.height??0;
// Only private word buffers enter a packed leaf. Its public values
// getter is a mathematical compatibility view, never its backing bytes.
function wordLeaf(data){
  const node={length:data.length,height:1,packed:true,last:BigInt(data[data.length-1]),
    previous:data.length>1?BigInt(data[data.length-2]):undefined,
    info:Object.freeze(packedInfo(data,data.byteLength))};
  packedLeaves.set(node,data);
  Object.defineProperty(node,"values",{get:()=>Object.freeze(Array.from(data,BigInt))});
  return Object.freeze(node);
}
function leaf(values,metrics,packed=false){
  if(!values.length)return null;
  if(metrics)metrics.allocatedLeafCells=(metrics.allocatedLeafCells??0)+values.length;
  if(!packed)return Object.freeze({values:Object.freeze(values),length:values.length,height:1});
  let data;
  if(values.every(v=>v>=S32_MIN&&v<=S32_MAX))data=Int32Array.from(values,Number);
  else if(values.every(v=>v>=-SAFE&&v<=SAFE))data=BigInt64Array.from(values);
  if(data)return wordLeaf(data);
  return Object.freeze({length:values.length,height:1,packed:true,last:values.at(-1),previous:values.at(-2),
    info:Object.freeze(packedInfo(values,values.reduce((n,v)=>n+wideBytes(v),0),values.length)),values:Object.freeze(values)});
}
function branch(left,right){
  if(!left||!right)return left??right;
  const n=left.length+right.length;
  if(!Number.isSafeInteger(n)||n>4294967295)fail("unrepresentable sequence length");
  const packed=left.packed&&right.packed;
  return Object.freeze({left,right,length:n,height:1+Math.max(left.height,right.height),...(packed?{
    packed:true,last:right.last,previous:right.length>1?right.previous:left.last,
    info:Object.freeze({packedBytes:left.info.packedBytes+right.info.packedBytes,
      wideCells:left.info.wideCells+right.info.wideCells,packedCells:left.info.packedCells+right.info.packedCells,
      estimatedBytes:96+left.info.estimatedBytes+right.info.estimatedBytes,
      leaves:left.info.leaves+right.info.leaves,nodes:1+left.info.nodes+right.info.nodes})
  }:{})});
}
function balance(left,right){
  if(!left||!right)return left??right;
  if(height(left)>height(right)+1){
    if(height(left.left)<height(left.right)){
      const m=left.right;
      return branch(branch(left.left,m.left),branch(m.right,right));
    }
    return branch(left.left,branch(left.right,right));
  }
  if(height(right)>height(left)+1){
    if(height(right.right)<height(right.left)){
      const m=right.left;
      return branch(branch(left,m.left),branch(m.right,right.right));
    }
    return branch(branch(left,right.left),right.right);
  }
  return branch(left,right);
}
function join(a,b,metrics){
  if(!a||!b)return a??b;
  if(a.height===1&&b.height===1&&a.length+b.length<=BLOCK)return leaf(leafArray(a).concat(leafArray(b)),metrics,a.packed&&b.packed);
  if(height(a)>height(b)+1)return balance(a.left,join(a.right,b,metrics));
  if(height(b)>height(a)+1)return balance(join(a,b.left,metrics),b.right);
  return branch(a,b);
}
function build(values,metrics,typed=false,packed=false){
  if(!typed)for(const value of values)if(typeof value!=="bigint")fail("invalid native integer");
  function range(start,end){
    if(start===end)return null;
    if(end-start<=BLOCK)return leaf(values.slice(start,end),metrics,packed);
    const mid=start+Math.floor((end-start)/2);
    return branch(range(start,mid),range(mid,end));
  }
  return range(0,values.length);
}
function at(node,index){
  while(node.height!==1){
    if(index<node.left.length)node=node.left;
    else{index-=node.left.length;node=node.right;}
  }
  return leafAt(node,index);
}
function update(node,index,value,metrics){
  if(node.height===1){
    if(leafAt(node,index)===value)return node;
    const values=leafArray(node).slice();values[index]=value;return leaf(values,metrics,node.packed);
  }
  if(index<node.left.length){
    const next=update(node.left,index,value,metrics);
    return next===node.left?node:branch(next,node.right);
  }
  const next=update(node.right,index-node.left.length,value,metrics);
  return next===node.right?node:branch(node.left,next);
}
// Split only the boundary path; whole surviving subtrees keep their exact
// immutable identity. Joining uses the existing AVL geometry.
function split(node,index,metrics){
  if(!index)return [null,node];
  if(index===node.length)return [node,null];
  if(node.height===1){const values=leafArray(node);return [leaf(values.slice(0,index),metrics,node.packed),leaf(values.slice(index),metrics,node.packed)];}
  if(index<node.left.length){
    const [a,b]=split(node.left,index,metrics);
    return [a,join(b,node.right,metrics)];
  }
  const [a,b]=split(node.right,index-node.left.length,metrics);
  return [join(node.left,a,metrics),b];
}
function* visit(node,start,end){
  if(!node||start>=end)return;
  if(node.height===1){const values=node.packed&&packedLeaves.get(node)||node.values;
    if(values instanceof Int32Array||values instanceof Uint32Array)for(let i=start;i<end;i++)yield BigInt(values[i]);
    else for(let i=start;i<end;i++)yield values[i];return;}
  const split=node.left.length;
  if(start<split)yield* visit(node.left,start,Math.min(split,end));
  if(end>split)yield* visit(node.right,Math.max(0,start-split),end-split);
}
function wrap(root,typed=false){
  const value=Object.freeze({length:length(root),[Symbol.iterator](){return visit(root,0,length(root));}});
  roots.set(value,root);if(typed)typedStorage.add(value);return value;
}
// A verified immutable source can supply leaf values on demand. Geometry
// is expanded along traversed paths, not preallocated for every element.
// The owner of the source controls page caching and lifetime.
// A durable source may supply exact scalar and bulk word reads on the
// same verified immutable range. The capability is private to the
// physical node; no writable backing buffer escapes to consumers.
export function lazyNativeSequence(size,load,words){return lazyStorage(size,load,false,words);}
export function lazyNativeTypedStorage(size,load){return lazyStorage(size,load,true);}
function lazyStorage(size,load,typed,words){
  if(!Number.isSafeInteger(size)||size<0||size>4294967295||typeof load!=="function")fail("invalid lazy sequence");
  function range(start,n){
    if(!n)return null;
    let node;
    if(n<=BLOCK)node=Object.freeze({length:n,height:1,get values(){
      const values=load(start,n);
      if(!Array.isArray(values)||values.length!==n||!typed&&values.some(v=>typeof v!=="bigint"))fail("invalid lazy leaf");
      return Object.isFrozen(values)?values:Object.freeze(values.slice());
    }});
    else{
      const leftSize=Math.floor(n/2),rightSize=n-leftSize;
      let left,right;
      node=Object.freeze({length:n,height:1+Math.ceil(Math.log2(n/BLOCK)),
        get left(){return left??=range(start,leftSize);},get right(){return right??=range(start+leftSize,rightSize);}});
    }
    if(words)lazyWordSources.set(node,{
      at:i=>words.at(start+i),copy:(target,offset)=>words.copy(start,n,target,offset)
    });
    return node;
  }
  return wrap(range(0,size),typed);
}
// Typed storage handles are private payloads of a branded GS collection.
// They share the AVL nodes, but never masquerade as an integer value.
export const isNativePersistentStorage=v=>v!==null&&typeof v==="object"&&roots.has(v);
export const isNativePersistentSequence=v=>isNativePersistentStorage(v)&&!typedStorage.has(v);
export const isNativeSequence=v=>Array.isArray(v)||isNativePersistentSequence(v);
// A weak witness names the immutable physical root, not a transient
// language-value wrapper. Rebuilding the wrapper cannot change its value.
export function nativeSequenceWeakWitness(value){
  if(!isNativePersistentStorage(value))fail("expected persistent sequence storage");
  const root=roots.get(value);return root?new WeakRef(root):null;
}
export function restoreNativeSequenceWeakWitness(witness,typed=false){
  if(witness===null)return wrap(null,typed);
  const root=witness?.deref();return root?wrap(root,typed):undefined;
}
export function nativeSequenceSameRoot(a,b){
  return isNativePersistentStorage(a)&&isNativePersistentStorage(b)&&
    typedStorage.has(a)===typedStorage.has(b)&&roots.get(a)===roots.get(b);
}
const isStorage=v=>Array.isArray(v)||isNativePersistentStorage(v);
export function persistentNativeTypedStorage(values){
  if(typedStorage.has(values))return values;
  if(!Array.isArray(values))fail("expected admitted typed array");
  if(values.length<THRESHOLD)return Object.freeze(values);
  return wrap(build(values,undefined,true),true);
}
export const knownNativeSequence=v=>decoded.get(v);
export function persistentNativeSequence(values){
  if(isNativePersistentSequence(values))return values;
  if(!Array.isArray(values))fail("expected integer array");
  if(values.length<THRESHOLD)return Object.freeze(values);
  return wrap(build(values));
}
// Distinct argument capabilities can share the same immutable storage
// geometry. A source ID must never become an alias for another source
// just because the caller reused the same encoded input object.
export function aliasNativeSequence(values){
  if(!isNativeSequence(values))fail("expected integer sequence");
  return aliasNativeStorage(values);
}
export function aliasNativeStorage(values){
  if(!isStorage(values))fail("expected sequence storage");
  return isNativePersistentStorage(values)?wrap(roots.get(values),typedStorage.has(values)):Object.freeze(values.slice());
}
export function nativeSequenceAt(values,index){
  if(!Number.isSafeInteger(index)||index<0||index>=values.length)return undefined;
  return isNativePersistentStorage(values)?at(roots.get(values),index):values[index];
}
// A request-local physical cursor retains only an already owned leaf
// reference and its ordinal interval. Lazy leaf values remain under
// their original owner's cache; no cell buffer is duplicated or pinned.
export function createNativeSequenceReader(values){
  if(!isNativePersistentStorage(values))return index=>nativeSequenceAt(values,index);
  const root=roots.get(values),size=values.length;
  let leaf=null,start=0,end=0;
  return index=>{
    if(!Number.isSafeInteger(index)||index<0||index>=size)return undefined;
    if(leaf&&index>=start&&index<end)return at(leaf,index-start);
    let node=root,offset=index;
    while(node.height!==1){
      const left=node.left,n=left.length;
      if(offset<n)node=left;
      else{offset-=n;node=node.right;}
    }
    leaf=node;start=index-offset;end=start+node.length;
    return at(node,offset);
  };
}
export function nativeSequenceSet(values,index,value){
  return setStorage(values,index,value,false);
}
export function nativeTypedStorageSet(values,index,value){
  return setStorage(values,index,value,true);
}
function setStorage(values,index,value,typed){
  if(index<0n||index>=BigInt(values.length))return values;
  const i=Number(index);
  if(!isNativePersistentStorage(values)){
    if(values[i]===value)return values;
    const result=values.slice();result[i]=value;return Object.freeze(result);
  }
  if(!typed&&typeof value!=="bigint")fail("invalid native integer");
  const root=roots.get(values),next=update(root,i,value);
  return next===root?values:wrap(next,typed);
}
export function nativeSequenceConcat(a,b){return concatStorage(a,b,false);}
export function nativeTypedStorageConcat(a,b){return concatStorage(a,b,true);}
function concatStorage(a,b,typed){
  if(!isNativePersistentStorage(a)&&!isNativePersistentStorage(b)){
    const values=a.concat(b);
    return typed?persistentNativeTypedStorage(values):Object.freeze(values);
  }
  if(!a.length)return b;
  if(!b.length)return a;
  const packed=!typed&&((isNativePersistentStorage(a)&&roots.get(a)?.packed)||(isNativePersistentStorage(b)&&roots.get(b)?.packed));
  const root=v=>isNativePersistentStorage(v)?roots.get(v):build(v,undefined,typed,packed);
  return wrap(join(root(a),root(b)),typed);
}
// Exact typed edits refer to one original immutable root. Assemble
// the final sequence in source order, rather than constructing a chain
// of intermediate arrays whose lengths may exceed the final value.
export function nativeSequenceSplice(values,at,remove,insert,metrics){
  return nativeSequenceSplices(values,[{at,remove,insert}],metrics);
}
export function nativeSequenceSplices(values,edits,metrics){return spliceStorage(values,edits,metrics,false);}
export function nativeTypedStorageSplices(values,edits,metrics){return spliceStorage(values,edits,metrics,true);}
function spliceStorage(values,edits,metrics,typed,forcePacked=false){
  if(!isStorage(values)||!Array.isArray(edits))fail("invalid typed splice");
  let read=0,produced=0;
  const active=[];
  for(const edit of edits){
    const {at,remove,insert}=edit??{};
    if(!Number.isSafeInteger(at)||at<read||at>values.length||
      !Number.isSafeInteger(remove)||remove<0||remove>values.length-at||
      !Array.isArray(insert)||!typed&&insert.some(v=>typeof v!=="bigint"))fail("invalid typed splice");
    produced+=at-read+insert.length;read=at+remove;
    if(produced>4294967295)fail("invalid typed splice");
    if(remove||insert.length)active.push(edit);
  }
  const size=produced+values.length-read;
  if(size>4294967295)fail("invalid typed splice");
  if(!active.length)return values;
  const persistent=isNativePersistentStorage(values);
  if(!persistent&&size<(forcePacked?PACKED_THRESHOLD:THRESHOLD)){
    const next=new Array(size);let write=0;read=0;
    const copy=end=>{for(;read<end;read++)next[write++]=values[read];};
    let unchanged=0;
    for(const {at,remove,insert} of active){
      unchanged+=at-read;copy(at);
      for(const value of insert)next[write++]=value;
      read=at+remove;
    }
    unchanged+=values.length-read;copy(values.length);
    if(metrics)metrics.flatCopiedCells=(metrics.flatCopiedCells??0)+unchanged;
    return Object.freeze(next);
  }
  const root=persistent?roots.get(values):build(values,metrics,typed,forcePacked),packed=!typed&&(forcePacked||root?.packed);
  if(active.every(({remove,insert})=>remove===1&&insert.length===1)){
    let next=root;
    for(const {at,insert} of active)next=update(next,at,insert[0],metrics);
    return persistent&&next===root?values:wrap(next,typed);
  }
  let tail=root,result=null;read=0;
  for(const {at,remove,insert} of active){
    const [unchanged,rest]=split(tail,at-read,metrics);
    const [,remaining]=split(rest,remove,metrics);
    result=join(join(result,unchanged,metrics),build(insert,metrics,typed,packed),metrics);
    tail=remaining;read=at+remove;
  }
  return wrap(join(result,tail,metrics),typed);
}
// Evaluate a caller's exact ordered algebra on the existing storage
// topology. The immutable node itself is an identity capability, not a
// digest or a second tree. Callers own memoization and its resource cost.
export function reduceNativeSequenceBlocks(values,algebra,metrics){
  return traverseNativeSequenceBlocks(values,undefined,algebra,metrics);
}
// Projection results use these immutable physical ownership edges in the
// shared demand resource table. A retained parent owns child references;
// each live node contributes its own estimated bytes only once.
export function nativeProjectionNodeOwnership(node,measure){
  return node.height===1?{bytes:96+measure(node.values),children:[]}:
    {bytes:96,children:[node.left,node.right]};
}
// A retained projection already owns its exact output. Row repair
// reads that block rather than keeping a second copy of its values.
export function nativeProjectionNodeValues(node){
  return node?Array.from(visit(node,0,node.length)):[];
}
// A total element projection owns output blocks in the existing immutable
// storage algebra. The caller retains only completed projections using
// its existing resource table. Branches join output roots, never flatten
// their elements; an unchanged admitted input block can therefore retain
// its output identity through arbitrarily many downstream demands.
export function projectNativeSequenceBlocks(values,{typed=false,project,measure,read,write,projectRecord,combineRecord,previous},metrics){
  const empty=()=>({root:null,bytes:64});
  const result=reduceNativeSequenceBlocks(values,{
    empty,
    block(items,index,_state,node){
      const {items:output,reuseRoot,reuseBytes,...evidence}=projectRecord?projectRecord(items,index,node):{items:project(items,index)};
      const geometry=reuseBytes!==undefined?{root:reuseRoot,bytes:reuseBytes}:
        output.length?{root:reuseRoot??build(output,undefined,typed),bytes:96+measure(output)}:empty();
      return {...geometry,...evidence};
    },
    combine(left,right,node,index){
      // Joining can rebalance or compact small output leaves. If both
      // exact child outputs survived dependency repair, preserve the
      // already joined parent instead of rebuilding that geometry.
      // Weak child witnesses do not own additional storage.
      const prior=previous?.(node,index),same=(w,r)=>r===null?w===null:w?.deref()===r;
      const retained=prior?.children&&same(prior.children[0],left.root)&&same(prior.children[1],right.root);
      const geometry=retained?prior:!left.root?right:!right.root?left:
        {root:join(left.root,right.root),bytes:96+left.bytes+right.bytes};
      const result=combineRecord?{root:geometry.root,bytes:geometry.bytes,...combineRecord(left,right,node,index,prior)}:geometry;
      return previous?{...result,children:[left.root?new WeakRef(left.root):null,right.root?new WeakRef(right.root):null]}:result;
    },
    read,write
  },metrics);
  return wrap(result.root,typed);
}
// Reduce aligned intervals of independently shaped immutable roots.
// Views are private identity witnesses (node, local offset, length).
// The caller supplies an algebra and can retain results for any subset
// of columns. A changed column never invalidates unrelated demands.
export function reduceNativeAlignedSequenceBlocks(sources,start,end,demands,algebra,metrics={},
  origins=sources.map(()=>start),strides=sources.map(()=>1)){
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||
    origins.length!==sources.length||strides.length!==sources.length||
    sources.some((v,i)=>!isStorage(v)||!Object.isFrozen(v)||!Number.isSafeInteger(origins[i])||
      !Number.isSafeInteger(strides[i])))fail("invalid aligned reduction range");
  if(start===end)return new Map(demands.map(d=>[d,algebra.empty(d)]));
  const count=end-start;
  const views=sources.map((v,i)=>{
    const offset=origins[i],stride=count===1?0:strides[i],
      last=BigInt(offset)+BigInt(stride)*BigInt(count-1);
    if(offset<0||offset>=v.length||last<0n||last>=BigInt(v.length))fail("invalid aligned reduction range");
    return {node:isNativePersistentStorage(v)?roots.get(v):v,flat:!isNativePersistentStorage(v),offset,stride};
  });
  function normalize(view,count){
    let {node,flat,offset,stride}=view;
    if(count===1)stride=0;
    while(!flat&&node.height!==1){
      const boundary=node.left.length,last=offset+stride*(count-1);
      if(Math.max(offset,last)<boundary)node=node.left;
      else if(Math.min(offset,last)>=boundary){offset-=boundary;node=node.right;}
      else break;
    }
    return {node,flat,offset,stride};
  }
  function visit(input,count,requested,origin){
    const normalized=input.map(v=>normalize(v,count)),values=new Map(),missing=[];
    for(const d of requested){
      const view=d.columns.map(c=>normalized[c]),prior=algebra.read(d,view,count,origin);
      if(prior!==undefined){
        values.set(d,prior);
        metrics.reusedBlocks=(metrics.reusedBlocks??0)+1;
        metrics.reusedElements=(metrics.reusedElements??0)+count;
      }else{
        // A structural transfer may establish a complete interval from
        // coordinates alone. It is a new proof, not a retained hit.
        const derived=algebra.derive?.(d,count,origin);
        if(derived===undefined)missing.push(d);
        else{
          algebra.write(d,view,count,derived,origin);
          values.set(d,derived);
          metrics.derivedBlocks=(metrics.derivedBlocks??0)+1;
          metrics.derivedElements=(metrics.derivedElements??0)+count;
        }
      }
    }
    if(!missing.length)return values;
    const needed=new Set(missing.flatMap(d=>d.columns));
    let cut,score=Infinity;
    for(const c of needed){
      const v=normalized[c];
      if(v.flat||v.node.height===1)continue;
      const boundary=v.node.left.length,
        at=v.stride>0?Math.ceil((boundary-v.offset)/v.stride):Math.floor((v.offset-boundary)/-v.stride)+1,
        distance=Math.abs(count-2*at);
      if(at<=0||at>=count)fail("invalid aligned view split");
      if(distance<score){cut=at;score=distance;}
    }
    let computed;
    if(cut===undefined){
      const columns=new Map([...needed].map(c=>{
        const v=normalized[c];
        return [c,{node:v.node,values:v.flat?v.node:v.node.values,offset:v.offset,stride:v.stride}];
      }));
      computed=algebra.block(missing,columns,count,origin);
      metrics.evaluatedBlocks=(metrics.evaluatedBlocks??0)+1;
      metrics.evaluatedElements=(metrics.evaluatedElements??0)+count;
      metrics.sourceReads=(metrics.sourceReads??0)+count*needed.size;
    }else{
      const left=visit(normalized,cut,missing,origin),remaining=[];
      computed=new Map();
      for(const d of missing){
        const done=algebra.shortCircuit?.(d,left.get(d),count,cut);
        if(done===undefined)remaining.push(d);
        else{
          computed.set(d,done);
          metrics.skippedElements=(metrics.skippedElements??0)+count-cut;
        }
      }
      if(remaining.length){
        const right=visit(normalized.map(v=>({...v,offset:v.offset+v.stride*cut})),count-cut,remaining,origin+cut);
        for(const d of remaining)computed.set(d,algebra.combine(d,left.get(d),right.get(d),cut,
          d.columns.map(c=>normalized[c]),origin,count));
        metrics.compositions=(metrics.compositions??0)+remaining.length;
      }
    }
    for(const d of missing){
      const result=computed.get(d);
      algebra.write(d,d.columns.map(c=>normalized[c]),count,result,origin);
      values.set(d,result);
    }
    return values;
  }
  return visit(views,end-start,demands,start);
}

// The same immutable storage geometry also supports dependent, ordered
// transitions. The right child's input is the actual result of the
// left child. A read hit certifies an exact (block, incoming state)
// transition, not an associative law or a prediction of convergence.
export function scanNativeSequenceBlocks(values,seed,{block,read,write,
  rightInput=(_state,left)=>left,combine=(_left,right)=>right},metrics){
  return traverseNativeSequenceBlocks(values,seed,{empty:state=>state,block,read,write,
    rightInput,combine},metrics);
}
function traverseNativeSequenceBlocks(values,seed,{empty,block,combine,read,write,rightInput,shortCircuit},metrics){
  if(!isStorage(values)||!Object.isFrozen(values))fail("expected immutable sequence reduction");
  if(!values.length)return empty(seed);
  function visit(node,index,state,flat=false){
    const prior=read?.(node,index,state);
    if(prior!==undefined){
      if(metrics){metrics.reusedBlocks=(metrics.reusedBlocks??0)+1;metrics.reusedElements=(metrics.reusedElements??0)+node.length;}
      return prior;
    }
    let result;
    if(flat||node.height===1){
      if(metrics){metrics.evaluatedBlocks=(metrics.evaluatedBlocks??0)+1;metrics.evaluatedElements=(metrics.evaluatedElements??0)+node.length;}
      result=block(flat?node:node.values,index,state,node);
    }else{
      const left=visit(node.left,index,state),done=shortCircuit?.(left,node.length);
      if(done!==undefined){
        result=done;
        if(metrics)metrics.skippedElements=(metrics.skippedElements??0)+node.right.length;
      }else{
        const right=visit(node.right,index+node.left.length,rightInput?rightInput(state,left):state);
        if(metrics)metrics.compositions=(metrics.compositions??0)+1;
        result=combine(left,right,node,index,state);
      }
    }
    write?.(node,index,result,state);
    return result;
  }
  // Flat immutable arrays are a single leaf with their own identity.
  return isNativePersistentStorage(values)?visit(roots.get(values),0,seed):visit(values,0,seed,true);
}
function* visitReverse(node,start,end){
  if(!node||start>=end)return;
  if(node.height===1){const values=node.packed&&packedLeaves.get(node)||node.values;
    if(values instanceof Int32Array||values instanceof Uint32Array)for(let i=end-1;i>=start;i--)yield BigInt(values[i]);
    else for(let i=end-1;i>=start;i--)yield values[i];return;}
  const split=node.left.length;
  if(end>split)yield* visitReverse(node.right,Math.max(0,start-split),end-split);
  if(start<split)yield* visitReverse(node.left,start,Math.min(split,end));
}
export function* nativeSequenceValues(values,start=0,end=values.length,reverse=false){
  if(isNativePersistentStorage(values))yield* (reverse?visitReverse:visit)(roots.get(values),start,end);
  else if(reverse)for(let i=end-1;i>=start;i--)yield values[i];
  else for(let i=start;i<end;i++)yield values[i];
}
// All packed and durable sources use the same exact machine word
// admission. A rejected narrowing may have touched only the caller's
// private destination; no result can escape before success.
function machineWordBounds(target){
  if(target instanceof Int32Array)return [S32_MIN,S32_MAX];
  if(target instanceof Uint32Array)return [0n,4294967295n];
  if(target instanceof BigInt64Array)return [-SAFE,SAFE];
  fail("invalid machine word destination");
}
function wordSpan(source,target,start,count,offset,proved=false){
  const [lo,hi]=machineWordBounds(target);
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(count)||!Number.isSafeInteger(offset)||
    start<0||count<0||offset<0||start>source.length-count||offset>target.length-count)fail("invalid machine word range");
  // The only internal BigInt64Array sources are admitted exact safe
  // words. Same-representation copies need no scalar materialization.
  if(source.constructor===target.constructor&&
    (source instanceof Int32Array||source instanceof Uint32Array||proved&&source instanceof BigInt64Array)){
    target.set(source.subarray(start,start+count),offset);return true;
  }
  const wide=target instanceof BigInt64Array;
  for(let i=0;i<count;i++){
    const raw=source[start+i],v=typeof raw==="bigint"?raw:typeof raw==="number"&&Number.isSafeInteger(raw)?BigInt(raw):undefined;
    if(v===undefined||v<lo||v>hi)return false;
    target[offset+i]=wide?v:Number(v);
  }
  return true;
}
// A bounded verified integer page. Canonical decimal cells are decoded
// once; safe words are packed in the same representations as resident
// leaves. Arbitrarily wide GS integers retain their exact values.
export function createNativeIntegerPage(values){
  let lo=0n,hi=0n;
  const cells=Array.from(values,v=>{
    if(typeof v!=="bigint"&&typeof v!=="string")fail("invalid integer page cell");
    const n=typeof v==="bigint"?v:BigInt(v);
    if(n<lo)lo=n;if(n>hi)hi=n;return n;
  });
  const data=lo>=S32_MIN&&hi<=S32_MAX?Int32Array.from(cells,Number):
    lo>=0n&&hi<=4294967295n?Uint32Array.from(cells,Number):
    lo>=-SAFE&&hi<=SAFE?BigInt64Array.from(cells):Object.freeze(cells);
  const bytes=Array.isArray(data)?96+data.reduce((n,v)=>n+8+wideBytes(v),0):96+data.byteLength;
  const at=i=>typeof data[i]==="number"?BigInt(data[i]):data[i];
  return Object.freeze({length:data.length,bytes,at,
    copy(target,start,count,offset){return wordSpan(data,target,start,count,offset,true);}});
}
export function copyNativeSequenceWords(values,target){
  machineWordBounds(target);
  if(!isNativeSequence(values)||values.length!==target.length)fail("invalid machine sequence geometry");
  function copy(node,offset){
    if(!node)return true;
    const source=lazyWordSources.get(node);
    if(source)return source.copy(target,offset);
    if(node.height===1){
      const data=packedLeaves.get(node);
      return wordSpan(data??node.values,target,0,node.length,offset,!!data);
    }
    return copy(node.left,offset)&&copy(node.right,offset+node.left.length);
  }
  return isNativePersistentSequence(values)?copy(roots.get(values),0):
    wordSpan(values,target,0,values.length,0);
}
// Seal the result of a private machine region into the same persistent
// storage tree used by ordinary GS values. The source may be reused by
// the workspace immediately afterwards. Compare bounded leaves against
// the exact prior version and copy only those whose contents changed.
export function persistNativeSequenceWords(words,prior){
  machineWordBounds(words);
  const Type=words instanceof Int32Array?Int32Array:words instanceof Uint32Array?Uint32Array:BigInt64Array;
  const scratch=new Type(BLOCK);
  let copiedCells=0,copiedBytes=0,reusedCells=0;
  function seal(node,start,n){
    if(!n)return null;
    if(n<=BLOCK&&(!node||node.height===1)){
      let same=false;
      if(node){
        const source=lazyWordSources.get(node),data=packedLeaves.get(node);
        const old=scratch.subarray(0,n);
        if(source?source.copy(old,0):wordSpan(data??node.values,old,0,n,0,!!data)){
          same=true;
          for(let i=0;i<n;i++)if(old[i]!==words[start+i]){same=false;break;}
        }
      }
      if(same){reusedCells+=n;return node;}
      const next=new Type(words.subarray(start,start+n));
      if(Type===BigInt64Array&&next.some(v=>v< -SAFE||v>SAFE))fail("inexact machine output");
      copiedCells+=n;copiedBytes+=next.byteLength;
      return wordLeaf(next);
    }
    const leftSize=node?node.left.length:Math.floor(n/2);
    const left=seal(node?.left,start,leftSize),right=seal(node?.right,start+leftSize,n-leftSize);
    return node&&left===node.left&&right===node.right?node:branch(left,right);
  }
  const old=isNativePersistentSequence(prior)&&prior.length===words.length?roots.get(prior):undefined;
  const root=seal(old,0,words.length);
  return {value:old&&old===root?prior:wrap(root),copiedCells,copiedBytes,reusedCells};
}
// Canonical publication can encode packed words without constructing
// a parallel array of boxed mathematical integers.
export function* nativeSequenceDecimalValues(values,start=0,end=values.length){
  function* decimal(node,lo,hi){
    if(!node||lo>=hi)return;
    if(node.height===1){
      const data=packedLeaves.get(node)??node.values;
      for(let i=lo;i<hi;i++){
        const v=data[i];
        if(typeof v!=="bigint"&&typeof v!=="number")fail("invalid integer storage");
        yield v.toString();
      }
      return;
    }
    const split=node.left.length;
    if(lo<split)yield* decimal(node.left,lo,Math.min(split,hi));
    if(hi>split)yield* decimal(node.right,Math.max(0,lo-split),hi-split);
  }
  if(isNativePersistentSequence(values))yield* decimal(roots.get(values),start,end);
  else for(let i=start;i<end;i++){
    if(typeof values[i]!=="bigint")fail("invalid integer storage");
    yield values[i].toString();
  }
}
// A resident leaf reference is an exact immutable identity, not a
// second allocation of its values. Index consumers may retain identities
// and decode only newly encountered leaves.
export function nativeSequenceLeafReferences(values){
  if(!isStorage(values)||!Object.isFrozen(values))fail("expected immutable sequence storage");
  const refs=[];
  function visit(node){
    if(!node)return;
    if(node.height===1){
      refs.push({hash:node,length:node.length,read:()=>node.values});
    }else{visit(node.left);visit(node.right);}
  }
  if(isNativePersistentStorage(values))visit(roots.get(values));
  else if(values.length)refs.push({hash:values,length:values.length,read:()=>values});
  return refs;
}
export function encodeNativePersistentSequence(values){
  if(!isNativePersistentSequence(values))fail("expected persistent integer sequence");
  let result=encoded.get(values);
  if(!result){
    result=new Array(values.length);let i=0;
    function write(node){
      if(!node)return;
      if(node.height===1){
        let strings=encodedLeaves.get(node);
        if(!strings){strings=Object.freeze(Array.from(packedLeaves.get(node)??node.values,v=>v.toString()));encodedLeaves.set(node,strings);}
        for(const value of strings)result[i++]=value;
      }else{write(node.left);write(node.right);}
    }
    write(roots.get(values));Object.freeze(result);
    encoded.set(values,result);decoded.set(result,values);
  }
  return result;
}
// Compare exact edges, descending only into differing nodes. A shared
// subtree can be skipped even when it is reached through different parents.
export function nativeSequenceCommonEdge(a,b,reverse=false,limit=Math.min(a.length,b.length),equal=(a,b)=>a===b){
  if(a===b)return limit;
  if(!isNativePersistentStorage(a)&&!isNativePersistentStorage(b)){
    let i=0;
    for(;i<limit;i++)if(!equal(a[reverse?a.length-i-1:i],b[reverse?b.length-i-1:i]))break;
    return i;
  }
  const root=v=>isNativePersistentStorage(v)?roots.get(v):{values:v,length:v.length,height:1};
  const x=[root(a)],y=[root(b)];
  let xo=0,yo=0,matched=0;
  function expand(stack,node){stack.pop();if(reverse)stack.push(node.left,node.right);else stack.push(node.right,node.left);}
  while(matched<limit){
    const l=x.at(-1),r=y.at(-1);
    if(l===r&&xo===yo){
      const n=Math.min(l.length-xo,limit-matched);matched+=n;xo+=n;yo+=n;
    }else{
      if(l.height!==1||r.height!==1){
        if(l.height!==1&&(r.height===1||l.length>=r.length))expand(x,l);
        if(r.height!==1&&(l.height===1||r.length>=l.length))expand(y,r);
        continue;
      }
      const n=Math.min(l.length-xo,r.length-yo,limit-matched),
        lv=packedLeaves.get(l)??l.values,rv=packedLeaves.get(r)??r.values;
      for(let i=0;i<n;i++){
        const a=lv[reverse?l.length-xo-i-1:xo+i],b=rv[reverse?r.length-yo-i-1:yo+i];
        if(!equal(typeof a==="number"&&packedLeaves.has(l)?BigInt(a):a,
          typeof b==="number"&&packedLeaves.has(r)?BigInt(b):b))return matched+i;
      }
      matched+=n;xo+=n;yo+=n;
    }
    if(xo===l.length){x.pop();xo=0;}
    if(yo===r.length){y.pop();yo=0;}
  }
  return matched;
}
// Diagnostic measures physical sharing, not allocator/RSS estimates.
export function describeNativeSequenceSharing(sequences){
  const seen=new Set();
  let leaves=0,cells=0,logical=0,maxHeight=0;
  function count(node){
    if(!node||seen.has(node))return;
    seen.add(node);
    if(node.height===1){
      if(node.length!==node.values.length||node.length>BLOCK)fail("invalid leaf geometry");
      leaves++;cells+=node.length;
    }else{
      if(node.length!==node.left.length+node.right.length||
        node.height!==1+Math.max(node.left.height,node.right.height)||
        Math.abs(node.left.height-node.right.height)>1)fail("invalid balanced geometry");
      count(node.left);count(node.right);
    }
  }
  for(const value of sequences){
    logical+=value.length;
    if(isNativePersistentStorage(value)){
      const root=roots.get(value);maxHeight=Math.max(maxHeight,height(root));count(root);
    }else if(!seen.has(value)){seen.add(value);leaves++;cells+=value.length;}
  }
  return {versions:sequences.length,logicalCells:logical,physicalCells:cells,leaves,nodes:seen.size,maxHeight};
}

// Compare an exact ordinal interval without slicing or loading shared lazy
// leaves. This is used when a durable canonical block intersects more
// than one changed region of the interpreter's persistent geometry.
export function nativeSequenceEqualRange(a,b,start,end,equal=(a,b)=>a===b,otherStart=start){
  return compareRange(a,b,start,end,equal,otherStart);
}
// Visit only changed cells in two aligned ranges. A shared node with
// equal local coordinates establishes equality of its entire interval.
export function visitNativeSequenceDifferences(a,b,start,end,equal,visit){
  return compareRange(a,b,start,end,equal,start,visit);
}
function compareRange(a,b,start,end,equal,otherStart,visit){
  if(!isStorage(a)||!isStorage(b)||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||
    !Number.isSafeInteger(otherStart)||start<0||otherStart<0||end<start||end>a.length||otherStart+end-start>b.length)fail("invalid comparison range");
  if(a===b&&start===otherStart||start===end)return true;
  const stack=(value,from,to)=>{
    const parts=[];
    function cover(node,lo,hi){
      if(lo===0&&hi===node.length||node.height===1){parts.push({node,lo,hi});return;}
      const split=node.left.length;
      if(hi>split)cover(node.right,Math.max(0,lo-split),hi-split);
      if(lo<split)cover(node.left,lo,Math.min(hi,split));
    }
    cover(isNativePersistentStorage(value)?roots.get(value):{values:value,length:value.length,height:1},from,to);
    return parts;
  };
  const x=stack(a,start,end),y=stack(b,otherStart,otherStart+end-start);
  function expand(parts){
    const {node,lo,hi}=parts.pop(),split=node.left.length;
    if(hi>split)parts.push({node:node.right,lo:Math.max(0,lo-split),hi:hi-split});
    if(lo<split)parts.push({node:node.left,lo,hi:Math.min(hi,split)});
  }
  let ordinal=start;
  while(x.length&&y.length){
    const l=x.at(-1),r=y.at(-1),n=Math.min(l.hi-l.lo,r.hi-r.lo);
    if(l.node!==r.node||l.lo!==r.lo){
      if(l.node.height!==1||r.node.height!==1){
        if(l.node.height!==1&&(r.node.height===1||l.hi-l.lo>=r.hi-r.lo))expand(x);
        else expand(y);
        continue;
      }
      const lp=packedLeaves.get(l.node),rp=packedLeaves.get(r.node),lv=lp??l.node.values,rv=rp??r.node.values;
      for(let i=0;i<n;i++){
        const a=lv[l.lo+i],b=rv[r.lo+i],
          x=lp&&typeof a==="number"?BigInt(a):a,y=rp&&typeof b==="number"?BigInt(b):b;
        if(!equal(x,y)&&(!visit||visit(ordinal+i,x,y)===false))return false;
      }
    }
    ordinal+=n;l.lo+=n;r.lo+=n;
    if(l.lo===l.hi)x.pop();if(r.lo===r.hi)y.pop();
  }
  return !x.length&&!y.length;
}


// Ordered integer index storage is a physical projection of the same
// persistent sequence, not another mutable tree or another value type.
// Small buckets remain flat; larger buckets use packed exact pages.
export function persistentNativeOrderedSequence(values){
  if(isNativePersistentSequence(values)&&roots.get(values)?.packed)return values;
  if(!isNativeSequence(values))fail("expected ordered integer sequence");
  const array=Array.isArray(values)?values:Array.from(values);
  if(array.some(v=>typeof v!=="bigint"))fail("invalid ordered integer");
  if(array.length<PACKED_THRESHOLD)return Object.freeze(array);
  return wrap(build(array,undefined,false,true));
}
export function nativeOrderedSequenceSplice(values,at,remove,insert,metrics){
  return nativeOrderedSequenceSplices(values,[{at,remove,insert}],metrics);
}
export function nativeOrderedSequenceSplices(values,edits,metrics){
  const result=spliceStorage(values,edits,metrics,false,true);
  return result.length>=PACKED_THRESHOLD?persistentNativeOrderedSequence(result):result;
}
// The ordered lane begins at global coordinate 0. For interleaved
// value/count pairs (stride=2), a physical page need not begin at a
// record boundary. Descend using the last aligned coordinate of each
// child; this searches one path, not a binary search over tree accesses.
export function nativeSequenceOrderedBound(values,needle,{stride=1,upper=false,pageBound,metrics}={}){
  if(!isNativeSequence(values)||typeof needle!=="bigint"||!Number.isSafeInteger(stride)||stride<1)
    fail("invalid ordered bound");
  const passes=v=>v<needle||upper&&v===needle;
  const n=values.length,root=roots.get(values);
  if(!root?.packed||stride>2){
    let lo=0,hi=Math.ceil(n/stride);
    while(lo<hi){
      const mid=Math.floor((lo+hi)/2);
      if(metrics)metrics.comparisons=(metrics.comparisons??0)+1;
      if(passes(nativeSequenceAt(values,mid*stride)))lo=mid+1;else hi=mid;
    }
    return Math.min(n,lo*stride);
  }
  let node=root,offset=0;
  while(node.height!==1){
    if(metrics)metrics.treeNodes=(metrics.treeNodes??0)+1;
    const end=offset+node.left.length,aligned=end-1-(end-1)%stride;
    if(aligned<offset||passes(aligned===end-1?node.left.last:node.left.previous)){
      offset=end;node=node.right;
    }else node=node.left;
  }
  const start=(stride-offset%stride)%stride,count=Math.max(0,Math.ceil((node.length-start)/stride));
  let lo=0,hi=count;
  const data=packedLeaves.get(node);
  if(pageBound&&data&&count){
    // A physical consumer receives a bounded read capability, never the
    // private mutable buffer of the committed immutable leaf.
    const narrow=data instanceof Int32Array;
    const rank=pageBound({length:data.length,kind:narrow?"s32":"safe64",copyTo(target){
      if(!ArrayBuffer.isView(target)||target.length<data.length)fail("invalid packed page destination");
      if(narrow&&target instanceof Int32Array)Int32Array.prototype.set.call(target,data);
      else if(target instanceof BigInt64Array){
        if(data instanceof BigInt64Array)BigInt64Array.prototype.set.call(target,data);
        else for(let i=0;i<data.length;i++)target[i]=BigInt(data[i]);
      }else fail("invalid packed page representation");
    }},needle,start,stride,count,upper);
    if(rank!==undefined){
      if(!Number.isSafeInteger(rank)||rank<0||rank>count)fail("invalid physical ordered bound");
      if(metrics)metrics.machinePages=(metrics.machinePages??0)+1;
      return Math.min(n,offset+start+stride*rank);
    }
  }
  while(lo<hi){
    const mid=Math.floor((lo+hi)/2);
    if(metrics)metrics.comparisons=(metrics.comparisons??0)+1;
    if(passes(leafAt(node,start+stride*mid)))lo=mid+1;else hi=mid;
  }
  return Math.min(n,offset+start+stride*lo);
}
// Only packedBytes is a measured backing-buffer size. estimatedBytes
// includes a deterministic model for the immutable tree/BigInt overhead;
// it is not a claim about process RSS or the JavaScript allocator.
export function nativeOrderedStorageStats(values){
  const root=roots.get(values);
  if(root?.packed)return {...root.info};
  return {packedBytes:0,packedCells:0,wideCells:values.length,
    estimatedBytes:96+Array.from(values).reduce((n,v)=>n+wideBytes(v),0),leaves:values.length?1:0,nodes:values.length?1:0};
}
