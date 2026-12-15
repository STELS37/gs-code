// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="59fc0a08649eadd82c9f0ab77374e4ff5eaa3f59b13f629bb0338ac30bb0a6d8";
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
  return ((p0*(20n))+(23n));
}
function f1(ctx,p0){
  let cache=ctx.get("f1");if(!cache){cache=new Map();ctx.set("f1",cache);}
  const key=p0;if(cache.has(key))return cache.get(key);
  const value=((8n)+((10n)*p0));cache.set(key,value);return value;
}
function f2(ctx,p0,p1){
  let cache=ctx.get("f2");if(!cache){cache=new Map();ctx.set("f2",cache);}
  const key=String(p0)+","+String(p1);if(cache.has(key))return cache.get(key);
  const value=(((5n)*p1)+(((10n)*p0)+(18n)));cache.set(key,value);return value;
}
function f3(ctx,p0,p1){
  let cache=ctx.get("f3");if(!cache){cache=new Map();ctx.set("f3",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  const value=ints_get(p0,(((8n)+((10n)*ints_get(p0,(2n),(0n))))+p1),(0n));cache.set(key,value);return value;
}
function f4(ctx,p0,p1,p2){
  let cache=ctx.get("f4");if(!cache){cache=new Map();ctx.set("f4",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=ints_get(p0,(((8n)+((7n)*p1))+p2),(-1n));cache.set(key,value);return value;
}
function f5(ctx,p0,p1){
  let cache=ctx.get("f5");if(!cache){cache=new Map();ctx.set("f5",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(ints_set(p0,(0n),p1),(6n),ints_get(p0,(1n),(0n)));cache.set(key,value);return value;
}
function f6(ctx,p0,p1){
  return ints_set(p0,f1(ctx,ints_get(p0,(2n),(0n))),p1);
}
function f7(ctx,p0,p1,p2){
  let cache=ctx.get("f7");if(!cache){cache=new Map();ctx.set("f7",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  let s0;
  const value=ints_set(ints_set(ints_set(ints_set(p0,(s0??=f1(ctx,p1)),(0n)),((s0??=f1(ctx,p1))+(1n)),p2),((s0??=f1(ctx,p1))+(2n)),(0n)),((s0??=f1(ctx,p1))+(4n)),(0n));cache.set(key,value);return value;
}
function f8(ctx,p0,p1,p2){
  let cache=ctx.get("f8");if(!cache){cache=new Map();ctx.set("f8",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=(((ints_get(p0,(2n),(0n))+(1n))>p1)?f5(ctx,p0,(3n)):ints_set(ints_set(f7(ctx,p0,(ints_get(p0,(2n),(0n))+(1n)),p2),(2n),(ints_get(p0,(2n),(0n))+(1n))),(7n),(((ints_get(p0,(2n),(0n))+(1n))>ints_get(p0,(7n),(0n)))?(ints_get(p0,(2n),(0n))+(1n)):ints_get(p0,(7n),(0n)))));cache.set(key,value);return value;
}
function f9(ctx,p0,p1,p2,p3,p4,p5,p6){
  let cache=ctx.get("f9");if(!cache){cache=new Map();ctx.set("f9",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3),String(p4),String(p5),String(p6)]);if(cache.has(key))return cache.get(key);
  const value=(((ints_get(p0,(3n),(0n))+(1n))>((2n)*p1))?f5(ctx,p0,(3n)):ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(p0,f2(ctx,p1,(ints_get(p0,(3n),(0n))+(1n))),p2),(f2(ctx,p1,(ints_get(p0,(3n),(0n))+(1n)))+(1n)),p3),(f2(ctx,p1,(ints_get(p0,(3n),(0n))+(1n)))+(2n)),p4),(f2(ctx,p1,(ints_get(p0,(3n),(0n))+(1n)))+(3n)),p5),(f2(ctx,p1,(ints_get(p0,(3n),(0n))+(1n)))+(4n)),p6),(3n),(ints_get(p0,(3n),(0n))+(1n))));cache.set(key,value);return value;
}
function f10(ctx,p0,p1,p2,p3){
  let cache=ctx.get("f10");if(!cache){cache=new Map();ctx.set("f10",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(ints_set(ints_set(p0,(f1(ctx,ints_get(p0,(2n),(0n)))+(2n)),p1),(f1(ctx,ints_get(p0,(2n),(0n)))+(4n)),p2),f1(ctx,ints_get(p0,(2n),(0n))),p3);cache.set(key,value);return value;
}
function f11(ctx,p0,p1,p2,p3,p4,p5,p6,p7){
  let cache=ctx.get("f11");if(!cache){cache=new Map();ctx.set("f11",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3),String(p4),String(p5),String(p6),String(p7)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(p0,f1(ctx,ints_get(p0,(2n),(0n))),p1),(f1(ctx,ints_get(p0,(2n),(0n)))+(3n)),p2),(f1(ctx,ints_get(p0,(2n),(0n)))+(6n)),p3),(f1(ctx,ints_get(p0,(2n),(0n)))+(7n)),p4),(f1(ctx,ints_get(p0,(2n),(0n)))+(5n)),p5),(f1(ctx,ints_get(p0,(2n),(0n)))+(9n)),p6),(1n),p7);cache.set(key,value);return value;
}
function f12(ctx,p0,p1,p2){
  return ((f4(ctx,p1,ints_get(p0,(1n),(0n)),(0n))===(2n))?f8(ctx,f11(ctx,p0,(2n),ints_get(p0,(1n),(0n)),(0n),(0n),(0n),(0n),(ints_get(p0,(1n),(0n))+(1n))),p2,(0n)):((f4(ctx,p1,ints_get(p0,(1n),(0n)),(1n))>(0n))?f8(ctx,f11(ctx,p0,(3n),ints_get(p0,(1n),(0n)),(0n),(0n),(0n),(0n),(ints_get(p0,(1n),(0n))+(1n))),p2,f4(ctx,p1,ints_get(p0,(1n),(0n)),(1n))):(((f4(ctx,p1,ints_get(p0,(1n),(0n)),(0n))===(9n))&&(f4(ctx,p1,(ints_get(p0,(1n),(0n))+(1n)),(0n))===(2n)))?f11(ctx,p0,(7n),ints_get(p0,(1n),(0n)),(0n),(0n),(0n),(0n),(ints_get(p0,(1n),(0n))+(2n))):(((f4(ctx,p1,ints_get(p0,(1n),(0n)),(0n))===(1n))||(f4(ctx,p1,ints_get(p0,(1n),(0n)),(0n))===(9n)))?ints_set(f10(ctx,f9(ctx,p0,p2,(1n),ints_get(p0,(1n),(0n)),(0n),(0n),(0n)),(ints_get(p0,(3n),(0n))+(1n)),(0n),(1n)),(1n),(ints_get(p0,(1n),(0n))+(1n))):f5(ctx,p0,(2n))))));
}
function f13(ctx,p0,p1){
  let cache=ctx.get("f13");if(!cache){cache=new Map();ctx.set("f13",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  let s0;
  const value=((ints_get(p0,(2n),(0n))===(0n))?((ints_get(p0,(1n),(0n))===p1)?ints_set(ints_set(p0,(4n),(s0??=f3(ctx,p0,(2n)))),(0n),(1n)):f5(ctx,p0,(2n))):ints_set(ints_set(p0,(5n),(s0??=f3(ctx,p0,(2n)))),(2n),(ints_get(p0,(2n),(0n))-(1n))));cache.set(key,value);return value;
}
function f14(ctx,p0,p1,p2){
  let s0,s1;
  return (((f4(ctx,p1,ints_get(p0,(1n),(0n)),(2n))<(0n))||(f4(ctx,p1,ints_get(p0,(1n),(0n)),(2n))<f3(ctx,p0,(1n))))?f13(ctx,p0,p2):((f4(ctx,p1,ints_get(p0,(1n),(0n)),(0n))===(7n))?f8(ctx,f11(ctx,p0,(5n),ints_get(p0,(1n),(0n)),(s0??=f3(ctx,p0,(2n))),(0n),(0n),(0n),(ints_get(p0,(1n),(0n))+(1n))),p2,f4(ctx,p1,ints_get(p0,(1n),(0n)),(3n))):((f4(ctx,p1,ints_get(p0,(1n),(0n)),(0n))===(6n))?f8(ctx,f11(ctx,p0,(4n),ints_get(p0,(1n),(0n)),(((f4(ctx,p1,ints_get(p0,(1n),(0n)),(4n))===(1n))&&((s1??=f3(ctx,p0,(4n)))!==(0n)))?(s1??=f3(ctx,p0,(4n))):(s0??=f3(ctx,p0,(2n)))),(0n),(((f4(ctx,p1,ints_get(p0,(1n),(0n)),(4n))===(1n))&&((s1??=f3(ctx,p0,(4n)))!==(0n)))?(s0??=f3(ctx,p0,(2n))):(0n)),f4(ctx,p1,ints_get(p0,(1n),(0n)),(4n)),(ints_get(p0,(1n),(0n))+(1n))),p2,f4(ctx,p1,ints_get(p0,(1n),(0n)),(3n))):f5(ctx,p0,(2n)))));
}
function f15(ctx,p0,p1){
  let s0,s1,s2,s3;
  return (((s0??=f3(ctx,p0,(5n)))===(0n))?f10(ctx,f9(ctx,p0,p1,(3n),(s1??=f3(ctx,p0,(3n))),(s2??=f3(ctx,p0,(6n))),ints_get(p0,(5n),(0n)),(0n)),(ints_get(p0,(3n),(0n))+(1n)),(((s3??=f3(ctx,p0,(9n)))===(1n))?ints_get(p0,(5n),(0n)):(0n)),(1n)):f10(ctx,f9(ctx,f9(ctx,p0,p1,(3n),(s1??=f3(ctx,p0,(3n))),(s2??=f3(ctx,p0,(6n))),ints_get(p0,(5n),(0n)),(0n)),p1,(7n),(s1??=f3(ctx,p0,(3n))),(s0??=f3(ctx,p0,(5n))),(ints_get(p0,(3n),(0n))+(1n)),(0n)),((ints_get(p0,(3n),(0n))+(1n))+(1n)),(((s3??=f3(ctx,p0,(9n)))===(1n))?ints_get(p0,(5n),(0n)):(0n)),(1n)));
}
function f16(ctx,p0,p1,p2,p3){
  let s0,s1,s2;
  return ((p3===(2n))?((f4(ctx,p1,ints_get(p0,(1n),(0n)),(0n))===(3n))?ints_set(f10(ctx,p0,ints_get(p0,(5n),(0n)),(0n),(1n)),(1n),(ints_get(p0,(1n),(0n))+(1n))):(s0??=f5(ctx,p0,(2n)))):((p3===(3n))?f10(ctx,f9(ctx,p0,p2,(2n),(s1??=f3(ctx,p0,(3n))),ints_get(p0,(5n),(0n)),(0n),(0n)),(ints_get(p0,(3n),(0n))+(1n)),(0n),(1n)):((p3===(4n))?f15(ctx,p0,p2):((p3===(5n))?((f4(ctx,p1,ints_get(p0,(1n),(0n)),(0n))===(5n))?f8(ctx,f11(ctx,p0,(6n),(s1??=f3(ctx,p0,(3n))),(s2??=f3(ctx,p0,(6n))),ints_get(p0,(5n),(0n)),(0n),(0n),(ints_get(p0,(1n),(0n))+(1n))),p2,f4(ctx,p1,(s1??=f3(ctx,p0,(3n))),(3n))):(s0??=f5(ctx,p0,(2n)))):f10(ctx,f9(ctx,p0,p2,(4n),(s1??=f3(ctx,p0,(3n))),(s2??=f3(ctx,p0,(6n))),f3(ctx,p0,(7n)),ints_get(p0,(5n),(0n))),(ints_get(p0,(3n),(0n))+(1n)),(0n),(9n))))));
}
function f17(ctx,p0,p1,p2){
  return ((f4(ctx,p1,ints_get(p0,(1n),(0n)),(0n))===(3n))?ints_set(f10(ctx,f9(ctx,p0,p2,(5n),f3(ctx,p0,(3n)),(0n),(0n),(0n)),(ints_get(p0,(3n),(0n))+(1n)),(0n),(1n)),(1n),(ints_get(p0,(1n),(0n))+(1n))):f8(ctx,f6(ctx,p0,(8n)),p2,(0n)));
}
function f18(ctx,p0,p1,p2){
  let s0,s1,s2;
  return ((f4(ctx,p1,ints_get(p0,(1n),(0n)),(0n))===(3n))?ints_set(f10(ctx,f9(ctx,f9(ctx,p0,p2,(6n),(s0??=f3(ctx,p0,(3n))),ints_get(p0,(5n),(0n)),(s1??=f3(ctx,p0,(6n))),(0n)),p2,(5n),(s0??=f3(ctx,p0,(3n))),(ints_get(p0,(3n),(0n))+(1n)),((s2??=f3(ctx,p0,(7n)))+(1n)),(0n)),((ints_get(p0,(3n),(0n))+(1n))+(1n)),(0n),(1n)),(1n),(ints_get(p0,(1n),(0n))+(1n))):((f4(ctx,p1,ints_get(p0,(1n),(0n)),(0n))===(4n))?f8(ctx,f11(ctx,f9(ctx,p0,p2,(6n),(s0??=f3(ctx,p0,(3n))),ints_get(p0,(5n),(0n)),(s1??=f3(ctx,p0,(6n))),(0n)),(8n),(s0??=f3(ctx,p0,(3n))),(ints_get(p0,(3n),(0n))+(1n)),((s2??=f3(ctx,p0,(7n)))+(1n)),(0n),(0n),(ints_get(p0,(1n),(0n))+(1n))),p2,(0n)):f5(ctx,p0,(2n))));
}
function f19(ctx,p0,p1,p2,p3){
  let s0,s1;
  return ((ints_get(p0,(0n),(3n))!==(0n))?p0:(((((ints_get(p0,(1n),(0n))<(0n))||(ints_get(p0,(1n),(0n))>p3))||(ints_get(p0,(2n),(0n))<(0n)))||(ints_get(p0,(2n),(0n))>p3))?(s0??=f5(ctx,p0,(3n))):(((s1??=f3(ctx,p0,(0n)))===(0n))?f12(ctx,p0,p2,p3):(((s1??=f3(ctx,p0,(0n)))===(1n))?f14(ctx,p0,p2,p3):((((s1??=f3(ctx,p0,(0n)))>=(2n))&&((s1??=f3(ctx,p0,(0n)))<=(6n)))?f16(ctx,p0,p2,p3,(s1??=f3(ctx,p0,(0n)))):(((s1??=f3(ctx,p0,(0n)))===(7n))?f17(ctx,p0,p2,p3):(((s1??=f3(ctx,p0,(0n)))===(8n))?f18(ctx,p0,p2,p3):(((s1??=f3(ctx,p0,(0n)))===(9n))?f13(ctx,p0,p3):(s0??=f5(ctx,p0,(3n)))))))))));
}
function f20(ctx,p0){
  return f7(ctx,ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(p0,(0n),(0n)),(1n),(0n)),(2n),(0n)),(3n),(0n)),(4n),(0n)),(5n),(0n)),(6n),(0n)),(7n),(0n)),(0n),(0n));
}
function f21(ctx,p0,p1){
  return ((((((ints_get(p1,(0n),(0n))!==(1n))||(ints_get(p1,(1n),(-1n))<(0n)))||(ints_len(p1)<((8n)+((7n)*(ints_get(p1,(1n),(-1n))+(1n))))))||(ints_len(p0)<f0(ints_get(p1,(1n),(-1n)))))||(f4(ctx,p1,ints_get(p1,(1n),(-1n)),(0n))!==(0n)))?f5(ctx,p0,(3n)):iterate((...xs)=>f19(ctx,...xs),((8n)*(ints_get(p1,(1n),(-1n))+(1n))),f20(ctx,p0),p1,ints_get(p1,(1n),(-1n))));
}
function f22(ctx,p0,p1){
  let cache=ctx.get("f22");if(!cache){cache=new Map();ctx.set("f22",cache);}
  const key=String(p0)+","+String(p1);if(cache.has(key))return cache.get(key);
  const value=(((p0<(0n))||(p0>=(128n)))?(-1n):((p1<(0n))?(p0*(5n)):((p1===(61n))?((p0*(5n))+(1n)):((p1===(62n))?((p0*(5n))+(2n)):((p1===(38n))?((p0*(5n))+(3n)):((p1===(124n))?((p0*(5n))+(4n)):(-1n)))))));cache.set(key,value);return value;
}
function f23(p0){
  return (((7n)*p0)+(15n));
}
function f24(ctx,p0,p1,p2){
  let cache=ctx.get("f24");if(!cache){cache=new Map();ctx.set("f24",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(ints_set(p0,(0n),p1),(4n),p2);cache.set(key,value);return value;
}
function f25(ctx,p0,p1){
  let cache=ctx.get("f25");if(!cache){cache=new Map();ctx.set("f25",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  const value=((ints_get(p0,(2n),(0n))>(0n))?ints_set(p0,(((8n)+((7n)*(ints_get(p0,(2n),(0n))-(1n))))+(6n)),p1):p0);cache.set(key,value);return value;
}
function f26(ctx,p0,p1,p2,p3,p4,p5,p6){
  let cache=ctx.get("f26");if(!cache){cache=new Map();ctx.set("f26",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3),String(p4),String(p5),String(p6)]);if(cache.has(key))return cache.get(key);
  const value=(((ints_get(p0,(1n),(0n))<(0n))||((((8n)+((7n)*ints_get(p0,(1n),(0n))))+(6n))>=ints_len(p0)))?f24(ctx,p0,(3n),p6):ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(p0,((8n)+((7n)*ints_get(p0,(1n),(0n)))),p1),(((8n)+((7n)*ints_get(p0,(1n),(0n))))+(1n)),p2),(((8n)+((7n)*ints_get(p0,(1n),(0n))))+(2n)),p3),(((8n)+((7n)*ints_get(p0,(1n),(0n))))+(3n)),p4),(((8n)+((7n)*ints_get(p0,(1n),(0n))))+(4n)),p5),(((8n)+((7n)*ints_get(p0,(1n),(0n))))+(5n)),p6),(((8n)+((7n)*ints_get(p0,(1n),(0n))))+(6n)),p6),(1n),(ints_get(p0,(1n),(0n))+(1n))),(2n),(ints_get(p0,(1n),(0n))+(1n))));cache.set(key,value);return value;
}
function f27(ctx,p0,p1,p2,p3,p4){
  let s0;
  return (((p3===(1n))||(p3===(4n)))?ints_set(ints_set((s0??=f25(ctx,p0,p4)),(2n),(0n)),(3n),p3):ints_set(((((p3===(2n))||(p3===(3n)))||(p3===(5n)))?f26(ctx,(s0??=f25(ctx,p0,p4)),((p3===(2n))?(9n):(1n)),(0n),(-1n),(0n),(0n),p4):f26(ctx,(s0??=f25(ctx,p0,p4)),ints_get(p2,((5n)*f22(ctx,ints_get(p1,p4,(-1n)),((p3===(7n))?ints_get(p1,(p4+(1n)),(-1n)):(-1n)))),(8n)),ints_get(p2,(((5n)*f22(ctx,ints_get(p1,p4,(-1n)),((p3===(7n))?ints_get(p1,(p4+(1n)),(-1n)):(-1n))))+(1n)),(0n)),ints_get(p2,(((5n)*f22(ctx,ints_get(p1,p4,(-1n)),((p3===(7n))?ints_get(p1,(p4+(1n)),(-1n)):(-1n))))+(2n)),(-1n)),ints_get(p2,(((5n)*f22(ctx,ints_get(p1,p4,(-1n)),((p3===(7n))?ints_get(p1,(p4+(1n)),(-1n)):(-1n))))+(3n)),(0n)),ints_get(p2,(((5n)*f22(ctx,ints_get(p1,p4,(-1n)),((p3===(7n))?ints_get(p1,(p4+(1n)),(-1n)):(-1n))))+(4n)),(0n)),p4)),(3n),p3));
}
function f28(ctx,p0,p1){
  return (((ints_get(p0,(1n),(0n))<(0n))||((((8n)+((7n)*ints_get(p0,(1n),(0n))))+(6n))>=ints_len(p0)))?f24(ctx,p0,(3n),p1):ints_set(ints_set(f26(ctx,f25(ctx,p0,p1),(0n),(0n),(-1n),(0n),(0n),p1),(1n),ints_get(p0,(1n),(0n))),(0n),(1n)));
}
function f29(ctx,p0,p1,p2,p3,p4){
  let s0;
  return ((ints_get(p0,(0n),(3n))!==(0n))?p0:((ints_get(p2,p1,(-1n))===(200n))?f24(ctx,p0,(2n),p1):((ints_get(p2,p1,(-1n))===(201n))?f24(ctx,p0,(2n),ints_get(p0,(((8n)+((7n)*(ints_get(p0,(2n),(0n))-(1n))))+(5n)),p1)):((p1===ints_len(p3))?((ints_get(p2,p1,(-1n))===(0n))?f28(ctx,p0,p1):(s0??=f24(ctx,p0,(3n),p1))):(((ints_get(p3,p1,(-1n))<(0n))||(ints_get(p3,p1,(-1n))>(65535n)))?(s0??=f24(ctx,p0,(3n),p1)):(((ints_get(p2,p1,(-1n))>=(101n))&&(ints_get(p2,p1,(-1n))<=(107n)))?f27(ctx,p0,p3,p4,(ints_get(p2,p1,(-1n))-(100n)),p1):((((ints_get(p2,p1,(-1n))>=(0n))&&(ints_get(p2,p1,(-1n))<=(5n)))||((ints_get(p2,p1,(-1n))>=(10n))&&(ints_get(p2,p1,(-1n))<=(15n))))?((((ints_get(p0,(2n),(0n))>(0n))&&(ints_get(p0,(3n),(0n))===(2n)))&&(ints_get(p3,p1,(-1n))===(46n)))?ints_set(p0,((8n)+((7n)*(ints_get(p0,(2n),(0n))-(1n)))),(1n)):p0):(s0??=f24(ctx,p0,(3n),p1)))))))));
}
function f30(ctx,p0,p1,p2,p3){
  return ((((ints_len(p0)<(8n))||(ints_len(p1)!==(ints_len(p2)+(1n))))||(ints_len(p3)!==(3200n)))?f24(ctx,p0,(3n),(0n)):iterate((...xs)=>f29(ctx,...xs),ints_len(p1),ints_set(ints_set(ints_set(ints_set(ints_set(p0,(0n),(0n)),(1n),(0n)),(2n),(0n)),(3n),(0n)),(4n),(0n)),p1,p2,p3));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["pg_workspace",f0],["pg_frame",(p0)=>f1(new Map(),p0)],["pg_address",(p0,p1)=>f2(new Map(),p0,p1)],["pg_field",(p0,p1)=>f3(new Map(),p0,p1)],["pg_fact",(p0,p1,p2)=>f4(new Map(),p0,p1,p2)],["pg_fail",(p0,p1)=>f5(new Map(),p0,p1)],["pg_phase",(p0,p1)=>f6(new Map(),p0,p1)],["pg_new_frame",(p0,p1,p2)=>f7(new Map(),p0,p1,p2)],["pg_push",(p0,p1,p2)=>f8(new Map(),p0,p1,p2)],["pg_node",(p0,p1,p2,p3,p4,p5,p6)=>f9(new Map(),p0,p1,p2,p3,p4,p5,p6)],["pg_value",(p0,p1,p2,p3)=>f10(new Map(),p0,p1,p2,p3)],["pg_start",(p0,p1,p2,p3,p4,p5,p6,p7)=>f11(new Map(),p0,p1,p2,p3,p4,p5,p6,p7)],["pg_atom",(p0,p1,p2)=>f12(new Map(),p0,p1,p2)],["pg_return",(p0,p1)=>f13(new Map(),p0,p1)],["pg_follow",(p0,p1,p2)=>f14(new Map(),p0,p1,p2)],["pg_binary",(p0,p1)=>f15(new Map(),p0,p1)],["pg_child",(p0,p1,p2,p3)=>f16(new Map(),p0,p1,p2,p3)],["pg_call_next",(p0,p1,p2)=>f17(new Map(),p0,p1,p2)],["pg_call_child",(p0,p1,p2)=>f18(new Map(),p0,p1,p2)],["pg_step",(p0,p1,p2,p3)=>f19(new Map(),p0,p1,p2,p3)],["pg_init",(p0)=>f20(new Map(),p0)],["pg_parse",(p0,p1)=>f21(new Map(),p0,p1)],["pg_punctuation",(p0,p1)=>f22(new Map(),p0,p1)],["pg_token_capacity",f23],["pg_token_error",(p0,p1,p2)=>f24(new Map(),p0,p1,p2)],["pg_token_finish",(p0,p1)=>f25(new Map(),p0,p1)],["pg_token_row",(p0,p1,p2,p3,p4,p5,p6)=>f26(new Map(),p0,p1,p2,p3,p4,p5,p6)],["pg_token_begin",(p0,p1,p2,p3,p4)=>f27(new Map(),p0,p1,p2,p3,p4)],["pg_token_eof",(p0,p1)=>f28(new Map(),p0,p1)],["pg_token_step",(p0,p1,p2,p3,p4)=>f29(new Map(),p0,p1,p2,p3,p4)],["pg_tokens",(p0,p1,p2,p3)=>f30(new Map(),p0,p1,p2,p3)]])));
