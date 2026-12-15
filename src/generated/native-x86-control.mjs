// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="4b6c84f7bcce9cfe2ac6142bfddd5a774794fcb80903b0d958f755030f5523be";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function ints_get(values,index,fallback){
  // For compiler-owned host arrays, converting a valid index is exact.
  const i=Number(index);
  return i>=0&&i<values.length?values[i]:fallback;
}
function ints_len(values){return BigInt(values.length);}
function ints_set(values,index,value){
  if(index<0n||index>=BigInt(values.length))return values;
  const i=Number(index);
  if(values[i]===value)return values;
  const result=values.slice();result[i]=value;return Object.freeze(result);
}
function iterate(step,count,seed,...captures){
  let result=seed;
  for(let i=0n;i<count;i++)result=step(result,i,...captures);
  return result;
}
function f0(p0){
  return (((35n)*p0)+(64n));
}
function f1(ctx,p0){
  let cache=ctx.get("f1");if(!cache){cache=new Map();ctx.set("f1",cache);}
  const key=p0;if(cache.has(key))return cache.get(key);
  const value=((32n)+((3n)*p0));cache.set(key,value);return value;
}
function f2(ctx,p0){
  let cache=ctx.get("f2");if(!cache){cache=new Map();ctx.set("f2",cache);}
  const key=p0;if(cache.has(key))return cache.get(key);
  const value=(((2n)*p0)+(30n));cache.set(key,value);return value;
}
function f3(ctx,p0,p1,p2,p3){
  let cache=ctx.get("f3");if(!cache){cache=new Map();ctx.set("f3",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3)]);if(cache.has(key))return cache.get(key);
  const value=ints_get(p1,((ints_get(p0,(12n),(0n))+((11n)*(p2-(1n))))+p3),(-1n));cache.set(key,value);return value;
}
function f4(ctx,p0,p1){
  let cache=ctx.get("f4");if(!cache){cache=new Map();ctx.set("f4",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  const value=ints_get(p0,(((2n)*p1)+(30n)),(0n));cache.set(key,value);return value;
}
function f5(ctx,p0,p1){
  let cache=ctx.get("f5");if(!cache){cache=new Map();ctx.set("f5",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  const value=ints_get(p0,(((2n)*p1)+(31n)),(0n));cache.set(key,value);return value;
}
function f6(ctx,p0,p1){
  let cache=ctx.get("f6");if(!cache){cache=new Map();ctx.set("f6",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(ints_set(p0,(0n),(2n)),(10n),p1);cache.set(key,value);return value;
}
function f7(p0,p1){
  return ints_set(p0,p1,(0n));
}
function f8(p0){
  return ((((((p0===(7n))||(p0===(6n)))||(p0===(2n)))||(p0===(1n)))||(p0===(8n)))||(p0===(9n)));
}
function f9(ctx,p0){
  let cache=ctx.get("f9");if(!cache){cache=new Map();ctx.set("f9",cache);}
  const key=p0;if(cache.has(key))return cache.get(key);
  const value=(((p0===(1n))||(p0===(2n)))?(0n):((p0===(6n))?(1n):(((p0>=(3n))&&(p0<=(5n)))?(2n):(-1n))));cache.set(key,value);return value;
}
function f10(ctx,p0,p1,p2){
  let cache=ctx.get("f10");if(!cache){cache=new Map();ctx.set("f10",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(p0,f2(ctx,p1),p2);cache.set(key,value);return value;
}
function f11(ctx,p0,p1,p2){
  let cache=ctx.get("f11");if(!cache){cache=new Map();ctx.set("f11",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(p0,(f2(ctx,p1)+(1n)),p2);cache.set(key,value);return value;
}
function f12(ctx,p0,p1,p2){
  return ((f8(p2)&&(ints_get(p0,((16n)+p2),(0n))===(0n)))?ints_set(f11(ctx,p0,p1,(p2+(1n))),((16n)+p2),p1):f6(ctx,p0,p1));
}
function f13(ctx,p0,p1,p2){
  return ((ints_get(p0,(0n),(2n))!==(0n))?p0:((f3(ctx,p0,p2,(p1+(1n)),(0n))===(1n))?f12(ctx,p0,(p1+(1n)),f3(ctx,p0,p2,(p1+(1n)),(1n))):((((f9(ctx,f3(ctx,p0,p2,(p1+(1n)),(0n)))<(0n))||((f9(ctx,f3(ctx,p0,p2,(p1+(1n)),(0n)))>(0n))&&((f3(ctx,p0,p2,(p1+(1n)),(1n))<(1n))||(f3(ctx,p0,p2,(p1+(1n)),(1n))>=(p1+(1n))))))||((f9(ctx,f3(ctx,p0,p2,(p1+(1n)),(0n)))===(2n))&&((f3(ctx,p0,p2,(p1+(1n)),(2n))<(1n))||(f3(ctx,p0,p2,(p1+(1n)),(2n))>=(p1+(1n))))))?f6(ctx,p0,(p1+(1n))):((f9(ctx,f3(ctx,p0,p2,(p1+(1n)),(0n)))===(2n))?f10(ctx,f10(ctx,p0,f3(ctx,p0,p2,(p1+(1n)),(1n)),(p1+(1n))),f3(ctx,p0,p2,(p1+(1n)),(2n)),(p1+(1n))):((f9(ctx,f3(ctx,p0,p2,(p1+(1n)),(0n)))===(1n))?f10(ctx,p0,f3(ctx,p0,p2,(p1+(1n)),(1n)),(p1+(1n))):p0)))));
}
function f14(ctx,p0,p1){
  let cache=ctx.get("f14");if(!cache){cache=new Map();ctx.set("f14",cache);}
  const key=String(p0)+","+String(p1);if(cache.has(key))return cache.get(key);
  const value=(((72n)+((p0>=(8n))?(4n):(0n)))+((p1>=(8n))?(1n):(0n)));cache.set(key,value);return value;
}
function f15(ctx,p0){
  let cache=ctx.get("f15");if(!cache){cache=new Map();ctx.set("f15",cache);}
  const key=p0;if(cache.has(key))return cache.get(key);
  const value=((p0>=(8n))?(p0-(8n)):p0);cache.set(key,value);return value;
}
function f16(ctx,p0,p1){
  let cache=ctx.get("f16");if(!cache){cache=new Map();ctx.set("f16",cache);}
  const key=String(p0)+","+String(p1);if(cache.has(key))return cache.get(key);
  const value=(((192n)+((8n)*((p0>=(8n))?(p0-(8n)):p0)))+((p1>=(8n))?(p1-(8n)):p1));cache.set(key,value);return value;
}
function f17(ctx,p0,p1){
  let cache=ctx.get("f17");if(!cache){cache=new Map();ctx.set("f17",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(p0,p1,(ints_get(p0,p1,(0n))+(1n)));cache.set(key,value);return value;
}
function f18(ctx,p0,p1){
  let cache=ctx.get("f18");if(!cache){cache=new Map();ctx.set("f18",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  const value=((ints_get(p0,(0n),(2n))!==(0n))?p0:(((((ints_get(p0,(1n),(-1n))<(0n))||(ints_get(p0,(1n),(-1n))>=ints_len(p0)))||(p1<(0n)))||(p1>(255n)))?f6(ctx,p0,(0n)):ints_set(ints_set(p0,ints_get(p0,(1n),(-1n)),p1),(1n),(ints_get(p0,(1n),(-1n))+(1n)))));cache.set(key,value);return value;
}
function f19(ctx,p0,p1,p2){
  let cache=ctx.get("f19");if(!cache){cache=new Map();ctx.set("f19",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=f18(ctx,f18(ctx,p0,p1),p2);cache.set(key,value);return value;
}
function f20(ctx,p0,p1,p2,p3){
  let cache=ctx.get("f20");if(!cache){cache=new Map();ctx.set("f20",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3)]);if(cache.has(key))return cache.get(key);
  const value=f18(ctx,f19(ctx,p0,p1,p2),p3);cache.set(key,value);return value;
}
function f21(ctx,p0,p1,p2,p3,p4){
  let cache=ctx.get("f21");if(!cache){cache=new Map();ctx.set("f21",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3),String(p4)]);if(cache.has(key))return cache.get(key);
  const value=f18(ctx,f20(ctx,p0,p1,p2,p3),p4);cache.set(key,value);return value;
}
function f22(ctx,p0,p1){
  let cache=ctx.get("f22");if(!cache){cache=new Map();ctx.set("f22",cache);}
  const key=String(p0)+","+String(p1);if(cache.has(key))return cache.get(key);
  const value=(((((((((p0>=((128n)*p1))?(128n):(0n))+(((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n)))+((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n)))+(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n)))+((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))-((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n))*p1))>=((8n)*p1))?(8n):(0n)))+(((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))-((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n))*p1))-(((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))-((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n))*p1))>=((8n)*p1))?(8n):(0n))*p1))>=((4n)*p1))?(4n):(0n)))+((((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))-((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n))*p1))-(((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))-((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n))*p1))>=((8n)*p1))?(8n):(0n))*p1))-((((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))-((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n))*p1))-(((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))-((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n))*p1))>=((8n)*p1))?(8n):(0n))*p1))>=((4n)*p1))?(4n):(0n))*p1))>=((2n)*p1))?(2n):(0n)))+(((((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))-((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n))*p1))-(((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))-((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n))*p1))>=((8n)*p1))?(8n):(0n))*p1))-((((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))-((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n))*p1))-(((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))-((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n))*p1))>=((8n)*p1))?(8n):(0n))*p1))>=((4n)*p1))?(4n):(0n))*p1))-(((((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))-((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n))*p1))-(((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))-((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n))*p1))>=((8n)*p1))?(8n):(0n))*p1))-((((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))-((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n))*p1))-(((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))-((((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))-(((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))-((((p0-(((p0>=((128n)*p1))?(128n):(0n))*p1))>=((64n)*p1))?(64n):(0n))*p1))>=((32n)*p1))?(32n):(0n))*p1))>=((16n)*p1))?(16n):(0n))*p1))>=((8n)*p1))?(8n):(0n))*p1))>=((4n)*p1))?(4n):(0n))*p1))>=((2n)*p1))?(2n):(0n))*p1))>=p1)?(1n):(0n)));cache.set(key,value);return value;
}
function f23(ctx,p0,p1){
  let cache=ctx.get("f23");if(!cache){cache=new Map();ctx.set("f23",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  let s0;
  const value=f21(ctx,p0,(((p1-((s0??=f22(ctx,p1,(16777216n)))*(16777216n)))-(f22(ctx,(p1-((s0??=f22(ctx,p1,(16777216n)))*(16777216n))),(65536n))*(65536n)))-(f22(ctx,((p1-((s0??=f22(ctx,p1,(16777216n)))*(16777216n)))-(f22(ctx,(p1-((s0??=f22(ctx,p1,(16777216n)))*(16777216n))),(65536n))*(65536n))),(256n))*(256n))),f22(ctx,((p1-((s0??=f22(ctx,p1,(16777216n)))*(16777216n)))-(f22(ctx,(p1-((s0??=f22(ctx,p1,(16777216n)))*(16777216n))),(65536n))*(65536n))),(256n)),f22(ctx,(p1-((s0??=f22(ctx,p1,(16777216n)))*(16777216n))),(65536n)),(s0??=f22(ctx,p1,(16777216n))));cache.set(key,value);return value;
}
function f24(ctx,p0,p1,p2){
  let cache=ctx.get("f24");if(!cache){cache=new Map();ctx.set("f24",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=((p1===p2)?p0:f17(ctx,f20(ctx,p0,f14(ctx,p2,p1),(137n),f16(ctx,p2,p1)),(5n)));cache.set(key,value);return value;
}
function f25(ctx,p0,p1,p2,p3){
  let cache=ctx.get("f25");if(!cache){cache=new Map();ctx.set("f25",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3)]);if(cache.has(key))return cache.get(key);
  let s0,s1;
  const value=f17(ctx,f17(ctx,((((8n)*(p3-(1n)))===(0n))?f21(ctx,p0,(s0??=f14(ctx,p2,(0n))),(p1?(139n):(137n)),(((8n)*(s1??=f15(ctx,p2)))+(4n)),(36n)):((((8n)*(p3-(1n)))<=(127n))?f18(ctx,f21(ctx,p0,(s0??=f14(ctx,p2,(0n))),(p1?(139n):(137n)),((64n)+(((8n)*(s1??=f15(ctx,p2)))+(4n))),(36n)),((8n)*(p3-(1n)))):f23(ctx,f21(ctx,p0,(s0??=f14(ctx,p2,(0n))),(p1?(139n):(137n)),((128n)+(((8n)*(s1??=f15(ctx,p2)))+(4n))),(36n)),((8n)*(p3-(1n)))))),(5n)),(p1?(7n):(6n)));cache.set(key,value);return value;
}
function f26(ctx,p0,p1,p2){
  let cache=ctx.get("f26");if(!cache){cache=new Map();ctx.set("f26",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=((p2>(0n))?f24(ctx,p0,p1,(p2-(1n))):((p2<(0n))?f25(ctx,p0,true,p1,(-p2)):f6(ctx,p0,(0n))));cache.set(key,value);return value;
}
function f27(ctx,p0,p1,p2,p3){
  return f17(ctx,((p1===(6n))?f20(ctx,p0,f14(ctx,(0n),p2),(247n),f16(ctx,(3n),p2)):((p1===(5n))?f21(ctx,p0,f14(ctx,p2,p3),(15n),(175n),f16(ctx,p2,p3)):f20(ctx,p0,f14(ctx,p3,p2),((p1===(3n))?(1n):(41n)),f16(ctx,p3,p2)))),(5n));
}
function f28(ctx,p0,p1,p2,p3){
  return f18(ctx,p0,f3(ctx,p0,p2,p3,((3n)+p1)));
}
function f29(ctx,p0,p1,p2,p3){
  return f17(ctx,iterate((...xs)=>f28(ctx,...xs),(8n),f19(ctx,p0,f14(ctx,(0n),p3),((184n)+f15(ctx,p3))),p1,p2),(5n));
}
function f30(ctx,p0,p1,p2,p3){
  let cache=ctx.get("f30");if(!cache){cache=new Map();ctx.set("f30",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3)]);if(cache.has(key))return cache.get(key);
  let s0;
  const value=((f4(ctx,p0,p2)!==p3)?p0:(((s0??=f5(ctx,p0,p2))>(0n))?ints_set(p0,((15n)+(s0??=f5(ctx,p0,p2))),(0n)):(((s0??=f5(ctx,p0,p2))<(0n))?ints_set(ints_set(p0,((((32n)+((2n)*p1))-(s0??=f5(ctx,p0,p2)))-(1n)),ints_get(p0,(4n),(0n))),(4n),(-(s0??=f5(ctx,p0,p2)))):f6(ctx,p0,p2))));cache.set(key,value);return value;
}
function f31(ctx,p0,p1,p2){
  let cache=ctx.get("f31");if(!cache){cache=new Map();ctx.set("f31",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=(((((p1>(0n))&&(p1!==p2))&&(p1<=(11n)))&&(ints_get(p0,((16n)+p1),(0n))===(0n)))?p1:((((7n)!==p2)&&(ints_get(p0,(23n),(0n))===(0n)))?(7n):((((6n)!==p2)&&(ints_get(p0,(22n),(0n))===(0n)))?(6n):((((2n)!==p2)&&(ints_get(p0,(18n),(0n))===(0n)))?(2n):((((1n)!==p2)&&(ints_get(p0,(17n),(0n))===(0n)))?(1n):((((8n)!==p2)&&(ints_get(p0,(24n),(0n))===(0n)))?(8n):((((9n)!==p2)&&(ints_get(p0,(25n),(0n))===(0n)))?(9n):((((11n)!==p2)&&(ints_get(p0,(27n),(0n))===(0n)))?(11n):(0n)))))))));cache.set(key,value);return value;
}
function f32(ctx,p0,p1,p2,p3){
  return (((((ints_get(p0,(4n),(0n))>(0n))?ints_get(p0,(4n),(0n)):(ints_get(p0,(2n),(0n))+(1n)))<(1n))||(((ints_get(p0,(4n),(0n))>(0n))?ints_get(p0,(4n),(0n)):(ints_get(p0,(2n),(0n))+(1n)))>p1))?f6(ctx,p0,p2):f11(ctx,f25(ctx,ints_set(ints_set(ints_set(p0,(4n),((ints_get(p0,(4n),(0n))>(0n))?ints_get(p0,((((32n)+((2n)*p1))+ints_get(p0,(4n),(0n)))-(1n)),(0n)):(0n))),(2n),((ints_get(p0,(4n),(0n))>(0n))?ints_get(p0,(2n),(0n)):((ints_get(p0,(4n),(0n))>(0n))?ints_get(p0,(4n),(0n)):(ints_get(p0,(2n),(0n))+(1n))))),(3n),((((8n)*((ints_get(p0,(4n),(0n))>(0n))?ints_get(p0,(4n),(0n)):(ints_get(p0,(2n),(0n))+(1n))))>ints_get(p0,(3n),(0n)))?(ints_get(p0,(3n),(0n))+(16n)):ints_get(p0,(3n),(0n)))),false,p3,((ints_get(p0,(4n),(0n))>(0n))?ints_get(p0,(4n),(0n)):(ints_get(p0,(2n),(0n))+(1n)))),p2,(-((ints_get(p0,(4n),(0n))>(0n))?ints_get(p0,(4n),(0n)):(ints_get(p0,(2n),(0n))+(1n))))));
}
function f33(ctx,p0,p1,p2,p3){
  return ((p2===p1)?p0:((p3>(0n))?f11(ctx,ints_set(p0,((16n)+p3),p2),p2,(p3+(1n))):f32(ctx,p0,p1,p2,p3)));
}
function f34(ctx,p0,p1,p2,p3,p4,p5,p6,p7,p8,p9){
  return f33(ctx,((p4===(2n))?f29(ctx,p0,p1,p3,((p3===p2)?(0n):f31(ctx,p0,(p8-(1n)),((((p7===(2n))&&(p5!==p6))&&(p9>(0n)))?(p9-(1n)):(-1n))))):f27(ctx,((((p7===(2n))&&(p5!==p6))&&(p9<(0n)))?f26(ctx,f26(ctx,p0,((p3===p2)?(0n):f31(ctx,p0,(p8-(1n)),(-1n))),p8),(10n),p9):f26(ctx,p0,((p3===p2)?(0n):f31(ctx,p0,(p8-(1n)),((((p7===(2n))&&(p5!==p6))&&(p9>(0n)))?(p9-(1n)):(-1n)))),p8)),p4,((p3===p2)?(0n):f31(ctx,p0,(p8-(1n)),((((p7===(2n))&&(p5!==p6))&&(p9>(0n)))?(p9-(1n)):(-1n)))),(((p7===(2n))&&(p5===p6))?((p3===p2)?(0n):f31(ctx,p0,(p8-(1n)),(-1n))):((p9>(0n))?(p9-(1n)):(10n))))),p2,p3,((p3===p2)?(0n):f31(ctx,p0,(p8-(1n)),((((p7===(2n))&&(p5!==p6))&&(p9>(0n)))?(p9-(1n)):(-1n)))));
}
function f35(ctx,p0,p1,p2,p3,p4,p5,p6,p7){
  let s0;
  return f34(ctx,((p7===(0n))?p0:(((p7===(1n))||(p5===p6))?(s0??=f30(ctx,p0,p2,p5,p3)):f30(ctx,(s0??=f30(ctx,p0,p2,p5,p3)),p2,p6,p3))),p1,p2,p3,p4,p5,p6,p7,((p7>(0n))?f5(ctx,p0,p5):(0n)),((p7===(2n))?f5(ctx,p0,p6):(0n)));
}
function f36(ctx,p0,p1,p2,p3,p4){
  return f35(ctx,p0,p1,p2,p3,p4,f3(ctx,p0,p1,p3,(1n)),f3(ctx,p0,p1,p3,(2n)),f9(ctx,p4));
}
function f37(ctx,p0,p1,p2,p3){
  return ((ints_get(p0,(0n),(2n))!==(0n))?p0:((f4(ctx,p0,(p1+(1n)))===(0n))?f6(ctx,p0,(p1+(1n))):((f3(ctx,p0,p2,(p1+(1n)),(0n))===(1n))?(((p1+(1n))===p3)?f26(ctx,p0,(0n),f5(ctx,p0,(p1+(1n)))):p0):f36(ctx,p0,p2,p3,(p1+(1n)),f3(ctx,p0,p2,(p1+(1n)),(0n))))));
}
function f38(ctx,p0,p1,p2){
  let cache=ctx.get("f38");if(!cache){cache=new Map();ctx.set("f38",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=((p1===(0n))?p0:f17(ctx,((p1<=(127n))?f21(ctx,p0,(72n),(131n),(p2?(196n):(236n)),p1):f23(ctx,f20(ctx,p0,(72n),(129n),(p2?(196n):(236n))),p1)),(5n)));cache.set(key,value);return value;
}
function f39(ctx,p0,p1,p2){
  let cache=ctx.get("f39");if(!cache){cache=new Map();ctx.set("f39",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=((ints_get(p0,(0n),(2n))!==(0n))?p0:ints_set(ints_set(ints_set(ints_set(p0,(0n),(1n)),(1n),p2),(8n),p1),(9n),(p2-p1)));cache.set(key,value);return value;
}
function f40(ctx,p0,p1){
  return f39(ctx,f38(ctx,ints_set(p0,(1n),(ints_get(p0,(11n),(0n))+((ints_get(p0,(3n),(0n))===(0n))?(7n):((ints_get(p0,(3n),(0n))<=(127n))?(3n):(0n))))),ints_get(p0,(3n),(0n)),false),(ints_get(p0,(11n),(0n))+((ints_get(p0,(3n),(0n))===(0n))?(7n):((ints_get(p0,(3n),(0n))<=(127n))?(3n):(0n)))),ints_get(p0,(1n),(0n)));
}
function f41(ctx,p0,p1){
  return f40(ctx,f17(ctx,f18(ctx,f38(ctx,p0,ints_get(p0,(3n),(0n)),true),(195n)),(5n)),p1);
}
function f42(ctx,p0,p1,p2,p3,p4){
  let cache=ctx.get("f42");if(!cache){cache=new Map();ctx.set("f42",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3),String(p4)]);if(cache.has(key))return cache.get(key);
  let s0;
  const value=((((((p2<(1n))||(p4<(0n)))||((p4+((11n)*p2))>ints_len(p1)))||(p3<(s0??=f1(ctx,p2))))||(ints_len(p0)<((p3+((32n)*p2))+(32n))))?f6(ctx,p0,(0n)):f41(ctx,iterate((...xs)=>f37(ctx,...xs),p2,f10(ctx,iterate((...xs)=>f13(ctx,...xs),p2,ints_set(ints_set(ints_set(((q0,q1)=>{if(q0<=0n)return q1;const r=q1.slice();for(let i=0n;i<q0;i++){const at=i,item=(0n);if(at>=0n&&at<BigInt(r.length))r[Number(at)]=item;}return Object.freeze(r);})((s0??=f1(ctx,p2)),p0),(1n),(p3+(7n))),(11n),p3),(12n),p4),p1),p2,(p2+(1n))),p1,p2),p2));cache.set(key,value);return value;
}
function f43(ctx,p0,p1,p2,p3){
  return ((ints_len(p1)!==((11n)*p2))?f6(ctx,p0,(0n)):f42(ctx,p0,p1,p2,p3,(0n)));
}
function f44(ctx,p0,p1,p2){
  return f43(ctx,p0,p1,p2,f1(ctx,p2));
}
function f45(ctx,p0,p1,p2){
  return f18(ctx,p0,ints_get(p2,p1,(-1n)));
}
function f46(ctx,p0,p1,p2){
  return f39(ctx,f21(ctx,f23(ctx,f21(ctx,f23(ctx,ints_set(p0,(1n),(p1+(96n))),(p2-p1)),(0n),(0n),(0n),(0n)),(p2-p1)),(0n),(0n),(0n),(0n)),p1,p2);
}
function f47(ctx,p0,p1){
  return ((ints_get(p0,(0n),(2n))!==(1n))?p0:((((ints_len(p1)<(176n))||((ints_get(p0,(8n),(0n))-ints_len(p1))<(0n)))||((ints_get(p0,(8n),(0n))+ints_get(p0,(9n),(0n)))>ints_len(p0)))?f6(ctx,p0,(0n)):f46(ctx,iterate((...xs)=>f45(ctx,...xs),ints_len(p1),ints_set(ints_set(p0,(0n),(0n)),(1n),(ints_get(p0,(8n),(0n))-ints_len(p1))),p1),(ints_get(p0,(8n),(0n))-ints_len(p1)),(ints_get(p0,(8n),(0n))+ints_get(p0,(9n),(0n))))));
}
function f48(ctx,p0,p1,p2,p3){
  return f47(ctx,f43(ctx,p0,p1,p3,(f1(ctx,p3)+ints_len(p2))),p2);
}
function f50(ctx,p0,p1){
  let cache=ctx.get("f50");if(!cache){cache=new Map();ctx.set("f50",cache);}
  const key=String(p0)+","+String(p1);if(cache.has(key))return cache.get(key);
  const value=(((34n)+((3n)*p1))+p0);cache.set(key,value);return value;
}
function f51(ctx,p0,p1){
  let cache=ctx.get("f51");if(!cache){cache=new Map();ctx.set("f51",cache);}
  const key=String(p0)+","+String(p1);if(cache.has(key))return cache.get(key);
  const value=(((66n)+((35n)*p1))+p0);cache.set(key,value);return value;
}
function f52(ctx,p0,p1,p2){
  let cache=ctx.get("f52");if(!cache){cache=new Map();ctx.set("f52",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=ints_get(p0,(((8n)*(p1-(1n)))+p2),(-1n));cache.set(key,value);return value;
}
function f53(ctx,p0,p1,p2){
  let cache=ctx.get("f53");if(!cache){cache=new Map();ctx.set("f53",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=ints_get(p0,((p1+(1n))+p2),(-1n));cache.set(key,value);return value;
}
function f54(ctx,p0,p1,p2){
  return f18(ctx,p0,ints_get(p0,(p2+p1),(-1n)));
}
function f55(ctx,p0,p1,p2,p3){
  return f18(ctx,p0,ints_get(p2,(p3+p1),(-1n)));
}
function f56(ctx,p0,p1,p2,p3){
  let cache=ctx.get("f56");if(!cache){cache=new Map();ctx.set("f56",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3)]);if(cache.has(key))return cache.get(key);
  const value=iterate((...xs)=>f55(ctx,...xs),(8n),f19(ctx,p0,f14(ctx,(0n),p2),((184n)+f15(ctx,p2))),p1,p3);cache.set(key,value);return value;
}
function f57(ctx,p0,p1,p2){
  let cache=ctx.get("f57");if(!cache){cache=new Map();ctx.set("f57",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=f20(ctx,p0,f14(ctx,p2,p1),(57n),f16(ctx,p2,p1));cache.set(key,value);return value;
}
function f58(ctx,p0,p1){
  let cache=ctx.get("f58");if(!cache){cache=new Map();ctx.set("f58",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  const value=(((((ints_get(p0,(p1+(4n)),(-1n))===((ints_get(p0,(p1+(3n)),(-1n))>=(128n))?(255n):(0n)))&&(ints_get(p0,(p1+(5n)),(-1n))===((ints_get(p0,(p1+(3n)),(-1n))>=(128n))?(255n):(0n))))&&(ints_get(p0,(p1+(6n)),(-1n))===((ints_get(p0,(p1+(3n)),(-1n))>=(128n))?(255n):(0n))))&&(ints_get(p0,(p1+(7n)),(-1n))===((ints_get(p0,(p1+(3n)),(-1n))>=(128n))?(255n):(0n))))?((((ints_get(p0,(p1+(1n)),(-1n))===((ints_get(p0,p1,(-1n))>=(128n))?(255n):(0n)))&&(ints_get(p0,(p1+(2n)),(-1n))===((ints_get(p0,p1,(-1n))>=(128n))?(255n):(0n))))&&(ints_get(p0,(p1+(3n)),(-1n))===((ints_get(p0,p1,(-1n))>=(128n))?(255n):(0n))))?(1n):(4n)):(8n));cache.set(key,value);return value;
}
function f59(ctx,p0,p1,p2,p3,p4){
  return ((p4===(8n))?f57(ctx,f56(ctx,p0,p1,(11n),p3),p2,(11n)):iterate((...xs)=>f55(ctx,...xs),p4,f20(ctx,p0,f14(ctx,(0n),p2),((p4===(1n))?(131n):(129n)),((248n)+f15(ctx,p2))),p1,p3));
}
function f60(ctx,p0,p1,p2,p3){
  return f57(ctx,f56(ctx,f20(ctx,f56(ctx,f24(ctx,p0,(0n),p2),p1,(11n),p3),(76n),(33n),(216n)),p1,(11n),(p3+(8n))),(0n),(11n));
}
function f61(ctx,p0,p1,p2,p3){
  return f57(ctx,f56(ctx,f21(ctx,f56(ctx,f20(ctx,f56(ctx,f24(ctx,p0,(0n),p2),p1,(11n),p3),(76n),(1n),(216n)),p1,(11n),(p3+(8n))),(73n),(15n),(175n),(195n)),p1,(11n),(p3+(16n))),(0n),(11n));
}
function f62(ctx,p0,p1,p2,p3){
  return iterate((...xs)=>f55(ctx,...xs),(4n),f20(ctx,p0,f14(ctx,(0n),p2),(247n),((192n)+f15(ctx,p2))),p1,p3);
}
function f63(p0){
  return ((p0===(0n))?(7n):((p0===(1n))?(6n):((p0===(2n))?(2n):((p0===(3n))?(1n):((p0===(4n))?(8n):(9n))))));
}
function f64(ctx,p0){
  let cache=ctx.get("f64");if(!cache){cache=new Map();ctx.set("f64",cache);}
  const key=p0;if(cache.has(key))return cache.get(key);
  const value=((p0===(0n))?(0n):((p0<=(2n))?(16n):((p0<=(4n))?(32n):(48n))));cache.set(key,value);return value;
}
function f65(ctx,p0,p1,p2){
  let s0;
  return f18(ctx,f21(ctx,p0,f14(ctx,(s0??=f63(p1)),(4n)),(p2?(139n):(137n)),((68n)+((8n)*f15(ctx,(s0??=f63(p1))))),(36n)),((8n)*p1));
}
function f66(ctx,p0,p1,p2,p3){
  return f18(ctx,iterate((...xs)=>f65(ctx,...xs),p3,f21(ctx,iterate((...xs)=>f54(ctx,...xs),(p2-(1n)),iterate((...xs)=>f65(ctx,...xs),p3,f21(ctx,p0,(72n),(131n),(236n),f64(ctx,p3)),false),p1),(72n),(131n),(248n),(0n)),true),(72n));
}
function f67(ctx,p0,p1,p2,p3){
  return f21(ctx,f66(ctx,p0,p1,p2,p3),(141n),(100n),(36n),f64(ctx,p3));
}
function f68(ctx,p0,p1,p2,p3){
  return ((p3===(0n))?iterate((...xs)=>f54(ctx,...xs),p2,p0,p1):f18(ctx,f21(ctx,iterate((...xs)=>f54(ctx,...xs),(p2-(1n)),p0,p1),(72n),(193n),(248n),p3),(195n)));
}
function f69(ctx,p0,p1,p2,p3,p4){
  let cache=ctx.get("f69");if(!cache){cache=new Map();ctx.set("f69",cache);}
  const key=String(p0)+","+String(p1)+","+String(p2)+","+String(p3)+","+String(p4);if(cache.has(key))return cache.get(key);
  const value=((p0===(0n))?(p1+((p4>(0n))?(4n):(0n))):((p0===(1n))?((p1+(12n))+((10n)*p2)):((p0===(2n))?(3n):((p0===(3n))?((p3===(8n))?(13n):((3n)+p3)):((p0===(4n))?(29n):((p0===(5n))?(43n):(7n)))))));cache.set(key,value);return value;
}
function f70(ctx,p0,p1,p2,p3,p4,p5,p6,p7,p8,p9,p10){
  return ((p2===(0n))?f68(ctx,p0,p3,p4,p10):((p2===(1n))?f67(ctx,p0,p3,p4,p5):((p2===(2n))?f57(ctx,p0,p6,p7):((p2===(3n))?f59(ctx,p0,p1,p6,p8,p9):((p2===(4n))?f60(ctx,p0,p1,p6,p8):((p2===(5n))?f61(ctx,p0,p1,p6,p8):f62(ctx,p0,p1,p6,p8)))))));
}
function f71(ctx,p0,p1){
  return ((p1<=(127n))?f19(ctx,p0,(235n),p1):f23(ctx,f18(ctx,p0,(233n)),p1));
}
function f72(ctx,p0,p1,p2){
  return ((p2<=(127n))?f19(ctx,p0,(p1-(16n)),p2):f23(ctx,f19(ctx,p0,(15n),p1),p2));
}
function f73(ctx,p0,p1,p2,p3,p4,p5){
  let s0;
  return ((p1===(0n))?p0:((p4===(0n))?(s0??=f72(ctx,p0,p2,p3)):f71(ctx,(s0??=f72(ctx,p0,p2,p3)),p5)));
}
function f74(ctx,p0,p1,p2,p3,p4){
  return (((ints_get(p0,(0n),(2n))!==(0n))||(ints_get(p0,(1n),(-1n))!==p4))?f6(ctx,p0,p2):ints_set(ints_set(p0,p1,p3),((p1+(1n))+p2),p3));
}
function f75(ctx,p0,p1,p2,p3,p4,p5,p6,p7,p8,p9,p10,p11,p12,p13,p14,p15,p16){
  return f74(ctx,f73(ctx,f70(ctx,ints_set(ints_set(p0,(0n),(0n)),(1n),p11),p1,p4,p5,p6,p7,p8,p9,p10,((p4===(3n))?f58(ctx,p1,p10):(0n)),((p4===(0n))?p13:(0n))),p4,p13,p14,p15,p16),p2,p3,p11,p12);
}
function f76(ctx,p0,p1,p2,p3,p4,p5,p6,p7,p8,p9,p10,p11,p12){
  let s0;
  return (((((p9>ints_len(p0))||((((p9-f69(ctx,p4,p6,p7,((p4===(3n))?f58(ctx,p1,(s0??=f52(ctx,p1,p3,(6n)))):(0n)),((p4===(0n))?p12:(0n))))-((((p4===(0n))||(p11===p9))||((p10===p9)&&true))?(0n):(((p11-p9)<=(127n))?(2n):(5n))))-((p4===(0n))?(0n):(((((((p10===p9)&&(!(p11===p9)))?p11:p10)-p9)+(((p11===p9)||((p10===p9)&&true))?(0n):(((p11-p9)<=(127n))?(2n):(5n))))<=(127n))?(2n):(6n))))<p8))||((((p9-f69(ctx,p4,p6,p7,((p4===(3n))?f58(ctx,p1,(s0??=f52(ctx,p1,p3,(6n)))):(0n)),((p4===(0n))?p12:(0n))))-((((p4===(0n))||(p11===p9))||((p10===p9)&&true))?(0n):(((p11-p9)<=(127n))?(2n):(5n))))-((p4===(0n))?(0n):(((((((p10===p9)&&(!(p11===p9)))?p11:p10)-p9)+(((p11===p9)||((p10===p9)&&true))?(0n):(((p11-p9)<=(127n))?(2n):(5n))))<=(127n))?(2n):(6n))))>=p9))||((p4!==(0n))&&((((((p10<p9)||(p11<p9))||(p10>=ints_len(p0)))||(p11>=ints_len(p0)))||((((((p10===p9)&&(!(p11===p9)))?p11:p10)-p9)+(((p11===p9)||((p10===p9)&&(!((p4!==(0n))&&(p11===p9)))))?(0n):((((p4===(0n))?(0n):(p11-p9))<=(127n))?(2n):(5n))))>(65536n)))||(((p4===(0n))?(0n):(p11-p9))>(65536n)))))?f6(ctx,p0,p3):f75(ctx,p0,p1,p2,p3,p4,p5,p6,p7,f52(ctx,p1,p3,(4n)),f52(ctx,p1,p3,(5n)),(s0??=f52(ctx,p1,p3,(6n))),(((p9-f69(ctx,p4,p6,p7,((p4===(3n))?f58(ctx,p1,(s0??=f52(ctx,p1,p3,(6n)))):(0n)),((p4===(0n))?p12:(0n))))-((((p4===(0n))||(p11===p9))||((p10===p9)&&true))?(0n):(((p11-p9)<=(127n))?(2n):(5n))))-((p4===(0n))?(0n):(((((((p10===p9)&&(!(p11===p9)))?p11:p10)-p9)+(((p11===p9)||((p10===p9)&&true))?(0n):(((p11-p9)<=(127n))?(2n):(5n))))<=(127n))?(2n):(6n)))),p9,(p12+((((p4!==(0n))&&(p10===p9))&&(!(p11===p9)))?(1n):(0n))),((p4===(0n))?(0n):(((((p10===p9)&&(!(p11===p9)))?p11:p10)-p9)+(((p11===p9)||((p10===p9)&&true))?(0n):(((p11-p9)<=(127n))?(2n):(5n))))),((((p4===(0n))||(p11===p9))||((p10===p9)&&true))?(0n):(((p11-p9)<=(127n))?(2n):(5n))),((p4===(0n))?(0n):(p11-p9))));
}
function f77(ctx,p0,p1,p2,p3,p4,p5,p6,p7){
  let s0;
  return (((p5<=(1n))&&(((((ints_get(p0,(0n),(2n))!==(1n))||(ints_get(p0,(9n),(0n))<(1n)))||(ints_get(p0,(8n),(0n))<f50(ctx,p2,p3)))||((ints_get(p0,(8n),(0n))+ints_get(p0,(9n),(0n)))>f51(ctx,p2,p3)))||(ints_get(p0,((ints_get(p0,(8n),(0n))+ints_get(p0,(9n),(0n)))-(1n)),(-1n))!==(195n))))?f6(ctx,p0,p4):f76(ctx,p0,p1,(s0??=f1(ctx,p3)),p4,p5,((p5<=(1n))?ints_get(p0,(8n),(0n)):(0n)),((p5<=(1n))?ints_get(p0,(9n),(0n)):(0n)),p6,p7,ints_get(p0,(s0??=f1(ctx,p3)),(-1n)),((p5===(0n))?ints_get(p0,(s0??=f1(ctx,p3)),(-1n)):f53(ctx,p0,(s0??=f1(ctx,p3)),f52(ctx,p1,p4,(1n)))),((p5===(0n))?ints_get(p0,(s0??=f1(ctx,p3)),(-1n)):f53(ctx,p0,(s0??=f1(ctx,p3)),f52(ctx,p1,p4,(2n)))),f52(ctx,p1,p4,(3n))));
}
function f78(p0,p1,p2,p3,p4,p5,p6){
  return ((((((p4>=(0n))&&(p4<=(6n)))&&(((((((p4<(2n))||(ints_get(p0,(((8n)*p3)+(-4n)),(-1n))===(1n)))||(ints_get(p0,(((8n)*p3)+(-4n)),(-1n))===(2n)))||(ints_get(p0,(((8n)*p3)+(-4n)),(-1n))===(6n)))||(ints_get(p0,(((8n)*p3)+(-4n)),(-1n))===(7n)))||(ints_get(p0,(((8n)*p3)+(-4n)),(-1n))===(8n)))||(ints_get(p0,(((8n)*p3)+(-4n)),(-1n))===(9n))))&&(((((((p4!==(2n))||(ints_get(p0,(((8n)*p3)+(-3n)),(-1n))===(1n)))||(ints_get(p0,(((8n)*p3)+(-3n)),(-1n))===(2n)))||(ints_get(p0,(((8n)*p3)+(-3n)),(-1n))===(6n)))||(ints_get(p0,(((8n)*p3)+(-3n)),(-1n))===(7n)))||(ints_get(p0,(((8n)*p3)+(-3n)),(-1n))===(8n)))||(ints_get(p0,(((8n)*p3)+(-3n)),(-1n))===(9n))))&&((p4===(0n))?((ints_get(p0,(((8n)*p3)+(-5n)),(-1n))>=(0n))&&(ints_get(p0,(((8n)*p3)+(-5n)),(-1n))<(64n))):(((((ints_get(p0,(((8n)*p3)+(-7n)),(-1n))>p3)&&(ints_get(p0,(((8n)*p3)+(-7n)),(-1n))<=p1))&&(ints_get(p0,(((8n)*p3)+(-6n)),(-1n))>p3))&&(ints_get(p0,(((8n)*p3)+(-6n)),(-1n))<=p1))&&(((ints_get(p0,(((8n)*p3)+(-5n)),(-1n))===(132n))||(ints_get(p0,(((8n)*p3)+(-5n)),(-1n))===(134n)))||(ints_get(p0,(((8n)*p3)+(-5n)),(-1n))===(140n))))))&&((p4<=(1n))?((((p6>=(1n))&&(p6<=p2))&&(p5>=((8n)*p1)))&&((p5+((11n)*p6))<=ints_len(p0))):((p4===(2n))?true:(((p5>=((8n)*p1))&&(p6===((p4===(3n))?(8n):((p4===(4n))?(16n):((p4===(5n))?(24n):(4n))))))&&((p5+p6)<=ints_len(p0))))));
}
function f79(ctx,p0,p1,p2,p3,p4,p5,p6,p7,p8,p9){
  return ((!f78(p1,p2,p3,p4,p5,p8,p9))?f6(ctx,p0,p4):f77(ctx,((p5<=(1n))?f42(ctx,p0,p1,p9,f50(ctx,p2,p3),p8):p0),p1,p2,p3,p4,p5,p6,p7));
}
function f80(ctx,p0,p1,p2,p3,p4,p5,p6){
  return ((ints_get(p0,(0n),(2n))!==(0n))?p0:f79(ctx,p0,p2,p3,p4,(p3-p1),f52(ctx,p2,(p3-p1),(0n)),p5,p6,f52(ctx,p2,(p3-p1),(6n)),f52(ctx,p2,(p3-p1),(7n))));
}
function f81(ctx,p0,p1){
  return ((ints_get(p0,(0n),(2n))!==(0n))?p0:f39(ctx,p0,ints_get(p0,f1(ctx,p1),(0n)),ints_len(p0)));
}
function f82(ctx,p0,p1,p2,p3,p4,p5){
  let s0;
  return ((((((((p2<(1n))||(p3<(1n)))||(p4<(0n)))||(p4>(6n)))||(p5<(0n)))||(ints_len(p1)<((8n)*p2)))||(ints_len(p0)<=((s0??=f51(ctx,p2,p3))+p5)))?f6(ctx,p0,(0n)):f81(ctx,iterate((...xs)=>f80(ctx,...xs),p2,ints_set(ints_set(p0,(0n),(0n)),f1(ctx,p3),ints_len(p0)),p1,p2,p3,p4,((s0??=f51(ctx,p2,p3))+p5)),p3));
}
function f83(ctx,p0,p1,p2,p3,p4){
  return f82(ctx,p0,p1,p2,p3,p4,(0n));
}
function f84(ctx,p0,p1,p2,p3,p4,p5){
  return f47(ctx,f82(ctx,p0,p1,p3,p4,p5,ints_len(p2)),p2);
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["xc_capacity",f0],["xc_base",(p0)=>f1(new Map(),p0)],["xc_row",(p0)=>f2(new Map(),p0)],["xc_fact",(p0,p1,p2,p3)=>f3(new Map(),p0,p1,p2,p3)],["xc_last",(p0,p1)=>f4(new Map(),p0,p1)],["xc_location",(p0,p1)=>f5(new Map(),p0,p1)],["xc_error",(p0,p1)=>f6(new Map(),p0,p1)],["xc_zero",f7],["xc_argument",f8],["xc_arity",(p0)=>f9(new Map(),p0)],["xc_mark",(p0,p1,p2)=>f10(new Map(),p0,p1,p2)],["xc_assign",(p0,p1,p2)=>f11(new Map(),p0,p1,p2)],["xc_arg",(p0,p1,p2)=>f12(new Map(),p0,p1,p2)],["xc_scan",(p0,p1,p2)=>f13(new Map(),p0,p1,p2)],["xc_rex",(p0,p1)=>f14(new Map(),p0,p1)],["xc_low",(p0)=>f15(new Map(),p0)],["xc_modrm",(p0,p1)=>f16(new Map(),p0,p1)],["xc_inc",(p0,p1)=>f17(new Map(),p0,p1)],["xc_put",(p0,p1)=>f18(new Map(),p0,p1)],["xc_put2",(p0,p1,p2)=>f19(new Map(),p0,p1,p2)],["xc_put3",(p0,p1,p2,p3)=>f20(new Map(),p0,p1,p2,p3)],["xc_put4",(p0,p1,p2,p3,p4)=>f21(new Map(),p0,p1,p2,p3,p4)],["xc_digit",(p0,p1)=>f22(new Map(),p0,p1)],["xc_u32",(p0,p1)=>f23(new Map(),p0,p1)],["xc_mov",(p0,p1,p2)=>f24(new Map(),p0,p1,p2)],["xc_stack",(p0,p1,p2,p3)=>f25(new Map(),p0,p1,p2,p3)],["xc_load",(p0,p1,p2)=>f26(new Map(),p0,p1,p2)],["xc_arithmetic",(p0,p1,p2,p3)=>f27(new Map(),p0,p1,p2,p3)],["xc_literal_byte",(p0,p1,p2,p3)=>f28(new Map(),p0,p1,p2,p3)],["xc_literal",(p0,p1,p2,p3)=>f29(new Map(),p0,p1,p2,p3)],["xc_release",(p0,p1,p2,p3)=>f30(new Map(),p0,p1,p2,p3)],["xc_choose",(p0,p1,p2)=>f31(new Map(),p0,p1,p2)],["xc_spill",(p0,p1,p2,p3)=>f32(new Map(),p0,p1,p2,p3)],["xc_save",(p0,p1,p2,p3)=>f33(new Map(),p0,p1,p2,p3)],["xc_after_release",(p0,p1,p2,p3,p4,p5,p6,p7,p8,p9)=>f34(new Map(),p0,p1,p2,p3,p4,p5,p6,p7,p8,p9)],["xc_compute_bound",(p0,p1,p2,p3,p4,p5,p6,p7)=>f35(new Map(),p0,p1,p2,p3,p4,p5,p6,p7)],["xc_compute",(p0,p1,p2,p3,p4)=>f36(new Map(),p0,p1,p2,p3,p4)],["xc_emit_node",(p0,p1,p2,p3)=>f37(new Map(),p0,p1,p2,p3)],["xc_frame_op",(p0,p1,p2)=>f38(new Map(),p0,p1,p2)],["xc_done",(p0,p1,p2)=>f39(new Map(),p0,p1,p2)],["xc_prologue",(p0,p1)=>f40(new Map(),p0,p1)],["xc_finish",(p0,p1)=>f41(new Map(),p0,p1)],["xc_build_window",(p0,p1,p2,p3,p4)=>f42(new Map(),p0,p1,p2,p3,p4)],["xc_build_at",(p0,p1,p2,p3)=>f43(new Map(),p0,p1,p2,p3)],["xc_build",(p0,p1,p2)=>f44(new Map(),p0,p1,p2)],["xc_prefix_byte",(p0,p1,p2)=>f45(new Map(),p0,p1,p2)],["xc_image_sizes",(p0,p1,p2)=>f46(new Map(),p0,p1,p2)],["xc_prepend",(p0,p1)=>f47(new Map(),p0,p1)],["xc_build_image",(p0,p1,p2,p3)=>f48(new Map(),p0,p1,p2,p3)],["cc_meta",(p0)=>f1(new Map(),p0)],["cc_temp",(p0,p1)=>f50(new Map(),p0,p1)],["cc_floor",(p0,p1)=>f51(new Map(),p0,p1)],["cc_record",(p0,p1,p2)=>f52(new Map(),p0,p1,p2)],["cc_location",(p0,p1,p2)=>f53(new Map(),p0,p1,p2)],["cc_copy_word",(p0,p1,p2)=>f54(new Map(),p0,p1,p2)],["cc_input_word",(p0,p1,p2,p3)=>f55(new Map(),p0,p1,p2,p3)],["cc_immediate",(p0,p1,p2,p3)=>f56(new Map(),p0,p1,p2,p3)],["cc_compare",(p0,p1,p2)=>f57(new Map(),p0,p1,p2)],["cc_immediate_width",(p0,p1)=>f58(new Map(),p0,p1)],["cc_constant",(p0,p1,p2,p3,p4)=>f59(new Map(),p0,p1,p2,p3,p4)],["cc_mask",(p0,p1,p2,p3)=>f60(new Map(),p0,p1,p2,p3)],["cc_odd",(p0,p1,p2,p3)=>f61(new Map(),p0,p1,p2,p3)],["cc_test_mask",(p0,p1,p2,p3)=>f62(new Map(),p0,p1,p2,p3)],["cc_arg_register",f63],["cc_guard_frame",(p0)=>f64(new Map(),p0)],["cc_arg_access",(p0,p1,p2)=>f65(new Map(),p0,p1,p2)],["cc_computed_prefix",(p0,p1,p2,p3)=>f66(new Map(),p0,p1,p2,p3)],["cc_computed",(p0,p1,p2,p3)=>f67(new Map(),p0,p1,p2,p3)],["cc_leaf",(p0,p1,p2,p3)=>f68(new Map(),p0,p1,p2,p3)],["cc_prefix_length",(p0,p1,p2,p3,p4)=>f69(new Map(),p0,p1,p2,p3,p4)],["cc_prefix",(p0,p1,p2,p3,p4,p5,p6,p7,p8,p9,p10)=>f70(new Map(),p0,p1,p2,p3,p4,p5,p6,p7,p8,p9,p10)],["cc_jump",(p0,p1)=>f71(new Map(),p0,p1)],["cc_branch",(p0,p1,p2)=>f72(new Map(),p0,p1,p2)],["cc_transfers",(p0,p1,p2,p3,p4,p5)=>f73(new Map(),p0,p1,p2,p3,p4,p5)],["cc_publish",(p0,p1,p2,p3,p4)=>f74(new Map(),p0,p1,p2,p3,p4)],["cc_write_block",(p0,p1,p2,p3,p4,p5,p6,p7,p8,p9,p10,p11,p12,p13,p14,p15,p16)=>f75(new Map(),p0,p1,p2,p3,p4,p5,p6,p7,p8,p9,p10,p11,p12,p13,p14,p15,p16)],["cc_place_bound",(p0,p1,p2,p3,p4,p5,p6,p7,p8,p9,p10,p11,p12)=>f76(new Map(),p0,p1,p2,p3,p4,p5,p6,p7,p8,p9,p10,p11,p12)],["cc_place",(p0,p1,p2,p3,p4,p5,p6,p7)=>f77(new Map(),p0,p1,p2,p3,p4,p5,p6,p7)],["cc_valid",f78],["cc_step_bound",(p0,p1,p2,p3,p4,p5,p6,p7,p8,p9)=>f79(new Map(),p0,p1,p2,p3,p4,p5,p6,p7,p8,p9)],["cc_step",(p0,p1,p2,p3,p4,p5,p6)=>f80(new Map(),p0,p1,p2,p3,p4,p5,p6)],["cc_complete",(p0,p1)=>f81(new Map(),p0,p1)],["cc_build_at",(p0,p1,p2,p3,p4,p5)=>f82(new Map(),p0,p1,p2,p3,p4,p5)],["cc_build",(p0,p1,p2,p3,p4)=>f83(new Map(),p0,p1,p2,p3,p4)],["cc_build_image",(p0,p1,p2,p3,p4,p5)=>f84(new Map(),p0,p1,p2,p3,p4,p5)]])));
