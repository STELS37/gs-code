// Exact first-occurrence index of immutable integer blocks. Block identity
// is content identity; occurrence identity is local to this index because
// a sequence can contain the same block more than once.
import {planNativeKeyedChange,validNativeKey} from "./native-keyed-presentation.mjs";
import {nativeFunctions as geometry} from "../scripts/legacy-archive/generated/native-state-directory.mjs";
import {knownNativeSequence,nativeSequenceLeafReferences,reduceNativeSequenceBlocks} from "./native-persistent-sequence.mjs";
const fail=m=>{throw new Error("GS chunk membership: "+m);};
class IndexAdmission extends Error {}
export function createNativeChunkMembership({raw=false,keyValid=validNativeKey}={}){
  let chunks=[],ends=[],rawEnds=[],ranks=new Map(),size=0,nextId=0n,bytes=0;
  const entries=new Map();
  const stats={revisions:0,loadedBlocks:0,loadedCells:0,affectedKeys:0,rebuiltChunks:0,retainedChunks:0};
  function replace(refs,read,{maxBytes=Infinity,trackChanges=false}={}){
    // Plan and authenticate all new block bodies before altering any
    // existing membership. An unsuccessful read leaves the old index intact.
    const queues=new Map(),bodies=new Map(),cursors=new Map();
    for(const chunk of chunks){
      if(!queues.has(chunk.hash))queues.set(chunk.hash,[]);
      queues.get(chunk.hash).push(chunk);bodies.set(chunk.hash,{items:chunk.items,length:chunk.length,raw:chunk.raw,bytes:chunk.bytes});
    }
    let loadedBlocks=0,loadedCells=0,upperBytes=256,next;
    const admit=chunk=>{
      if(raw&&(upperBytes+=chunk.bytes+192+128*chunk.items.length)>maxBytes)throw new IndexAdmission();
      return chunk;
    };
    try{next=refs.map(ref=>{
      const queue=queues.get(ref.hash),at=cursors.get(ref.hash)??0;
      cursors.set(ref.hash,at+1);
      if(queue?.[at]){
        const chunk=queue[at];
        if(chunk.length!==ref.length)fail("inconsistent block reference");
        return admit(chunk);
      }
      let body=bodies.get(ref.hash);
      if(body&&body.length!==ref.length)fail("inconsistent block body");
      if(!body){
        const values=read(ref);
        if(raw){
          // Consume the typed key projection directly. No array of
          // duplicated keys is required, even for a flat source.
          if(!values?.[Symbol.iterator])fail("invalid key block");
          const positions=new Map();let count=0,bodyBytes=256;
          for(const key of values){
            if(count>=ref.length||!keyValid(key))fail("invalid key block");
            const entry=positions.get(key);
            if(entry)entry.count++;
            else{
              bodyBytes+=192+2*key.length;
              if(upperBytes+bodyBytes+192+128*(positions.size+1)>maxBytes)throw new IndexAdmission();
              positions.set(key,{first:count,count:1});
            }
            count++;
          }
          if(count!==ref.length)fail("invalid key block");
          body={items:Object.freeze([...positions.keys()]),length:ref.length,raw:positions,bytes:bodyBytes};
        }else{
          if(!Array.isArray(values)||values.length!==ref.length||values.some(v=>!keyValid(v)))fail("invalid integer block");
          body={items:Object.freeze([...new Set(values)]),length:ref.length,bytes:0};
        }
        bodies.set(ref.hash,body);loadedBlocks++;loadedCells+=ref.length;
      }
      return admit({id:String(nextId++),hash:ref.hash,length:ref.length,items:body.items,raw:body.raw,bytes:body.bytes,firsts:new Set(),keys:[],local:new Map()});
    });}catch(e){if(e instanceof IndexAdmission)return {admitted:false};throw e;}
    const byId=new Map([...chunks,...next].map(c=>[c.id,c]));
    const plan=planNativeKeyedChange(chunks.map(c=>c.id),next.map(c=>c.id));
    const moved=plan.placements.filter(p=>p.kind==="move").map(p=>p.key);
    const removed=[...plan.removed,...moved].map(id=>byId.get(id)),
      added=[...plan.added,...moved].map(id=>byId.get(id));
    const affected=new Set(),dirty=new Set(added),order=new Map(next.map((c,i)=>[c,i]));
    function add(chunk,key){
      affected.add(key);
      let entry=entries.get(key);
      if(!entry){entries.set(key,{first:undefined,at:chunk,...(raw?{count:chunk.raw.get(key).count}:{})});return;}
      if(raw)entry.count+=chunk.raw.get(key).count;
      if(entry.at===undefined)entry.at=chunk;
      else if(entry.at instanceof Set)entry.at.add(chunk);
      else if(entry.at!==chunk)entry.at=new Set([entry.at,chunk]);
    }
    function remove(chunk,key){
      affected.add(key);
      const entry=entries.get(key);
      if(!entry)fail("missing indexed occurrence");
      if(raw)entry.count-=chunk.raw.get(key).count;
      if(entry.at instanceof Set){
        if(!entry.at.delete(chunk))fail("missing indexed block");
        if(entry.at.size===1)entry.at=entry.at.values().next().value;
        else if(!entry.at.size)entry.at=undefined;
      }else{
        if(entry.at!==chunk)fail("inconsistent indexed occurrence");
        entry.at=undefined;
      }
    }
    // Capture only the coordinates that may change. A shifted retained
    // block can alter the absolute first ordinal of additional keys,
    // without changing their multiplicities.
    let previous,shifted=false;
    if(raw&&trackChanges){
      previous=new Map();
      for(const c of [...removed,...added])for(const k of c.items)
        if(!previous.has(k))previous.set(k,observe(k));
      let start=0;
      for(const c of next){
        const rank=ranks.get(c);
        if(rank!==undefined&&start!==(rank?rawEnds[rank-1]:0))shifted=true;
        start+=c.length;
      }
    }
    for(const chunk of removed)for(const key of chunk.items)remove(chunk,key);
    for(const chunk of added)for(const key of chunk.items)add(chunk,key);
    // Retained chunks preserve relative order. Only keys in inserted,
    // deleted or moved chunks can acquire a different first occurrence.
    for(const key of affected){
      const entry=entries.get(key),previous=entry.first;
      let first=entry.at;
      if(first instanceof Set){
        let best,rank=Infinity;
        for(const candidate of first){
          const at=order.get(candidate);
          if(at===undefined)fail("unplaced indexed occurrence");
          if(at<rank){rank=at;best=candidate;}
        }
        first=best;
      }
      if(previous!==first){
        if(previous){previous.firsts.delete(key);if(order.has(previous))dirty.add(previous);}
        if(first){first.firsts.add(key);dirty.add(first);}
        entry.first=first;
      }
      if(!first)entries.delete(key);
    }
    for(const chunk of dirty){
      chunk.keys=chunk.items.filter(key=>chunk.firsts.has(key));
      chunk.local=new Map(chunk.keys.map((key,i)=>[key,i]));
    }
    chunks=next;ranks=order;size=0;
    ends=chunks.map(chunk=>size+=chunk.keys.length);
    if(raw){
      let length=0;rawEnds=chunks.map(chunk=>length+=chunk.length);
      // Conservative logical accounting includes each occurrence body,
      // posting entry, prefix directory and distinct projection metadata.
      bytes=256+chunks.reduce((n,c)=>n+c.bytes+192,0)+entries.size*128;
    }
    stats.revisions++;stats.loadedBlocks+=loadedBlocks;stats.loadedCells+=loadedCells;
    stats.affectedKeys+=affected.size;stats.rebuiltChunks+=dirty.size;stats.retainedChunks+=chunks.length-added.length;
    const changes=previous?{first:[],count:[],shifted}:undefined;
    if(previous)for(const [key,before] of previous){
      const after=observe(key);
      if(before.first!==after.first)changes.first.push(key);
      if(before.count!==after.count)changes.count.push(key);
    }
    return {loadedBlocks,loadedCells,affectedKeys:affected.size,rebuiltChunks:dirty.size,retainedChunks:chunks.length-added.length,
      ...(changes?{changes}:{})};
  }
  function select(rank){
    let lo=0,hi=ends.length;
    while(lo<hi){
      const mid=Math.floor((lo+hi)/2),skip=ends[mid]<=rank;
      const a=BigInt(lo),b=BigInt(mid),c=BigInt(hi);
      lo=Number(geometry.state_rank_lo(a,b,c,skip));hi=Number(geometry.state_rank_hi(a,b,c,skip));
    }
    return lo;
  }
  function slice(start,end){
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||end>size)fail("invalid membership range");
    const values=[];
    if(start===end)return values;
    let i=select(start),base=i?ends[i-1]:0;
    while(i<chunks.length&&base<end){
      const keys=chunks[i].keys,to=Math.min(keys.length,end-base);
      for(let j=Math.max(0,start-base);j<to;j++)values.push(keys[j]);
      base=ends[i++];
    }
    return values;
  }
  function locate(key){
    const chunk=entries.get(key)?.first;
    if(!chunk)return undefined;
    const i=ranks.get(chunk),local=chunk.local.get(key);
    if(i===undefined||local===undefined)fail("invalid first occurrence");
    return (i?ends[i-1]:0)+local;
  }
  function observe(key){
    const entry=entries.get(key);
    if(!entry)return {first:-1,count:0};
    const chunk=entry.first,i=ranks.get(chunk),local=chunk.raw.get(key);
    if(i===undefined||!local)fail("invalid raw occurrence");
    return {first:(i?rawEnds[i-1]:0)+local.first,count:entry.count};
  }
  return Object.freeze({replace,keys:Object.freeze({get length(){return size;},slice}),
    positions:Object.freeze({get:locate}),...(raw?{observe,retainedBytes:()=>bytes}:{}),
    metrics:()=>({...stats,keys:size,chunks:chunks.length})});
}

// The disk and resident paths use the same exact first-occurrence index.
// Orderedness is an associative certificate over the existing immutable
// storage nodes; a sparse edit need only inspect new physical leaves.
export function createNativeResidentMembership(){
  const facts=new WeakMap(),indexes=new WeakSet();
  function order(value){
    const storage=knownNativeSequence(value)??value;
    if(!Object.isFrozen(storage))return;
    const fact=reduceNativeSequenceBlocks(storage,{
      empty:()=>({order:"ascending"}),
      block(values){
        const first=BigInt(values[0]),last=BigInt(values[values.length-1]);
        let asc=true,desc=true,prev=first;
        for(let i=1;i<values.length&&(asc||desc);i++){
          const v=BigInt(values[i]);asc&&=prev<v;desc&&=prev>v;prev=v;
        }
        return {first,last,order:asc?"ascending":desc?"descending":"unordered",length:values.length};
      },
      combine(a,b){
        const asc=(a.length===1||a.order==="ascending")&&(b.length===1||b.order==="ascending")&&a.last<b.first,
          desc=(a.length===1||a.order==="descending")&&(b.length===1||b.order==="descending")&&a.last>b.first;
        return {first:a.first,last:b.last,order:asc?"ascending":desc?"descending":"unordered",length:a.length+b.length};
      },
      read:node=>facts.get(node),write:(node,_at,result)=>facts.set(node,result)
    });
    return fact.order;
  }
  function indexed(value,previous){
    const storage=knownNativeSequence(value)??value;
    if(!Object.isFrozen(storage))return;
    const index=indexes.has(previous)?previous:createNativeChunkMembership();
    index.replace(nativeSequenceLeafReferences(storage),ref=>Array.from(ref.read(),String));
    indexes.add(index);return index;
  }
  return Object.freeze({order,indexed});
}
