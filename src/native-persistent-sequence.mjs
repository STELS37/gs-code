// Immutable sequence storage. A leaf owns at most BLOCK primitive values;
// an internal AVL node owns only lengths, height and two child references.
// Roots are private capabilities. Existing GS integer-sequence semantics
// and the flat external ABI do not depend on a particular tree shape.
const BLOCK=128,THRESHOLD=1024,roots=new WeakMap(),typedStorage=new WeakSet(),encoded=new WeakMap(),decoded=new WeakMap(),encodedLeaves=new WeakMap();
const fail=m=>{throw new Error("GS persistent sequence: "+m);};
const length=n=>n?.length??0,height=n=>n?.height??0;
function leaf(values,metrics){
  if(!values.length)return null;
  if(metrics)metrics.allocatedLeafCells=(metrics.allocatedLeafCells??0)+values.length;
  return Object.freeze({values:Object.freeze(values),length:values.length,height:1});
}
function branch(left,right){
  if(!left||!right)return left??right;
  const n=left.length+right.length;
  if(!Number.isSafeInteger(n)||n>4294967295)fail("unrepresentable sequence length");
  return Object.freeze({left,right,length:n,height:1+Math.max(left.height,right.height)});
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
  if(a.height===1&&b.height===1&&a.length+b.length<=BLOCK)return leaf(a.values.concat(b.values),metrics);
  if(height(a)>height(b)+1)return balance(a.left,join(a.right,b,metrics));
  if(height(b)>height(a)+1)return balance(join(a,b.left,metrics),b.right);
  return branch(a,b);
}
function build(values,metrics,typed=false){
  if(!typed)for(const value of values)if(typeof value!=="bigint")fail("invalid native integer");
  function range(start,end){
    if(start===end)return null;
    if(end-start<=BLOCK)return leaf(values.slice(start,end),metrics);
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
  return node.values[index];
}
function update(node,index,value,metrics){
  if(node.height===1){
    const current=node.values;
    if(current[index]===value)return node;
    const values=current.slice();values[index]=value;return leaf(values,metrics);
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
  if(node.height===1){const values=node.values;return [leaf(values.slice(0,index),metrics),leaf(values.slice(index),metrics)];}
  if(index<node.left.length){
    const [a,b]=split(node.left,index,metrics);
    return [a,join(b,node.right,metrics)];
  }
  const [a,b]=split(node.right,index-node.left.length,metrics);
  return [join(node.left,a,metrics),b];
}
function* visit(node,start,end){
  if(!node||start>=end)return;
  if(node.height===1){const values=node.values;for(let i=start;i<end;i++)yield values[i];return;}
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
export function lazyNativeSequence(size,load){return lazyStorage(size,load,false);}
export function lazyNativeTypedStorage(size,load){return lazyStorage(size,load,true);}
function lazyStorage(size,load,typed){
  if(!Number.isSafeInteger(size)||size<0||size>4294967295||typeof load!=="function")fail("invalid lazy sequence");
  function range(start,n){
    if(!n)return null;
    if(n<=BLOCK)return Object.freeze({length:n,height:1,get values(){
      const values=load(start,n);
      if(!Array.isArray(values)||values.length!==n||!typed&&values.some(v=>typeof v!=="bigint"))fail("invalid lazy leaf");
      return Object.isFrozen(values)?values:Object.freeze(values.slice());
    }});
    const leftSize=Math.floor(n/2),rightSize=n-leftSize;
    let left,right;
    return Object.freeze({length:n,height:1+Math.ceil(Math.log2(n/BLOCK)),
      get left(){return left??=range(start,leftSize);},get right(){return right??=range(start+leftSize,rightSize);}});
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
  const root=v=>isNativePersistentStorage(v)?roots.get(v):build(v,undefined,typed);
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
function spliceStorage(values,edits,metrics,typed){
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
  if(!persistent&&size<THRESHOLD){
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
  const root=persistent?roots.get(values):build(values,metrics,typed);
  if(active.every(({remove,insert})=>remove===1&&insert.length===1)){
    let next=root;
    for(const {at,insert} of active)next=update(next,at,insert[0],metrics);
    return persistent&&next===root?values:wrap(next,typed);
  }
  let tail=root,result=null;read=0;
  for(const {at,remove,insert} of active){
    const [unchanged,rest]=split(tail,at-read,metrics);
    const [,remaining]=split(rest,remove,metrics);
    result=join(join(result,unchanged,metrics),build(insert,metrics,typed),metrics);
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
export function* nativeSequenceValues(values,start=0,end=values.length){
  if(isNativePersistentStorage(values))yield* visit(roots.get(values),start,end);
  else for(let i=start;i<end;i++)yield values[i];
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
        if(!strings){strings=Object.freeze(node.values.map(v=>v.toString()));encodedLeaves.set(node,strings);}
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
      const n=Math.min(l.length-xo,r.length-yo,limit-matched),lv=l.values,rv=r.values;
      for(let i=0;i<n;i++){
        if(!equal(lv[reverse?l.length-xo-i-1:xo+i],rv[reverse?r.length-yo-i-1:yo+i]))return matched+i;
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
      const lv=l.node.values,rv=r.node.values;
      for(let i=0;i<n;i++)if(!equal(lv[l.lo+i],rv[r.lo+i])){
        if(!visit||visit(ordinal+i,lv[l.lo+i],rv[r.lo+i])===false)return false;
      }
    }
    ordinal+=n;l.lo+=n;r.lo+=n;
    if(l.lo===l.hi)x.pop();if(r.lo===r.hi)y.pop();
  }
  return !x.length&&!y.length;
}
