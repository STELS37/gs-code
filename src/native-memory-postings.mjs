// Exact semantic selection projection and its mutable ordinal tail.
// Shared snapshots use this same projection, not a separate query language.
import {hashObject} from "./snapshot.mjs";
import {createHash} from "node:crypto";
const rev=n=>Number.isSafeInteger(n)&&n>=0;
const fail=message=>{throw new Error("GS agent memory "+message);};
// A single semantic summary contract serves replay and publication.
const hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
export const nativeTaskId=(revision,baseline,goalsHash)=>hashObject(["gs-code/native-task-v1",revision,baseline,goalsHash]);
export function validateNativeMemorySummary(summary,{revisionHash,taskOf,restored=false,sharedRow=false}={}){
  const {kind,revision,baseline,taskId,functions}=summary??{};
  if(!rev(revision)||!hash(baseline)||!Array.isArray(functions)||
    functions.some(n=>typeof n!=="string")||new Set(functions).size!==functions.length)
    fail("invalid index summary");
  if(kind==="task"){
    if(!hash(summary.goalsHash)||!rev(summary.goalCount)||summary.goalCount<1||
      summary.goalCount<functions.length||!functions.length||taskId!==undefined)fail("invalid task index summary");
    if(restored){
      const derived=nativeTaskId(revision,baseline,summary.goalsHash);
      if((sharedRow||summary.id!==undefined)&&summary.id!==derived)fail("invalid indexed task identity");
      if(!sharedRow)summary.id=derived;
    }
  }else if(kind==="handoff"){
    if(!hash(summary.candidate)||!rev(summary.operationCount)||summary.operationCount<functions.length||
      taskId!==undefined&&!hash(taskId))fail("invalid handoff index summary");
  }else fail("unknown index summary kind");
  if(!hash(summary.id))fail("invalid index identity");
  if(revisionHash&&revisionHash(revision)!==baseline)fail("record baseline differs from program history");
  const task=taskId===undefined?undefined:taskOf?.(taskId);
  if(taskId!==undefined&&(task?.kind!=="task"||task.revision>revision))fail("missing or incompatible referenced task");
  if(kind==="handoff"){
    if(restored&&(sharedRow||summary.goalsHash!==undefined)&&summary.goalsHash!==task?.goalsHash)
      fail("invalid indexed handoff goal identity");
    if(task&&!sharedRow)summary.goalsHash=task.goalsHash;
  }
  return summary;
}
export const nativeMemorySelectionDomains=Object.freeze(["byRevision","byFunction","byGoal","byTask"]);
export const nativeMemorySelectionKey=(domain,key)=>{
  const value=["gs-code/native-memory-selection-key-v1",domain,key];
  // JSON scalar arrays already have canonical byte order.
  return typeof domain==="string"&&(typeof key==="string"||typeof key==="number"&&Number.isFinite(key))?
    createHash("sha256").update(JSON.stringify(value)).digest("hex"):hashObject(value);
};
export function* nativeMemorySelectionKeys(summary){
  yield ["byRevision",summary.revision];
  for(const name of summary.functions)yield ["byFunction",name];
  if(summary.goalsHash!==undefined)yield ["byGoal",summary.goalsHash];
  // The task itself is already addressable in the primary identity
  // index. Only its distinct linked handoffs need reverse postings.
  if(summary.kind==="handoff"&&summary.taskId!==undefined)yield ["byTask",summary.taskId];
}
export const emptyNativePostingGroup=Object.freeze({size:0,has:()=>false,*[Symbol.iterator](){}});
export function mergeNativePostingGroups(prefix,tail){
  if(!prefix?.size)return tail??emptyNativePostingGroup;
  if(!tail?.size)return prefix;
  return {size:prefix.size+tail.size,has:sequence=>prefix.has(sequence)||tail.has(sequence),
    *[Symbol.iterator](){yield* prefix;yield* tail;}};
}
export function singletonNativePosting(sequence){
  return sequence===undefined?emptyNativePostingGroup:
    {size:1,has:value=>value===sequence,*[Symbol.iterator](){yield sequence;}};
}
// Semantic selections use one logical record sequence. Small groups
// share a slab, dense groups use bit ranges, and sparse groups keep exact
// numeric membership. The representation follows actual group geometry.
export function createNativeMemoryPostings(){
  const groups=new Map(),empty=Object.freeze({size:0,has:()=>false,*[Symbol.iterator](){}});
  const slotsPerPage=1024;
  let pages=[],free=[],nextSlot=0,entries=0,bytes=0,singletons=0,smallGroups=0,denseGroups=0,sparseGroups=0,
    shared,prefixCount=0;
  function smallSlot(handle){
    const ordinal=-handle-1;
    return [pages[Math.floor(ordinal/slotsPerPage)],(ordinal%slotsPerPage)*4];
  }
  function allocateSmall(a,b){
    const ordinal=free.length?free.pop():nextSlot++;
    const page=Math.floor(ordinal/slotsPerPage),offset=(ordinal%slotsPerPage)*4;
    let cells=pages[page];
    if(!cells){cells=pages[page]=new Uint32Array(64*4);bytes+=cells.byteLength;}
    if(offset+4>cells.length){
      const grown=new Uint32Array(Math.min(slotsPerPage*4,cells.length*2));
      grown.set(cells);bytes+=grown.byteLength-cells.byteLength;pages[page]=cells=grown;
    }
    cells[offset]=a;cells[offset+1]=b;cells[offset+2]=cells[offset+3]=0;
    smallGroups++;return -ordinal-1;
  }
  function releaseSmall(handle){
    const [cells,at]=smallSlot(handle);cells.fill(0,at,at+4);
    free.push(-handle-1);smallGroups--;
  }
  function sparse(values,first,last){
    sparseGroups++;return {kind:"sparse",values,first,last,size:values.size};
  }
  function* denseValues(row){
    const {words,first}=row;
    for(let i=0;i<words.length;i++){
      let word=words[i];
      while(word){
        const bit=31-Math.clz32(word&-word);
        yield first+i*32+bit;word=(word&(word-1))>>>0;
      }
    }
  }
  function dense(row){
    const words=new Uint32Array(Math.floor((row.last-row.first)/32)+1);
    for(const sequence of row.values){
      const offset=sequence-row.first;words[Math.floor(offset/32)]|=1<<(offset%32);
    }
    bytes+=words.byteLength;sparseGroups--;denseGroups++;
    return {kind:"dense",words,first:row.first,last:row.last,size:row.size};
  }
  function append(key,sequence){
    if(!rev(sequence)||sequence<1||sequence<=prefixCount)fail("invalid posting sequence");
    const prior=groups.get(key);
    if(prior===undefined){groups.set(key,sequence);entries++;singletons++;return;}
    if(typeof prior==="number"){
      if(prior>0){
        if(sequence===prior)return;
        if(sequence<prior)fail("posting order changed");
        groups.set(key,sequence<=0xffffffff?allocateSmall(prior,sequence):sparse(new Set([prior,sequence]),prior,sequence));
        singletons--;entries++;return;
      }
      const [cells,at]=smallSlot(prior);
      let size=2;while(size<4&&cells[at+size])size++;
      const last=cells[at+size-1];
      if(sequence===last)return;
      if(sequence<last)fail("posting order changed");
      if(size<4&&sequence<=0xffffffff)cells[at+size]=sequence;
      else{
        const values=new Set(cells.subarray(at,at+size));values.add(sequence);
        groups.set(key,sparse(values,cells[at],sequence));releaseSmall(prior);
      }
      entries++;return;
    }
    if(sequence===prior.last)return;
    if(sequence<prior.last)fail("posting order changed");
    let row=prior;
    if(row.kind==="dense"){
      const offset=sequence-row.first;
      // A distant new coordinate may make a previously dense range
      // sparse. Convert before allocating its intervening empty words.
      if(offset+1>16*(row.size+1)){
        const values=new Set(denseValues(row));
        bytes-=row.words.byteLength;denseGroups--;
        groups.set(key,row=sparse(values,row.first,row.last));
      }else{
        const word=Math.floor(offset/32);
        if(word>=row.words.length){
          const grown=new Uint32Array(Math.max(word+1,row.words.length*2));
          grown.set(row.words);bytes+=grown.byteLength-row.words.byteLength;row.words=grown;
        }
        row.words[word]|=1<<(offset%32);row.last=sequence;row.size++;entries++;return;
      }
    }
    row.values.add(sequence);row.last=sequence;row.size++;entries++;
    // Reconsider only at geometrically spaced growth boundaries, not
    // after every insertion. Membership never becomes probabilistic.
    if(row.size>=32&&Number.isInteger(Math.log2(row.size))&&row.last-row.first+1<=8*row.size)
      groups.set(key,dense(row));
  }
  function local(key){
    const row=groups.get(key);
    if(row===undefined)return empty;
    if(typeof row==="number"){
      if(row>0)return {size:1,has:sequence=>sequence===row,*[Symbol.iterator](){yield row;}};
      const [cells,at]=smallSlot(row);let size=2;while(size<4&&cells[at+size])size++;
      return {size,has:sequence=>{
        for(let i=0;i<size;i++)if(cells[at+i]===sequence)return true;return false;
      },*[Symbol.iterator](){for(let i=0;i<size;i++)yield cells[at+i];}};
    }
    if(row.kind==="sparse")return {get size(){return row.size;},has:sequence=>row.values.has(sequence),
      *[Symbol.iterator](){yield* row.values;}};
    return {get size(){return row.size;},has(sequence){
      if(!rev(sequence)||sequence<row.first||sequence>row.last)return false;
      const offset=sequence-row.first;return (row.words[Math.floor(offset/32)]&(1<<(offset%32)))!==0;
    },*[Symbol.iterator](){yield* denseValues(row);}};
  }
  function get(key){
    const tail=local(key);
    return shared?mergeNativePostingGroups(shared.get(key),tail):tail;
  }
  function clear(){
    groups.clear();pages=[];free=[];nextSlot=entries=bytes=singletons=smallGroups=denseGroups=sparseGroups=0;
    shared=undefined;prefixCount=0;
  }
  return Object.freeze({append,get,
    getMany(keys){
      if(!shared)return keys.map(local);
      const prefix=typeof shared.getMany==="function"?shared.getMany(keys):keys.map(key=>shared.get(key));
      return keys.map((key,i)=>mergeNativePostingGroups(prefix[i],local(key)));
    },
    // Construction owns only the local groups. A new shared generation
    // is derived from the canonical primary summaries, never from a
    // potentially partial local projection.
    *localGroups(){for(const key of groups.keys())yield [key,local(key)];},
    attachShared(reader,records){
      if(!reader||typeof reader.get!=="function"||!rev(records))fail("invalid shared postings");
      clear();shared=reader;prefixCount=records;
    },
    stats(){
      const prefix=shared?.stats();
      let overlap=0;
      if(shared)for(const key of groups.keys())if(shared.get(key).size)overlap++;
      return {groups:groups.size+(prefix?.groups??0)-overlap,entries:entries+(prefix?.entries??0),
        singletons,smallGroups,denseGroups,sparseGroups,allocatedBytes:bytes,
        ...(prefix?{sharedRecords:prefixCount,sharedGroups:prefix.groups,sharedEntries:prefix.entries,
          localGroups:groups.size,localEntries:entries}: {})};
    },
    clear});
}
