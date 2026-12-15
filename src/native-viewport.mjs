// Ordered semantic membership and sparse measured viewport geometry.
// No occurrence is materialized by this index. Default row extent is an
// estimate; exact measured deviations are kept in a bounded sparse Fenwick
// tree, so a seek never walks the preceding items.
import {nativeCollectionKeys,createNativeKeyedProjection} from "./native-keyed-presentation.mjs";
const fail=m=>{throw new Error("GS viewport "+m);};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export const nativeViewportEstimate=128;
export function createNativeViewportIndex({estimate=nativeViewportEstimate,gap=0,measurements=4096}={}){
  if(!integer(estimate)||!estimate||!integer(gap)||!integer(measurements))fail("invalid geometry");
  const stride=estimate+gap;
  if(!Number.isSafeInteger(stride))fail("invalid geometry");
  let keys=[],positions=new Map(),heights=new Map(),tree=new Map();
  const checked=n=>{if(!Number.isSafeInteger(n)||n<0)fail("logical extent exceeds exact coordinate range");return n;};
  // JS arrays have a 32-bit length; avoid signed 32-bit coercion of
  // Fenwick indices beyond 2^31.
  const lowbit=i=>i===2147483648?2147483648:(i&-i)>>>0;
  function delta(i,d){
    for(let j=i+1;j<=keys.length;j+=lowbit(j)){
      const v=(tree.get(j)??0)+d;
      if(v)tree.set(j,v);else tree.delete(j);
    }
  }
  function offset(i){
    if(!integer(i)||i>keys.length)fail("invalid ordinal");
    let v=i*stride;
    for(let j=i;j>0;j-=lowbit(j))v+=tree.get(j)??0;
    return checked(v);
  }
  const total=()=>keys.length?offset(keys.length)-gap:0;
  function locate(y){
    if(!keys.length)return -1;
    if(!Number.isFinite(y))fail("invalid logical position");
    y=clamp(y,0,Math.max(0,total()-1));
    let i=0,sum=0,step=2**Math.floor(Math.log2(keys.length));
    while(step>=1){
      const j=i+step;
      if(j<=keys.length){
        const v=sum+step*stride+(tree.get(j)??0);
        if(v<=y){i=j;sum=v;}
      }
      step/=2;
    }
    return Math.min(i,keys.length-1);
  }
  function anchor(y){
    const i=locate(y);return i<0?null:{key:keys[i],index:i,within:Math.max(0,Math.floor(y)-offset(i))};
  }
  function anchored(a){
    if(!a||!keys.length)return 0;
    const i=positions.get(a.key)??clamp(a.index,0,keys.length-1);
    const extent=(heights.get(keys[i])??estimate)+gap;
    return offset(i)+clamp(a.within,0,extent-1);
  }
  function replace(values){
    const next=nativeCollectionKeys(values);checked(next.length*stride);
    const pos=new Map();for(let i=0;i<next.length;i++)pos.set(next[i],i);
    const retired=keys.filter(k=>!pos.has(k));
    const retained=new Map();
    for(const [key,height] of heights)if(pos.has(key))retained.set(key,height);
    keys=next;positions=pos;heights=retained;tree=new Map();
    for(const [key,height] of heights)delta(positions.get(key),height-estimate);
    return {count:keys.length,retired};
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
    if(!keys.length||!extent)return {start:0,end:0,keys:[]};
    top=clamp(top,0,Math.max(0,total()-extent));
    const start=locate(Math.max(0,top-overscan)),end=Math.min(keys.length,locate(Math.max(0,top+extent+overscan-1))+1);
    return {start,end,keys:keys.slice(start,end)};
  }
  return Object.freeze({
    replace,measure,offset,locate,anchor,anchored,range,total,
    clearMeasurements(){if(!heights.size)return false;heights.clear();tree.clear();return true;},
    count:()=>keys.length,indexOf:key=>positions.get(key),has:key=>positions.has(key),at:i=>keys[i],
    slice:(start,end)=>keys.slice(start,end),
    stats:()=>({keys:keys.length,measured:heights.size,corrections:tree.size})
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
export function createNativeDemandProjection(template){
  const index=createNativeViewportIndex({estimate:template.estimate??nativeViewportEstimate,gap:template.gap??0});
  const mounted=createNativeKeyedProjection(template);
  return Object.freeze({
    index,
    replace:values=>index.replace(values),
    demand(start,end){
      if(!integer(start)||!integer(end)||start>end||end>index.count())fail("invalid ordinal range");
      return mounted.reconcile(index.slice(start,end));
    },
    keys:mounted.keys,get:mounted.get,instances:mounted.instances
  });
}
