// Exact observations of one immutable integer sequence. The interpreter
// owns when these operators are actually reached; this algebra owns only
// the facts needed to reuse their results. No old sequence is retained.
import {isNativeSequence,nativeSequenceAt} from "./native-persistent-sequence.mjs";

export function createNativeSequenceObservations({maxBytes=64*1024,valueBytes,onCollapse,onCheck}={}){
  const bytes=valueBytes??(value=>typeof value==="bigint"?32+Math.ceil(value.toString(16).length/2):8);
  function create(){return {whole:false,length:undefined,points:new Map(),bytes:96};}
  function whole(trace,collapsed=false){
    if(trace.whole)return;
    trace.whole=true;trace.length=undefined;trace.points.clear();trace.bytes=96;
    if(collapsed)onCollapse?.();
  }
  function point(trace,index,value){
    if(trace.whole||trace.points.has(index))return;
    const size=48+bytes(value);
    if(trace.bytes+size>(typeof maxBytes==="function"?maxBytes():maxBytes)){whole(trace,true);return;}
    trace.points.set(index,value);trace.bytes+=size;
  }
  function merge(target,source){
    if(!target||!source||target.whole)return;
    if(source.whole){whole(target);return;}
    if(source.length!==undefined)target.length=source.length;
    for(const [index,value] of source.points){
      point(target,index,value);
      if(target.whole)break;
    }
  }
  function valid(trace,sequence){
    if(trace.whole||!isNativeSequence(sequence))return false;
    if(trace.length!==undefined){
      onCheck?.();
      if(sequence.length!==trace.length)return false;
    }
    for(const [index,value] of trace.points){
      onCheck?.();
      if(nativeSequenceAt(sequence,index)!==value)return false;
    }
    return true;
  }
  function observe(trace,sequence,op,values){
    if(trace.whole)return;
    if(op==="ints_len"&&values[0]===sequence){trace.length=sequence.length;return;}
    if(op==="ints_get"&&values[0]===sequence){
      const index=Number(values[1]);
      // Outside the representable domain, fallback is independent of
      // every possible revision. Inside it, absence is an exact fact.
      if(Number.isSafeInteger(index)&&index>=0&&index<4294967295)
        point(trace,index,nativeSequenceAt(sequence,index));
      return;
    }
    if(values.includes(sequence))whole(trace);
  }
  return Object.freeze({create,whole,merge,valid,observe});
}
