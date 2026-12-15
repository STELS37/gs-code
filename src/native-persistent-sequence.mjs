// Immutable sequence storage. A leaf owns at most BLOCK primitive values;
// an internal AVL node owns only lengths, height and two child references.
// Roots are private capabilities. Existing GS integer-sequence semantics
// and the flat external ABI do not depend on a particular tree shape.
const BLOCK=128,THRESHOLD=1024,roots=new WeakMap(),encoded=new WeakMap(),decoded=new WeakMap(),encodedLeaves=new WeakMap();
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
  if(a.values&&b.values&&a.length+b.length<=BLOCK)return leaf(a.values.concat(b.values),metrics);
  if(height(a)>height(b)+1)return balance(a.left,join(a.right,b,metrics));
  if(height(b)>height(a)+1)return balance(join(a,b.left,metrics),b.right);
  return branch(a,b);
}
function build(values,metrics){
  for(const value of values)if(typeof value!=="bigint")fail("invalid native integer");
  function range(start,end){
    if(start===end)return null;
    if(end-start<=BLOCK)return leaf(values.slice(start,end),metrics);
    const mid=start+Math.floor((end-start)/2);
    return branch(range(start,mid),range(mid,end));
  }
  return range(0,values.length);
}
function at(node,index){
  while(!node.values){
    if(index<node.left.length)node=node.left;
    else{index-=node.left.length;node=node.right;}
  }
  return node.values[index];
}
function update(node,index,value,metrics){
  if(node.values){
    if(node.values[index]===value)return node;
    const values=node.values.slice();values[index]=value;return leaf(values,metrics);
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
  if(node.values)return [leaf(node.values.slice(0,index),metrics),leaf(node.values.slice(index),metrics)];
  if(index<node.left.length){
    const [a,b]=split(node.left,index,metrics);
    return [a,join(b,node.right,metrics)];
  }
  const [a,b]=split(node.right,index-node.left.length,metrics);
  return [join(node.left,a,metrics),b];
}
function* visit(node,start,end){
  if(!node||start>=end)return;
  if(node.values){for(let i=start;i<end;i++)yield node.values[i];return;}
  const split=node.left.length;
  if(start<split)yield* visit(node.left,start,Math.min(split,end));
  if(end>split)yield* visit(node.right,Math.max(0,start-split),end-split);
}
function wrap(root){
  const value=Object.freeze({length:length(root),[Symbol.iterator](){return visit(root,0,length(root));}});
  roots.set(value,root);return value;
}
export const isNativePersistentSequence=v=>v!==null&&typeof v==="object"&&roots.has(v);
export const isNativeSequence=v=>Array.isArray(v)||isNativePersistentSequence(v);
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
  return isNativePersistentSequence(values)?wrap(roots.get(values)):Object.freeze(values.slice());
}
export function nativeSequenceAt(values,index){
  if(!Number.isSafeInteger(index)||index<0||index>=values.length)return undefined;
  return isNativePersistentSequence(values)?at(roots.get(values),index):values[index];
}
export function nativeSequenceSet(values,index,value){
  if(index<0n||index>=BigInt(values.length))return values;
  const i=Number(index);
  if(!isNativePersistentSequence(values)){
    if(values[i]===value)return values;
    const result=values.slice();result[i]=value;return Object.freeze(result);
  }
  if(typeof value!=="bigint")fail("invalid native integer");
  const root=roots.get(values),next=update(root,i,value);
  return next===root?values:wrap(next);
}
export function nativeSequenceConcat(a,b){
  if(!isNativePersistentSequence(a)&&!isNativePersistentSequence(b))return Object.freeze(a.concat(b));
  if(!a.length)return b;
  if(!b.length)return a;
  const root=v=>isNativePersistentSequence(v)?roots.get(v):build(v);
  return wrap(join(root(a),root(b)));
}
// Exact typed splice. Source coordinates are relative to this root; a
// caller can apply a validated multi-edit delta from right to left.
export function nativeSequenceSplice(values,at,remove,insert,metrics){
  if(!isNativeSequence(values)||!Number.isSafeInteger(at)||at<0||at>values.length||
    !Number.isSafeInteger(remove)||remove<0||remove>values.length-at||!Array.isArray(insert)||
    insert.some(v=>typeof v!=="bigint")||values.length-remove+insert.length>4294967295)fail("invalid typed splice");
  if(!remove&&!insert.length)return values;
  const persistent=isNativePersistentSequence(values),size=values.length-remove+insert.length;
  if(!persistent&&size<THRESHOLD){
    const next=new Array(size);let write=0;
    for(let i=0;i<at;i++)next[write++]=values[i];
    for(const value of insert)next[write++]=value;
    for(let i=at+remove;i<values.length;i++)next[write++]=values[i];
    if(metrics)metrics.flatCopiedCells=(metrics.flatCopiedCells??0)+values.length-remove;
    return Object.freeze(next);
  }
  const root=persistent?roots.get(values):build(values,metrics);
  if(remove===1&&insert.length===1){
    const next=update(root,at,insert[0],metrics);
    return persistent&&next===root?values:wrap(next);
  }
  const [left,tail]=split(root,at,metrics),[,right]=split(tail,remove,metrics);
  return wrap(join(join(left,build(insert,metrics),metrics),right,metrics));
}
// Evaluate a caller's exact ordered algebra on the existing storage
// topology. The immutable node itself is an identity capability, not a
// digest or a second tree. Callers own memoization and its resource cost.
export function reduceNativeSequenceBlocks(values,{empty,block,combine,read,write},metrics){
  if(!isNativeSequence(values)||!Object.isFrozen(values))fail("expected immutable sequence reduction");
  if(!values.length)return empty();
  function visit(node,index){
    const prior=read?.(node,index);
    if(prior!==undefined){
      if(metrics){metrics.reusedBlocks=(metrics.reusedBlocks??0)+1;metrics.reusedElements=(metrics.reusedElements??0)+node.length;}
      return prior;
    }
    let result;
    if(node.values){
      if(metrics){metrics.evaluatedBlocks=(metrics.evaluatedBlocks??0)+1;metrics.evaluatedElements=(metrics.evaluatedElements??0)+node.length;}
      result=block(node.values,index);
    }else{
      const left=visit(node.left,index),right=visit(node.right,index+node.left.length);
      if(metrics)metrics.compositions=(metrics.compositions??0)+1;
      result=combine(left,right);
    }
    write?.(node,index,result);
    return result;
  }
  if(isNativePersistentSequence(values))return visit(roots.get(values),0);
  // Flat values below the persistent threshold have no internal
  // geometry. Treat one immutable array as one leaf, without wrapping it
  // in a fresh identity on every reduction.
  const prior=read?.(values,0);
  if(prior!==undefined){
    if(metrics){metrics.reusedBlocks=(metrics.reusedBlocks??0)+1;metrics.reusedElements=(metrics.reusedElements??0)+values.length;}
    return prior;
  }
  if(metrics){metrics.evaluatedBlocks=(metrics.evaluatedBlocks??0)+1;metrics.evaluatedElements=(metrics.evaluatedElements??0)+values.length;}
  const result=block(values,0);write?.(values,0,result);return result;
}
export function* nativeSequenceValues(values,start=0,end=values.length){
  if(isNativePersistentSequence(values))yield* visit(roots.get(values),start,end);
  else for(let i=start;i<end;i++)yield values[i];
}
export function encodeNativePersistentSequence(values){
  if(!isNativePersistentSequence(values))fail("expected persistent integer sequence");
  let result=encoded.get(values);
  if(!result){
    result=new Array(values.length);let i=0;
    function write(node){
      if(!node)return;
      if(node.values){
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
export function nativeSequenceCommonEdge(a,b,reverse=false,limit=Math.min(a.length,b.length)){
  if(a===b)return limit;
  if(!isNativePersistentSequence(a)&&!isNativePersistentSequence(b)){
    let i=0;
    for(;i<limit;i++)if(a[reverse?a.length-i-1:i]!==b[reverse?b.length-i-1:i])break;
    return i;
  }
  const root=v=>isNativePersistentSequence(v)?roots.get(v):{values:v,length:v.length};
  const x=[root(a)],y=[root(b)];
  let xo=0,yo=0,matched=0;
  function expand(stack,node){stack.pop();if(reverse)stack.push(node.left,node.right);else stack.push(node.right,node.left);}
  while(matched<limit){
    const l=x.at(-1),r=y.at(-1);
    if(l===r&&xo===yo){
      const n=Math.min(l.length-xo,limit-matched);matched+=n;xo+=n;yo+=n;
    }else{
      if(!l.values||!r.values){
        if(!l.values&&(r.values||l.length>=r.length))expand(x,l);
        if(!r.values&&(l.values||r.length>=l.length))expand(y,r);
        continue;
      }
      const n=Math.min(l.length-xo,r.length-yo,limit-matched);
      for(let i=0;i<n;i++){
        if(l.values[reverse?l.length-xo-i-1:xo+i]!==r.values[reverse?r.length-yo-i-1:yo+i])return matched+i;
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
    if(node.values){
      if(node.height!==1||node.length!==node.values.length||node.length>BLOCK)fail("invalid leaf geometry");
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
    if(isNativePersistentSequence(value)){
      const root=roots.get(value);maxHeight=Math.max(maxHeight,height(root));count(root);
    }else if(!seen.has(value)){seen.add(value);leaves++;cells+=value.length;}
  }
  return {versions:sequences.length,logicalCells:logical,physicalCells:cells,leaves,nodes:seen.size,maxHeight};
}
