// Ordered semantic membership and sparse measured viewport geometry.
// No occurrence is materialized by this index. Default row extent is an
// estimate; exact measured deviations are kept in a bounded sparse Fenwick
// tree, so a seek never walks the preceding items.
import {nativeCollectionKeys,createNativeKeyedProjection,validNativeKey,nativePresentationDemandPlan} from "./native-keyed-presentation.mjs";
const fail=m=>{throw new Error("GS viewport "+m);};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export const nativeViewportEstimate=128;
// A remote membership window has the same ordinal geometry as a complete
// local index. Locations are exact keys tracked across a revision change.
export function validateNativeCollectionWindow(w){
  if(!w||typeof w.id!=="string"||!integer(w.length)||w.length>4294967295||!integer(w.start)||
    w.start>w.length||!Array.isArray(w.keys)||w.keys.length>w.length-w.start||
    !Array.isArray(w.locations))fail("invalid membership window");
  const keys=new Set(),ordinals=new Map();
  for(let i=0;i<w.keys.length;i++){
    const k=w.keys[i];if(!validNativeKey(k)||keys.has(k))fail("invalid window key");
    keys.add(k);ordinals.set(k,w.start+i);
  }
  const tracked=new Set(),positions=new Map([...ordinals].map(([k,i])=>[i,k]));
  for(const entry of w.locations){
    if(!Array.isArray(entry)||entry.length!==2)fail("invalid tracked key");
    const [k,i]=entry;
    if(!validNativeKey(k)||tracked.has(k)||i!==null&&(!integer(i)||i>=w.length)||
      ordinals.has(k)&&ordinals.get(k)!==i||
      i!==null&&positions.has(i)&&positions.get(i)!==k)fail("inconsistent tracked key");
    tracked.add(k);if(i!==null)positions.set(i,k);
  }
  return w;
}
// All presentation transports validate the same revision-bound window
// directory before publishing any collection or ordinary slot.
export function checkedNativeDemandWindows(snapshot,contract,requested){
  if(snapshot?.schema!=="gs-code/native-application-demand-v1"||
    snapshot.contractHash!==contract.contractHash||snapshot.modelHash!==contract.modelHash||
    !Array.isArray(snapshot.windows))fail("invalid demand snapshot");
  const remote=nativePresentationDemandPlan(contract).remote,
    expected=requested===undefined?new Set(remote.keys()):new Set(requested),windows=new Map();
  for(const w of snapshot.windows){
    validateNativeCollectionWindow(w);
    if(!remote.has(w.id)||!expected.has(w.id)||windows.has(w.id))fail("invalid demand collection identity");
    windows.set(w.id,w);
  }
  if(windows.size!==expected.size)fail("incomplete demand snapshot");
  return windows;
}
export function createNativeViewportIndex({estimate=nativeViewportEstimate,gap=0,measurements=4096,sparse=false}={}){
  if(!integer(estimate)||!estimate||!integer(gap)||!integer(measurements))fail("invalid geometry");
  const stride=estimate+gap;
  if(!Number.isSafeInteger(stride))fail("invalid geometry");
  let keys=[],size=0,windowStart=0,positions=new Map(),heights=new Map(),tree=new Map();
  const at=i=>keys[i-windowStart],covers=(start,end)=>start>=windowStart&&end<=windowStart+keys.length||start===end;
  const slice=(start,end)=>{if(!covers(start,end))fail("unavailable membership window");return keys.slice(start-windowStart,end-windowStart);};
  const checked=n=>{if(!Number.isSafeInteger(n)||n<0)fail("logical extent exceeds exact coordinate range");return n;};
  // JS arrays have a 32-bit length; avoid signed 32-bit coercion of
  // Fenwick indices beyond 2^31.
  const lowbit=i=>i===2147483648?2147483648:(i&-i)>>>0;
  function delta(i,d){
    for(let j=i+1;j<=size;j+=lowbit(j)){
      const v=(tree.get(j)??0)+d;
      if(v)tree.set(j,v);else tree.delete(j);
    }
  }
  function offset(i){
    if(!integer(i)||i>size)fail("invalid ordinal");
    let v=i*stride;
    for(let j=i;j>0;j-=lowbit(j))v+=tree.get(j)??0;
    return checked(v);
  }
  const total=()=>size?offset(size)-gap:0;
  function locate(y){
    if(!size)return -1;
    if(!Number.isFinite(y))fail("invalid logical position");
    y=clamp(y,0,Math.max(0,total()-1));
    let i=0,sum=0,step=2**Math.floor(Math.log2(size));
    while(step>=1){
      const j=i+step;
      if(j<=size){
        const v=sum+step*stride+(tree.get(j)??0);
        if(v<=y){i=j;sum=v;}
      }
      step/=2;
    }
    return Math.min(i,size-1);
  }
  function anchor(y){
    const i=locate(y);return i<0?null:{key:at(i),index:i,within:Math.max(0,Math.floor(y)-offset(i))};
  }
  function anchored(a){
    if(!a||!size)return 0;
    const i=positions.get(a.key)??clamp(a.index,0,size-1);
    const extent=(heights.get(a.key??at(i))??estimate)+gap;
    return offset(i)+clamp(a.within,0,extent-1);
  }
  function replace(values){
    if(sparse)fail("expected sparse window");
    const next=nativeCollectionKeys(values);checked(next.length*stride);
    const pos=new Map();for(let i=0;i<next.length;i++)pos.set(next[i],i);
    const retired=keys.filter(k=>!pos.has(k));
    const retained=new Map();
    for(const [key,height] of heights)if(pos.has(key))retained.set(key,height);
    keys=next;size=keys.length;windowStart=0;positions=pos;heights=retained;tree=new Map();
    for(const [key,height] of heights)delta(positions.get(key),height-estimate);
    return {count:size,retired};
  }
  function replaceWindow(window,{reset=false}={}){
    if(!sparse)fail("expected complete membership");
    const w=validateNativeCollectionWindow(window);checked(w.length*stride);
    if(!reset&&size!==w.length&&size!==0)fail("membership length changed without a revision");
    const next=new Map(w.keys.map((key,i)=>[key,w.start+i]));
    for(const [key,i] of w.locations)if(i!==null)next.set(key,i);
    if(!reset){
      const start=Math.max(windowStart,w.start),end=Math.min(windowStart+keys.length,w.start+w.keys.length);
      for(let i=start;i<end;i++)if(at(i)!==w.keys[i-w.start])fail("overlapping membership changed without a revision");
      for(const [key,i] of w.locations)if(positions.has(key)&&positions.get(key)!==i)fail("tracked membership changed without a revision");
    }
    if(reset){heights.clear();tree.clear();}
    else for(const key of heights.keys()){
      const i=positions.get(key);
      if(next.has(key)&&next.get(key)!==i)fail("membership moved without a revision");
      if(i!==undefined)next.set(key,i);
    }
    size=w.length;keys=w.keys.slice();windowStart=w.start;positions=next;
    return {count:size,retired:w.locations.filter(([,i])=>i===null).map(([key])=>key)};
  }
  function measure(key,height){
    if(!integer(height)||height<1)fail("invalid measured height");
    const i=positions.get(key);
    if(i===undefined)return false;
    const old=heights.get(key)??estimate;
    if(old===height)return false;
    checked(total()+height-old);
    if(heights.has(key))heights.delete(key);
    if(height!==estimate&&measurements){
      heights.set(key,height);delta(i,height-old);
    }else if(old!==estimate)delta(i,estimate-old);
    while(heights.size>measurements){
      const [retired,h]=heights.entries().next().value;
      heights.delete(retired);delta(positions.get(retired),estimate-h);
    }
    return measurements>0;
  }
  function range(top,extent,overscan=extent){
    if(![top,extent,overscan].every(Number.isFinite)||extent<0||overscan<0)fail("invalid demand geometry");
    if(!size||!extent)return {start:0,end:0,keys:[]};
    top=clamp(top,0,Math.max(0,total()-extent));
    const start=locate(Math.max(0,top-overscan)),end=Math.min(size,locate(Math.max(0,top+extent+overscan-1))+1);
    return {start,end,keys:covers(start,end)?slice(start,end):[]};
  }
  return Object.freeze({
    replace,replaceWindow,covers,measure,offset,locate,anchor,anchored,range,total,
    available:()=>({start:windowStart,end:windowStart+keys.length}),
    clearMeasurements(){if(!heights.size)return false;heights.clear();tree.clear();return true;},
    count:()=>size,indexOf:key=>positions.get(key),has:key=>positions.has(key),at,slice,
    stats:()=>({keys:size,...(sparse?{residentKeys:keys.length,trackedKeys:positions.size}:{}),measured:heights.size,corrections:tree.size})
  });
}
// A physical scroll segment stays small even when the logical extent is
// hundreds of millions of pixels. Rebase away from segment edges while
// preserving the same logical coordinate. Global seeks address ordinals.
export function planNativeScrollSegment({total,extent,top,origin=0,capacity=1048576}){
  if(![total,extent,capacity].every(integer)||!extent||capacity<extent||!Number.isFinite(top)||!integer(origin))fail("invalid scroll segment");
  const height=Math.min(total,capacity),maxOrigin=Math.max(0,total-height);
  top=clamp(Math.floor(top),0,Math.max(0,total-extent));
  origin=clamp(origin,0,maxOrigin);
  const slack=Math.max(0,height-extent),margin=Math.floor(slack/4),local=top-origin;
  if(local<0||local>slack||(origin>0&&local<margin)||(origin<maxOrigin&&local>slack-margin))
    origin=clamp(top-Math.floor(slack/2),0,maxOrigin);
  return {origin,height,top,scrollTop:top-origin};
}
// Same materialization mechanism for scrolling and ordinal demand.
// Logical membership and currently mounted lifetimes are separate.
export function createNativeDemandProjection(template,{sparse=false}={}){
  const index=createNativeViewportIndex({estimate:template.estimate??nativeViewportEstimate,gap:template.gap??0,sparse});
  const mounted=createNativeKeyedProjection(template);
  return Object.freeze({
    index,
    replace:values=>index.replace(values),
    replaceWindow:(window,options)=>index.replaceWindow(window,options),
    demand(start,end){
      if(!integer(start)||!integer(end)||start>end||end>index.count())fail("invalid ordinal range");
      return mounted.reconcile(index.slice(start,end));
    },
    keys:mounted.keys,get:mounted.get,instances:mounted.instances
  });
}
