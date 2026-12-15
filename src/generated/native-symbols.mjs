// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="4969dc6e54a5b76c88ea6ff59a4737c54ed31dfa37de432ec66a8799239acead";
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
function text_at(value,index){
  return index<0n||index>=BigInt(value.length)?-1n:BigInt(value.charCodeAt(Number(index)));
}
function text_len(value){return BigInt(value.length);}
function f0(ctx,p0){
  let cache=ctx.get("f0");if(!cache){cache=new Map();ctx.set("f0",cache);}
  const key=p0;if(cache.has(key))return cache.get(key);
  const value=(((((((((((((p0>=(9n))&&(p0<=(13n)))||(p0===(32n)))||(p0===(160n)))||(p0===(5760n)))||((p0>=(8192n))&&(p0<=(8202n))))||(p0===(8232n)))||(p0===(8233n)))||(p0===(8239n)))||(p0===(8287n)))||(p0===(12288n)))||(p0===(65279n)))?(1n):(((((p0>=(65n))&&(p0<=(90n)))||((p0>=(97n))&&(p0<=(122n))))||(p0===(95n)))?(2n):(((p0>=(48n))&&(p0<=(57n)))?(3n):((((((((((((((p0===(40n))||(p0===(41n)))||(p0===(43n)))||(p0===(42n)))||(p0===(45n)))||(p0===(33n)))||(p0===(60n)))||(p0===(62n)))||(p0===(44n)))||(p0===(58n)))||(p0===(59n)))||(p0===(61n)))||(p0===(63n)))?(4n):(0n)))));cache.set(key,value);return value;
}
function f1(ctx,p0,p1){
  let cache=ctx.get("f1");if(!cache){cache=new Map();ctx.set("f1",cache);}
  const key=String(p0)+","+String(p1);if(cache.has(key))return cache.get(key);
  const value=((((((p0===(45n))||(p0===(61n)))&&(p1===(62n)))||(((((p0===(61n))||(p0===(33n)))||(p0===(60n)))||(p0===(62n)))&&(p1===(61n))))||((p0===(38n))&&(p1===(38n))))||((p0===(124n))&&(p1===(124n))));cache.set(key,value);return value;
}
function f2(ctx,p0){
  let cache=ctx.get("f2");if(!cache){cache=new Map();ctx.set("f2",cache);}
  const key=p0;if(cache.has(key))return cache.get(key);
  const value=((p0===(5n))?(46n):((p0===(6n))?(34n):((p0===(7n))?(92n):((p0===(8n))?(47n):((p0===(9n))?(10n):(-1n))))));cache.set(key,value);return value;
}
function f3(ctx,p0){
  let cache=ctx.get("f3");if(!cache){cache=new Map();ctx.set("f3",cache);}
  const key=p0;if(cache.has(key))return cache.get(key);
  const value=((p0<(0n))?(10n):((p0===f2(ctx,(5n)))?(5n):((p0===f2(ctx,(6n)))?(6n):((p0===f2(ctx,(7n)))?(7n):((p0===f2(ctx,(8n)))?(8n):((p0===f2(ctx,(9n)))?(9n):f0(ctx,p0)))))));cache.set(key,value);return value;
}
function f4(ctx,p0){
  let s0;
  return ((((s0??=f3(ctx,p0))===(1n))||((s0??=f3(ctx,p0))===(9n)))?(1n):(((s0??=f3(ctx,p0))===(6n))?(5n):(((s0??=f3(ctx,p0))===(2n))?(2n):(((s0??=f3(ctx,p0))===(3n))?(3n):(((((((s0??=f3(ctx,p0))===(8n))||f1(ctx,p0,(62n)))||f1(ctx,p0,(61n)))||f1(ctx,p0,(38n)))||f1(ctx,p0,(124n)))?(8n):(((s0??=f3(ctx,p0))===(4n))?(6n):(0n)))))));
}
function f5(ctx,p0,p1){
  let s0,s1;
  return (((s0??=f4(ctx,p0))===(8n))?((((s1??=f3(ctx,p0))===(8n))&&(f3(ctx,p1)===(8n)))?(4n):(f1(ctx,p0,p1)?(7n):(((s1??=f3(ctx,p0))===(4n))?(6n):(0n)))):(s0??=f4(ctx,p0)));
}
function f6(p0){
  return (((p0===(4n))||(p0===(7n)))?(2n):(1n));
}
function f7(p0){
  return (((p0===(1n))||(p0===(4n)))?(0n):((p0===(5n))?(2n):(1n)));
}
function f8(ctx,p0,p1){
  let cache=ctx.get("f8");if(!cache){cache=new Map();ctx.set("f8",cache);}
  const key=String(p0)+","+String(p1);if(cache.has(key))return cache.get(key);
  const value=((p0===(1n))?(((p1===(1n))||(p1===(9n)))?(1n):(0n)):((p0===(2n))?(((p1===(2n))||(p1===(3n)))?(1n):((p1===(5n))?(4n):(0n))):((p0===(3n))?((p1===(3n))?(1n):(0n)):((p0===(4n))?(((p1===(9n))||(p1===(10n)))?(0n):(1n)):((p0===(5n))?((p1===(10n))?(5n):((p1===(6n))?(3n):((p1===(7n))?(2n):(1n)))):(0n))))));cache.set(key,value);return value;
}
function f9(p0){
  return ((p0===(2n))?(2n):(0n));
}
function f10(p0){
  return (((p0===(200n))||(p0===(201n)))?p0:((p0===(104n))?(14n):((p0===(107n))?(10n):(((p0>=(101n))&&(p0<=(105n)))?(p0-(100n)):((((p0>=(1n))&&(p0<=(5n)))||((p0>=(10n))&&(p0<=(15n))))?p0:(0n))))));
}
function f11(p0){
  return (((p0>=(1n))&&(p0<=(7n)))?((100n)+p0):(200n));
}
function f12(ctx,p0,p1){
  return f11(f5(ctx,p0,p1));
}
function f13(ctx,p0,p1,p2){
  let s0;
  return ((f8(ctx,p0,(s0??=f3(ctx,p1)))===(4n))?f9(f3(ctx,p2)):f8(ctx,p0,(s0??=f3(ctx,p1))));
}
function f14(p0,p1){
  return ((p1===(3n))?(0n):((p1===(5n))?(201n):(((p0>=(1n))&&(p0<=(5n)))?((p1===(2n))?((10n)+p0):p0):(0n))));
}
function f15(ctx,p0,p1,p2){
  let s0,s1;
  return (((p0===(200n))||(p0===(201n)))?p0:((p1<(0n))?(((p0===(5n))||(p0===(15n)))?(201n):(0n)):(((p0>=(10n))&&(p0<=(15n)))?(p0-(10n)):(((p0<(1n))||(p0>(5n)))?(s0??=f12(ctx,p1,p2)):(((s1??=f13(ctx,p0,p1,p2))===(0n))?(s0??=f12(ctx,p1,p2)):f14(p0,(s1??=f13(ctx,p0,p1,p2))))))));
}
function f16(ctx,p0,p1,p2){
  let cache=ctx.get("f16");if(!cache){cache=new Map();ctx.set("f16",cache);}
  const key=String(p0)+","+String(p1)+","+String(p2);if(cache.has(key))return cache.get(key);
  const value=f15(ctx,f10(p0),p1,p2);cache.set(key,value);return value;
}
function f17(ctx,p0,p1,p2){
  return ints_set(p0,p1,f16(ctx,ints_get(p0,(p1-(1n)),(0n)),text_at(p2,p1),text_at(p2,(p1+(1n)))));
}
function f18(ctx,p0,p1){
  return iterate((...xs)=>f17(ctx,...xs),((ints_len(p0)<=(text_len(p1)+(1n)))?ints_len(p0):(text_len(p1)+(1n))),p0,p1);
}
function f19(ctx,p0,p1,p2){
  return ints_set(p0,p1,f16(ctx,ints_get(p0,(p1-(1n)),(0n)),ints_get(p2,p1,(-1n)),ints_get(p2,(p1+(1n)),(-1n))));
}
function f20(ctx,p0,p1){
  return iterate((...xs)=>f19(ctx,...xs),((ints_len(p0)<=(ints_len(p1)+(1n)))?ints_len(p0):(ints_len(p1)+(1n))),p0,p1);
}
function f21(p0){
  return ((p0*(20n))+(23n));
}
function f22(ctx,p0){
  let cache=ctx.get("f22");if(!cache){cache=new Map();ctx.set("f22",cache);}
  const key=p0;if(cache.has(key))return cache.get(key);
  const value=((8n)+((10n)*p0));cache.set(key,value);return value;
}
function f23(ctx,p0,p1){
  let cache=ctx.get("f23");if(!cache){cache=new Map();ctx.set("f23",cache);}
  const key=String(p0)+","+String(p1);if(cache.has(key))return cache.get(key);
  const value=(((5n)*p1)+(((10n)*p0)+(18n)));cache.set(key,value);return value;
}
function f24(ctx,p0,p1){
  let cache=ctx.get("f24");if(!cache){cache=new Map();ctx.set("f24",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  const value=ints_get(p0,(((8n)+((10n)*ints_get(p0,(2n),(0n))))+p1),(0n));cache.set(key,value);return value;
}
function f25(ctx,p0,p1,p2){
  let cache=ctx.get("f25");if(!cache){cache=new Map();ctx.set("f25",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=ints_get(p0,(((8n)+((7n)*p1))+p2),(-1n));cache.set(key,value);return value;
}
function f26(ctx,p0,p1,p2,p3,p4){
  let cache=ctx.get("f26");if(!cache){cache=new Map();ctx.set("f26",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3),String(p4)]);if(cache.has(key))return cache.get(key);
  const value=((p3===p2)?((p4===(0n))?(0n):(-1n)):(((p3<(0n))||(p3>p2))?(-1n):ints_get(p1,(((8n)+((7n)*(ints_get(p0,(16n),(0n))+p3)))+p4),(-1n))));cache.set(key,value);return value;
}
function f27(ctx,p0,p1){
  let cache=ctx.get("f27");if(!cache){cache=new Map();ctx.set("f27",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(ints_set(p0,(0n),p1),(6n),ints_get(p0,(1n),(0n)));cache.set(key,value);return value;
}
function f28(ctx,p0,p1){
  let cache=ctx.get("f28");if(!cache){cache=new Map();ctx.set("f28",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(p0,f22(ctx,ints_get(p0,(2n),(0n))),p1);cache.set(key,value);return value;
}
function f29(ctx,p0,p1,p2){
  let cache=ctx.get("f29");if(!cache){cache=new Map();ctx.set("f29",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  let s0;
  const value=ints_set(ints_set(ints_set(ints_set(p0,(s0??=f22(ctx,p1)),(0n)),((s0??=f22(ctx,p1))+(1n)),p2),((s0??=f22(ctx,p1))+(2n)),(0n)),((s0??=f22(ctx,p1))+(4n)),(0n));cache.set(key,value);return value;
}
function f30(ctx,p0,p1,p2){
  let cache=ctx.get("f30");if(!cache){cache=new Map();ctx.set("f30",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=(((ints_get(p0,(2n),(0n))+(1n))>p1)?f27(ctx,p0,(3n)):ints_set(ints_set(f29(ctx,p0,(ints_get(p0,(2n),(0n))+(1n)),p2),(2n),(ints_get(p0,(2n),(0n))+(1n))),(7n),(((ints_get(p0,(2n),(0n))+(1n))>ints_get(p0,(7n),(0n)))?(ints_get(p0,(2n),(0n))+(1n)):ints_get(p0,(7n),(0n)))));cache.set(key,value);return value;
}
function f31(ctx,p0,p1,p2,p3,p4,p5,p6){
  let cache=ctx.get("f31");if(!cache){cache=new Map();ctx.set("f31",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3),String(p4),String(p5),String(p6)]);if(cache.has(key))return cache.get(key);
  const value=(((ints_get(p0,(3n),(0n))+(1n))>((2n)*p1))?f27(ctx,p0,(3n)):ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(p0,f23(ctx,p1,(ints_get(p0,(3n),(0n))+(1n))),p2),(f23(ctx,p1,(ints_get(p0,(3n),(0n))+(1n)))+(1n)),p3),(f23(ctx,p1,(ints_get(p0,(3n),(0n))+(1n)))+(2n)),p4),(f23(ctx,p1,(ints_get(p0,(3n),(0n))+(1n)))+(3n)),p5),(f23(ctx,p1,(ints_get(p0,(3n),(0n))+(1n)))+(4n)),p6),(3n),(ints_get(p0,(3n),(0n))+(1n))));cache.set(key,value);return value;
}
function f32(ctx,p0,p1,p2,p3){
  let cache=ctx.get("f32");if(!cache){cache=new Map();ctx.set("f32",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(ints_set(ints_set(p0,(f22(ctx,ints_get(p0,(2n),(0n)))+(2n)),p1),(f22(ctx,ints_get(p0,(2n),(0n)))+(4n)),p2),f22(ctx,ints_get(p0,(2n),(0n))),p3);cache.set(key,value);return value;
}
function f33(ctx,p0,p1,p2,p3,p4,p5,p6,p7){
  let cache=ctx.get("f33");if(!cache){cache=new Map();ctx.set("f33",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3),String(p4),String(p5),String(p6),String(p7)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(p0,f22(ctx,ints_get(p0,(2n),(0n))),p1),(f22(ctx,ints_get(p0,(2n),(0n)))+(3n)),p2),(f22(ctx,ints_get(p0,(2n),(0n)))+(6n)),p3),(f22(ctx,ints_get(p0,(2n),(0n)))+(7n)),p4),(f22(ctx,ints_get(p0,(2n),(0n)))+(5n)),p5),(f22(ctx,ints_get(p0,(2n),(0n)))+(9n)),p6),(1n),p7);cache.set(key,value);return value;
}
function f34(ctx,p0,p1,p2,p3,p4,p5,p6){
  let cache=ctx.get("f34");if(!cache){cache=new Map();ctx.set("f34",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3),String(p4),String(p5),String(p6)]);if(cache.has(key))return cache.get(key);
  const value=f30(ctx,f33(ctx,p0,(10n),p2,p3,p4,p5,(0n),p6),p1,(0n));cache.set(key,value);return value;
}
function f35(ctx,p0,p1,p2){
  return (((((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(9n))&&(f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(1n))===(-10n)))&&(f26(ctx,p0,p1,p2,(ints_get(p0,(1n),(0n))+(1n)),(0n))===(9n)))&&(f26(ctx,p0,p1,p2,(ints_get(p0,(1n),(0n))+(2n)),(1n))===(-12n)))?f34(ctx,p0,p2,ints_get(p0,(1n),(0n)),(0n),(0n),(ints_get(p0,(1n),(0n))+(1n)),(ints_get(p0,(1n),(0n))+(3n))):((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(2n))?f30(ctx,f33(ctx,p0,(2n),ints_get(p0,(1n),(0n)),(0n),(0n),(0n),(0n),(ints_get(p0,(1n),(0n))+(1n))),p2,(0n)):((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(1n))>(0n))?f30(ctx,f33(ctx,p0,(3n),ints_get(p0,(1n),(0n)),(0n),(0n),(0n),(0n),(ints_get(p0,(1n),(0n))+(1n))),p2,f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(1n))):((((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(9n))&&(f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(1n))===(-13n)))&&(f26(ctx,p0,p1,p2,(ints_get(p0,(1n),(0n))+(1n)),(0n))===(2n)))?f30(ctx,f33(ctx,p0,(12n),ints_get(p0,(1n),(0n)),(0n),(0n),(0n),(0n),(ints_get(p0,(1n),(0n))+(2n))),p2,(0n)):(((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(9n))&&(f26(ctx,p0,p1,p2,(ints_get(p0,(1n),(0n))+(1n)),(0n))===(2n)))?f33(ctx,p0,(7n),ints_get(p0,(1n),(0n)),(0n),(0n),(0n),(0n),(ints_get(p0,(1n),(0n))+(2n))):(((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(1n))||(f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(9n)))?ints_set(f32(ctx,f31(ctx,p0,p2,(1n),ints_get(p0,(1n),(0n)),(0n),(0n),(0n)),(ints_get(p0,(3n),(0n))+(1n)),(0n),(1n)),(1n),(ints_get(p0,(1n),(0n))+(1n))):f27(ctx,p0,(2n))))))));
}
function f36(ctx,p0,p1){
  let cache=ctx.get("f36");if(!cache){cache=new Map();ctx.set("f36",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  let s0;
  const value=((ints_get(p0,(2n),(0n))===(0n))?((ints_get(p0,(1n),(0n))===p1)?ints_set(ints_set(p0,(4n),(s0??=f24(ctx,p0,(2n)))),(0n),(1n)):f27(ctx,p0,(2n))):ints_set(ints_set(p0,(5n),(s0??=f24(ctx,p0,(2n)))),(2n),(ints_get(p0,(2n),(0n))-(1n))));cache.set(key,value);return value;
}
function f37(ctx,p0,p1,p2){
  let s0,s1;
  return (((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(2n))<(0n))||(f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(2n))<f24(ctx,p0,(1n))))?f36(ctx,p0,p2):((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(7n))?f30(ctx,f33(ctx,p0,(5n),ints_get(p0,(1n),(0n)),(s0??=f24(ctx,p0,(2n))),(0n),(0n),(0n),(ints_get(p0,(1n),(0n))+(1n))),p2,f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(3n))):((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(6n))?f30(ctx,f33(ctx,p0,(4n),ints_get(p0,(1n),(0n)),(((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(4n))===(1n))&&((s1??=f24(ctx,p0,(4n)))!==(0n)))?(s1??=f24(ctx,p0,(4n))):(s0??=f24(ctx,p0,(2n)))),(0n),(((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(4n))===(1n))&&((s1??=f24(ctx,p0,(4n)))!==(0n)))?(s0??=f24(ctx,p0,(2n))):(0n)),f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(4n)),(ints_get(p0,(1n),(0n))+(1n))),p2,f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(3n))):f27(ctx,p0,(2n)))));
}
function f38(ctx,p0,p1){
  let s0,s1,s2,s3;
  return (((s0??=f24(ctx,p0,(5n)))===(0n))?f32(ctx,f31(ctx,p0,p1,(3n),(s1??=f24(ctx,p0,(3n))),(s2??=f24(ctx,p0,(6n))),ints_get(p0,(5n),(0n)),(0n)),(ints_get(p0,(3n),(0n))+(1n)),(((s3??=f24(ctx,p0,(9n)))===(1n))?ints_get(p0,(5n),(0n)):(0n)),(1n)):f32(ctx,f31(ctx,f31(ctx,p0,p1,(3n),(s1??=f24(ctx,p0,(3n))),(s2??=f24(ctx,p0,(6n))),ints_get(p0,(5n),(0n)),(0n)),p1,(7n),(s1??=f24(ctx,p0,(3n))),(s0??=f24(ctx,p0,(5n))),(ints_get(p0,(3n),(0n))+(1n)),(0n)),((ints_get(p0,(3n),(0n))+(1n))+(1n)),(((s3??=f24(ctx,p0,(9n)))===(1n))?ints_get(p0,(5n),(0n)):(0n)),(1n)));
}
function f39(ctx,p0,p1,p2,p3){
  let s0,s1,s2;
  return ((p3===(2n))?((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(3n))?ints_set(f32(ctx,p0,ints_get(p0,(5n),(0n)),(0n),(1n)),(1n),(ints_get(p0,(1n),(0n))+(1n))):(s0??=f27(ctx,p0,(2n)))):((p3===(3n))?f32(ctx,f31(ctx,p0,p2,(2n),(s1??=f24(ctx,p0,(3n))),ints_get(p0,(5n),(0n)),(0n),(0n)),(ints_get(p0,(3n),(0n))+(1n)),(0n),(1n)):((p3===(4n))?f38(ctx,p0,p2):((p3===(5n))?((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(5n))?f30(ctx,f33(ctx,p0,(6n),(s1??=f24(ctx,p0,(3n))),(s2??=f24(ctx,p0,(6n))),ints_get(p0,(5n),(0n)),(0n),(0n),(ints_get(p0,(1n),(0n))+(1n))),p2,f26(ctx,p0,p1,p2,(s1??=f24(ctx,p0,(3n))),(3n))):(s0??=f27(ctx,p0,(2n)))):f32(ctx,f31(ctx,p0,p2,(4n),(s1??=f24(ctx,p0,(3n))),(s2??=f24(ctx,p0,(6n))),f24(ctx,p0,(7n)),ints_get(p0,(5n),(0n))),(ints_get(p0,(3n),(0n))+(1n)),(0n),(9n))))));
}
function f40(ctx,p0,p1,p2){
  let cache=ctx.get("f40");if(!cache){cache=new Map();ctx.set("f40",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=f30(ctx,ints_set(ints_set(f28(ctx,p0,(8n)),(f22(ctx,ints_get(p0,(2n),(0n)))+(5n)),(((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(9n))&&(f26(ctx,p0,p1,p2,(ints_get(p0,(1n),(0n))+(1n)),(0n))===(5n)))?(ints_get(p0,(1n),(0n))+(1n)):(0n))),(1n),(((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(9n))&&(f26(ctx,p0,p1,p2,(ints_get(p0,(1n),(0n))+(1n)),(0n))===(5n)))?(ints_get(p0,(1n),(0n))+(2n)):ints_get(p0,(1n),(0n)))),p2,(0n));cache.set(key,value);return value;
}
function f41(ctx,p0,p1,p2){
  return ((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(3n))?ints_set(f32(ctx,f31(ctx,p0,p2,(5n),f24(ctx,p0,(3n)),(0n),(0n),(0n)),(ints_get(p0,(3n),(0n))+(1n)),(0n),(1n)),(1n),(ints_get(p0,(1n),(0n))+(1n))):f40(ctx,p0,p1,p2));
}
function f42(ctx,p0,p1,p2){
  let s0,s1,s2,s3;
  return ((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(3n))?ints_set(f32(ctx,f31(ctx,f31(ctx,p0,p2,(6n),(s0??=f24(ctx,p0,(3n))),ints_get(p0,(5n),(0n)),(s1??=f24(ctx,p0,(6n))),(s2??=f24(ctx,p0,(5n)))),p2,(5n),(s0??=f24(ctx,p0,(3n))),(ints_get(p0,(3n),(0n))+(1n)),((s3??=f24(ctx,p0,(7n)))+(1n)),(0n)),((ints_get(p0,(3n),(0n))+(1n))+(1n)),(0n),(1n)),(1n),(ints_get(p0,(1n),(0n))+(1n))):((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(4n))?f40(ctx,f33(ctx,f31(ctx,p0,p2,(6n),(s0??=f24(ctx,p0,(3n))),ints_get(p0,(5n),(0n)),(s1??=f24(ctx,p0,(6n))),(s2??=f24(ctx,p0,(5n)))),(8n),(s0??=f24(ctx,p0,(3n))),(ints_get(p0,(3n),(0n))+(1n)),((s3??=f24(ctx,p0,(7n)))+(1n)),(0n),(0n),(ints_get(p0,(1n),(0n))+(1n))),p1,p2):f27(ctx,p0,(2n))));
}
function f43(ctx,p0,p1,p2){
  let s0,s1,s2,s3,s4;
  return ((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(4n))?(((f26(ctx,p0,p1,p2,(ints_get(p0,(1n),(0n))+(1n)),(0n))===(9n))&&(f26(ctx,p0,p1,p2,(ints_get(p0,(1n),(0n))+(2n)),(1n))===(-12n)))?f34(ctx,f31(ctx,p0,p2,(8n),(s0??=f24(ctx,p0,(5n))),ints_get(p0,(5n),(0n)),(s1??=f24(ctx,p0,(6n))),(0n)),p2,(s2??=f24(ctx,p0,(3n))),(ints_get(p0,(3n),(0n))+(1n)),((s3??=f24(ctx,p0,(7n)))+(1n)),(ints_get(p0,(1n),(0n))+(1n)),(ints_get(p0,(1n),(0n))+(3n))):(s4??=f27(ctx,p0,(2n)))):((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(1n))===(-11n))?f30(ctx,f33(ctx,f31(ctx,p0,p2,(8n),(s0??=f24(ctx,p0,(5n))),ints_get(p0,(5n),(0n)),(s1??=f24(ctx,p0,(6n))),(0n)),(11n),(s2??=f24(ctx,p0,(3n))),(ints_get(p0,(3n),(0n))+(1n)),((s3??=f24(ctx,p0,(7n)))+(1n)),(0n),(0n),(ints_get(p0,(1n),(0n))+(1n))),p2,(0n)):(s4??=f27(ctx,p0,(2n)))));
}
function f44(ctx,p0,p1){
  return f32(ctx,f31(ctx,p0,p1,(9n),f24(ctx,p0,(3n)),f24(ctx,p0,(6n)),ints_get(p0,(5n),(0n)),f24(ctx,p0,(7n))),(ints_get(p0,(3n),(0n))+(1n)),(0n),(9n));
}
function f45(ctx,p0,p1,p2){
  return ((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))!==(4n))?f27(ctx,p0,(2n)):f33(ctx,p0,(13n),f24(ctx,p0,(3n)),ints_get(p0,(5n),(0n)),(0n),(0n),(0n),(ints_get(p0,(1n),(0n))+(1n))));
}
function f46(ctx,p0,p1,p2){
  return ((((((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))!==(9n))||(f26(ctx,p0,p1,p2,(ints_get(p0,(1n),(0n))+(1n)),(0n))!==(2n)))||(f26(ctx,p0,p1,p2,(ints_get(p0,(1n),(0n))+(2n)),(0n))!==(9n)))||(f26(ctx,p0,p1,p2,(ints_get(p0,(1n),(0n))+(3n)),(0n))!==(3n)))||(f26(ctx,p0,p1,p2,(ints_get(p0,(1n),(0n))+(4n)),(0n))!==(5n)))?f27(ctx,p0,(2n)):f30(ctx,ints_set(ints_set(f28(ctx,f31(ctx,p0,p2,(10n),(ints_get(p0,(1n),(0n))+(2n)),f24(ctx,p0,(6n)),ints_get(p0,(1n),(0n)),(0n)),(14n)),(f22(ctx,ints_get(p0,(2n),(0n)))+(9n)),(ints_get(p0,(3n),(0n))+(1n))),(1n),(ints_get(p0,(1n),(0n))+(5n))),p2,(0n)));
}
function f47(ctx,p0,p1,p2){
  let s0,s1,s2,s3,s4;
  return ((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(4n))?f33(ctx,f31(ctx,p0,p2,(11n),ints_get(p0,(f23(ctx,p2,(s0??=f24(ctx,p0,(9n))))+(3n)),(-1n)),ints_get(p0,(5n),(0n)),(s1??=f24(ctx,p0,(7n))),(s0??=f24(ctx,p0,(9n)))),(13n),(s2??=f24(ctx,p0,(3n))),(s3??=f24(ctx,p0,(6n))),(ints_get(p0,(3n),(0n))+(1n)),((s4??=f24(ctx,p0,(5n)))+(1n)),(0n),(ints_get(p0,(1n),(0n))+(1n))):((f26(ctx,p0,p1,p2,ints_get(p0,(1n),(0n)),(0n))===(3n))?ints_set(f32(ctx,f31(ctx,f31(ctx,p0,p2,(11n),ints_get(p0,(f23(ctx,p2,(s0??=f24(ctx,p0,(9n))))+(3n)),(-1n)),ints_get(p0,(5n),(0n)),(s1??=f24(ctx,p0,(7n))),(s0??=f24(ctx,p0,(9n)))),p2,(12n),(s2??=f24(ctx,p0,(3n))),(s3??=f24(ctx,p0,(6n))),(ints_get(p0,(3n),(0n))+(1n)),((s4??=f24(ctx,p0,(5n)))+(1n))),((ints_get(p0,(3n),(0n))+(1n))+(1n)),(0n),(1n)),(1n),(ints_get(p0,(1n),(0n))+(1n))):f27(ctx,p0,(2n))));
}
function f48(ctx,p0,p1,p2,p3){
  let s0,s1;
  return ((ints_get(p0,(0n),(3n))!==(0n))?p0:(((((ints_get(p0,(1n),(0n))<(0n))||(ints_get(p0,(1n),(0n))>p3))||(ints_get(p0,(2n),(0n))<(0n)))||(ints_get(p0,(2n),(0n))>p3))?(s0??=f27(ctx,p0,(3n))):(((s1??=f24(ctx,p0,(0n)))===(0n))?f35(ctx,p0,p2,p3):(((s1??=f24(ctx,p0,(0n)))===(1n))?f37(ctx,p0,p2,p3):((((s1??=f24(ctx,p0,(0n)))>=(2n))&&((s1??=f24(ctx,p0,(0n)))<=(6n)))?f39(ctx,p0,p2,p3,(s1??=f24(ctx,p0,(0n)))):(((s1??=f24(ctx,p0,(0n)))===(7n))?f41(ctx,p0,p2,p3):(((s1??=f24(ctx,p0,(0n)))===(8n))?f42(ctx,p0,p2,p3):(((s1??=f24(ctx,p0,(0n)))===(9n))?f36(ctx,p0,p3):(((s1??=f24(ctx,p0,(0n)))===(10n))?f43(ctx,p0,p2,p3):(((s1??=f24(ctx,p0,(0n)))===(11n))?f44(ctx,p0,p3):(((s1??=f24(ctx,p0,(0n)))===(12n))?f45(ctx,p0,p2,p3):(((s1??=f24(ctx,p0,(0n)))===(13n))?f46(ctx,p0,p2,p3):(((s1??=f24(ctx,p0,(0n)))===(14n))?f47(ctx,p0,p2,p3):(s0??=f27(ctx,p0,(3n))))))))))))))));
}
function f49(ctx,p0){
  return f29(ctx,ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(p0,(0n),(0n)),(1n),(0n)),(2n),(0n)),(3n),(0n)),(4n),(0n)),(5n),(0n)),(6n),(0n)),(7n),(0n)),(0n),(0n));
}
function f50(ctx,p0,p1,p2,p3){
  return ((((((((ints_get(p1,(0n),(0n))!==(1n))||(p2<(0n)))||(p3<p2))||(p3>ints_get(p1,(1n),(-1n))))||(ints_len(p1)<f53(ints_get(p1,(1n),(-1n)))))||(f25(ctx,p1,ints_get(p1,(1n),(-1n)),(0n))!==(0n)))||(ints_len(p0)<f21((p3-p2))))?f27(ctx,p0,(3n)):iterate((...xs)=>f48(ctx,...xs),((8n)*((p3-p2)+(1n))),ints_set(f49(ctx,p0),(16n),p2),p1,(p3-p2)));
}
function f51(ctx,p0,p1){
  return f50(ctx,p0,p1,(0n),ints_get(p1,(1n),(-1n)));
}
function f52(ctx,p0,p1){
  let cache=ctx.get("f52");if(!cache){cache=new Map();ctx.set("f52",cache);}
  const key=String(p0)+","+String(p1);if(cache.has(key))return cache.get(key);
  const value=(((p0<(0n))||(p0>=(128n)))?(-1n):((p1<(0n))?(p0*(5n)):((p1===(61n))?((p0*(5n))+(1n)):((p1===(62n))?((p0*(5n))+(2n)):((p1===(38n))?((p0*(5n))+(3n)):((p1===(124n))?((p0*(5n))+(4n)):(-1n)))))));cache.set(key,value);return value;
}
function f53(p0){
  return (((7n)*p0)+(15n));
}
function f54(ctx,p0,p1,p2){
  let cache=ctx.get("f54");if(!cache){cache=new Map();ctx.set("f54",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(ints_set(p0,(0n),p1),(4n),p2);cache.set(key,value);return value;
}
function f55(p0,p1,p2,p3,p4){
  return ((((((p1===(9n))&&(p3===(p2+(3n))))&&(ints_get(p0,p2,(-1n))===(108n)))&&(ints_get(p0,(p2+(1n)),(-1n))===(101n)))&&(ints_get(p0,(p2+(2n)),(-1n))===(116n)))?(-10n):(((((p1===(9n))&&(p3===(p2+(2n))))&&(ints_get(p0,p2,(-1n))===(105n)))&&(ints_get(p0,(p2+(1n)),(-1n))===(110n)))?(-11n):((((p1===(8n))&&(p3===(p2+(1n))))&&(ints_get(p0,p2,(-1n))===(61n)))?(-12n):((((((((p1===(9n))&&(p3===(p2+(5n))))&&(ints_get(p0,p2,(-1n))===(109n)))&&(ints_get(p0,(p2+(1n)),(-1n))===(97n)))&&(ints_get(p0,(p2+(2n)),(-1n))===(116n)))&&(ints_get(p0,(p2+(3n)),(-1n))===(99n)))&&(ints_get(p0,(p2+(4n)),(-1n))===(104n)))?(-13n):p4))));
}
function f56(ctx,p0,p1,p2){
  let cache=ctx.get("f56");if(!cache){cache=new Map();ctx.set("f56",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=((ints_get(p0,(2n),(0n))>(0n))?ints_set(ints_set(p0,(((8n)+((7n)*(ints_get(p0,(2n),(0n))-(1n))))+(6n)),p2),(((8n)+((7n)*(ints_get(p0,(2n),(0n))-(1n))))+(1n)),f55(p1,ints_get(p0,((8n)+((7n)*(ints_get(p0,(2n),(0n))-(1n)))),(0n)),ints_get(p0,(((8n)+((7n)*(ints_get(p0,(2n),(0n))-(1n))))+(5n)),p2),p2,ints_get(p0,(((8n)+((7n)*(ints_get(p0,(2n),(0n))-(1n))))+(1n)),(0n)))):p0);cache.set(key,value);return value;
}
function f57(ctx,p0,p1,p2,p3,p4,p5,p6){
  let cache=ctx.get("f57");if(!cache){cache=new Map();ctx.set("f57",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3),String(p4),String(p5),String(p6)]);if(cache.has(key))return cache.get(key);
  const value=(((ints_get(p0,(1n),(0n))<(0n))||((((8n)+((7n)*ints_get(p0,(1n),(0n))))+(6n))>=ints_len(p0)))?f54(ctx,p0,(3n),p6):ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(p0,((8n)+((7n)*ints_get(p0,(1n),(0n)))),p1),(((8n)+((7n)*ints_get(p0,(1n),(0n))))+(1n)),p2),(((8n)+((7n)*ints_get(p0,(1n),(0n))))+(2n)),p3),(((8n)+((7n)*ints_get(p0,(1n),(0n))))+(3n)),p4),(((8n)+((7n)*ints_get(p0,(1n),(0n))))+(4n)),p5),(((8n)+((7n)*ints_get(p0,(1n),(0n))))+(5n)),p6),(((8n)+((7n)*ints_get(p0,(1n),(0n))))+(6n)),p6),(1n),(ints_get(p0,(1n),(0n))+(1n))),(2n),(ints_get(p0,(1n),(0n))+(1n))));cache.set(key,value);return value;
}
function f58(ctx,p0,p1,p2,p3,p4){
  let s0;
  return (((p3===(1n))||(p3===(4n)))?ints_set(ints_set((s0??=f56(ctx,p0,p1,p4)),(2n),(0n)),(3n),p3):ints_set(((((p3===(2n))||(p3===(3n)))||(p3===(5n)))?f57(ctx,(s0??=f56(ctx,p0,p1,p4)),((p3===(2n))?(9n):(1n)),(0n),(-1n),(0n),(0n),p4):f57(ctx,(s0??=f56(ctx,p0,p1,p4)),ints_get(p2,((5n)*f52(ctx,ints_get(p1,p4,(-1n)),((p3===(7n))?ints_get(p1,(p4+(1n)),(-1n)):(-1n)))),(8n)),ints_get(p2,(((5n)*f52(ctx,ints_get(p1,p4,(-1n)),((p3===(7n))?ints_get(p1,(p4+(1n)),(-1n)):(-1n))))+(1n)),(0n)),ints_get(p2,(((5n)*f52(ctx,ints_get(p1,p4,(-1n)),((p3===(7n))?ints_get(p1,(p4+(1n)),(-1n)):(-1n))))+(2n)),(-1n)),ints_get(p2,(((5n)*f52(ctx,ints_get(p1,p4,(-1n)),((p3===(7n))?ints_get(p1,(p4+(1n)),(-1n)):(-1n))))+(3n)),(0n)),ints_get(p2,(((5n)*f52(ctx,ints_get(p1,p4,(-1n)),((p3===(7n))?ints_get(p1,(p4+(1n)),(-1n)):(-1n))))+(4n)),(0n)),p4)),(3n),p3));
}
function f59(ctx,p0,p1,p2){
  return (((ints_get(p0,(1n),(0n))<(0n))||((((8n)+((7n)*ints_get(p0,(1n),(0n))))+(6n))>=ints_len(p0)))?f54(ctx,p0,(3n),p2):ints_set(ints_set(f57(ctx,f56(ctx,p0,p1,p2),(0n),(0n),(-1n),(0n),(0n),p2),(1n),ints_get(p0,(1n),(0n))),(0n),(1n)));
}
function f60(ctx,p0,p1,p2,p3,p4){
  let cache=ctx.get("f60");if(!cache){cache=new Map();ctx.set("f60",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3),String(p4)]);if(cache.has(key))return cache.get(key);
  let s0;
  const value=((ints_get(p0,(0n),(3n))!==(0n))?p0:((p2===(200n))?f54(ctx,p0,(2n),p1):((p2===(201n))?f54(ctx,p0,(2n),ints_get(p0,(((8n)+((7n)*(ints_get(p0,(2n),(0n))-(1n))))+(5n)),p1)):((p1===ints_len(p3))?((p2===(0n))?f59(ctx,p0,p3,p1):(s0??=f54(ctx,p0,(3n),p1))):(((ints_get(p3,p1,(-1n))<(0n))||(ints_get(p3,p1,(-1n))>(65535n)))?(s0??=f54(ctx,p0,(3n),p1)):(((p2>=(101n))&&(p2<=(107n)))?f58(ctx,p0,p3,p4,(p2-(100n)),p1):((((p2>=(0n))&&(p2<=(5n)))||((p2>=(10n))&&(p2<=(15n))))?((((ints_get(p0,(2n),(0n))>(0n))&&(ints_get(p0,(3n),(0n))===(2n)))&&(ints_get(p3,p1,(-1n))===(46n)))?ints_set(p0,((8n)+((7n)*(ints_get(p0,(2n),(0n))-(1n)))),(1n)):p0):(s0??=f54(ctx,p0,(3n),p1)))))))));cache.set(key,value);return value;
}
function f61(ctx,p0,p1,p2,p3,p4){
  return f60(ctx,p0,p1,ints_get(p2,p1,(-1n)),p3,p4);
}
function f62(ctx,p0,p1,p2,p3){
  return ((((ints_len(p0)<(8n))||(ints_len(p1)!==(ints_len(p2)+(1n))))||(ints_len(p3)!==(3200n)))?f54(ctx,p0,(3n),(0n)):iterate((...xs)=>f61(ctx,...xs),ints_len(p1),ints_set(ints_set(ints_set(ints_set(ints_set(p0,(0n),(0n)),(1n),(0n)),(2n),(0n)),(3n),(0n)),(4n),(0n)),p1,p2,p3));
}
function f63(ctx,p0,p1,p2,p3){
  return ((ints_get(p0,(0n),(3n))!==(0n))?p0:ints_set(f60(ctx,p0,p1,f16(ctx,ints_get(p0,(5n),(0n)),ints_get(p2,p1,(-1n)),ints_get(p2,(p1+(1n)),(-1n))),p2,p3),(5n),f16(ctx,ints_get(p0,(5n),(0n)),ints_get(p2,p1,(-1n)),ints_get(p2,(p1+(1n)),(-1n)))));
}
function f64(ctx,p0,p1,p2){
  return (((ints_len(p0)<(8n))||(ints_len(p2)!==(3200n)))?f54(ctx,p0,(3n),(0n)):iterate((...xs)=>f63(ctx,...xs),(ints_len(p1)+(1n)),ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(p0,(0n),(0n)),(1n),(0n)),(2n),(0n)),(3n),(0n)),(4n),(0n)),(5n),(0n)),p1,p2));
}
function f65(){
  return (3200n);
}
function f66(p0){
  return (p0+(3200n));
}
function f67(p0){
  return ((p0*(8n))+(3215n));
}
function f68(p0){
  return ((p0*(28n))+(3238n));
}
function f70(ctx,p0){
  return f23(ctx,p0,(1n));
}
function f71(p0){
  return ((5n)*p0);
}
function f73(ctx,p0,p1,p2){
  let cache=ctx.get("f73");if(!cache){cache=new Map();ctx.set("f73",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=((ints_get(p0,((8n)+((7n)*p2)),(-1n))===(0n))?(0n):(((ints_get(p0,((8n)+((7n)*p2)),(-1n))>=(2n))&&(ints_get(p0,((8n)+((7n)*p2)),(-1n))<=(5n)))?ints_get(p0,((8n)+((7n)*p2)),(-1n)):((((ints_get(p0,(((7n)*p2)+(14n)),(-1n))-ints_get(p0,(((7n)*p2)+(13n)),(-1n)))===(1n))&&(ints_get(p1,ints_get(p0,(((7n)*p2)+(13n)),(-1n)),(-1n))===(61n)))?(13n):((((ints_get(p0,(((7n)*p2)+(14n)),(-1n))-ints_get(p0,(((7n)*p2)+(13n)),(-1n)))===(1n))&&(ints_get(p1,ints_get(p0,(((7n)*p2)+(13n)),(-1n)),(-1n))===(59n)))?(15n):(((((ints_get(p0,(((7n)*p2)+(14n)),(-1n))-ints_get(p0,(((7n)*p2)+(13n)),(-1n)))===(2n))&&(ints_get(p1,ints_get(p0,(((7n)*p2)+(13n)),(-1n)),(-1n))===(102n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(1n)),(-1n))===(110n)))?(10n):(((((ints_get(p0,(((7n)*p2)+(14n)),(-1n))-ints_get(p0,(((7n)*p2)+(13n)),(-1n)))===(2n))&&(ints_get(p1,ints_get(p0,(((7n)*p2)+(13n)),(-1n)),(-1n))===(105n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(1n)),(-1n))===(110n)))?(17n):(((((ints_get(p0,(((7n)*p2)+(14n)),(-1n))-ints_get(p0,(((7n)*p2)+(13n)),(-1n)))===(2n))&&(ints_get(p1,ints_get(p0,(((7n)*p2)+(13n)),(-1n)),(-1n))===(45n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(1n)),(-1n))===(62n)))?(14n):((((((ints_get(p0,(((7n)*p2)+(14n)),(-1n))-ints_get(p0,(((7n)*p2)+(13n)),(-1n)))===(3n))&&(ints_get(p1,ints_get(p0,(((7n)*p2)+(13n)),(-1n)),(-1n))===(108n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(1n)),(-1n))===(101n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(2n)),(-1n))===(116n)))?(16n):(((((((((((ints_get(p0,(((7n)*p2)+(14n)),(-1n))-ints_get(p0,(((7n)*p2)+(13n)),(-1n)))===(8n))&&(ints_get(p1,ints_get(p0,(((7n)*p2)+(13n)),(-1n)),(-1n))===(114n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(1n)),(-1n))===(101n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(2n)),(-1n))===(113n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(3n)),(-1n))===(117n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(4n)),(-1n))===(105n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(5n)),(-1n))===(114n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(6n)),(-1n))===(101n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(7n)),(-1n))===(115n)))?(11n):((((((((((ints_get(p0,(((7n)*p2)+(14n)),(-1n))-ints_get(p0,(((7n)*p2)+(13n)),(-1n)))===(7n))&&(ints_get(p1,ints_get(p0,(((7n)*p2)+(13n)),(-1n)),(-1n))===(101n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(1n)),(-1n))===(110n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(2n)),(-1n))===(115n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(3n)),(-1n))===(117n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(4n)),(-1n))===(114n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(5n)),(-1n))===(101n)))&&(ints_get(p1,(ints_get(p0,(((7n)*p2)+(13n)),(-1n))+(6n)),(-1n))===(115n)))?(12n):((ints_get(p0,((8n)+((7n)*p2)),(-1n))===(9n))?(1n):(6n))))))))))));cache.set(key,value);return value;
}
function f74(ctx,p0,p1,p2){
  let cache=ctx.get("f74");if(!cache){cache=new Map();ctx.set("f74",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(ints_set(p0,(8n),p1),(1n),p2);cache.set(key,value);return value;
}
function f75(p0,p1,p2){
  return ints_get(p0,((((18n)+((10n)*p1))+((5n)*ints_get(p0,(9n),(0n))))+p2),(0n));
}
function f76(ctx,p0,p1,p2){
  let cache=ctx.get("f76");if(!cache){cache=new Map();ctx.set("f76",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(p0,(f23(ctx,p1,ints_get(p0,(9n),(0n)))+(3n)),p2);cache.set(key,value);return value;
}
function f77(ctx,p0,p1,p2,p3){
  return ((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(0n))?ints_set(p0,(0n),(1n)):(((((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))!==(10n))||((ints_get(p0,(1n),(0n))+(2n))>=p3))||(f25(ctx,p1,(ints_get(p0,(1n),(0n))+(1n)),(0n))!==(9n)))||(f73(ctx,p1,p2,(ints_get(p0,(1n),(0n))+(2n)))!==(2n)))?f27(ctx,p0,(2n)):ints_set(ints_set(ints_set(f74(ctx,f31(ctx,p0,p3,(10n),ints_get(p0,(1n),(0n)),(ints_get(p0,(1n),(0n))+(1n)),(0n),(0n)),(1n),(ints_get(p0,(1n),(0n))+(3n))),(9n),(ints_get(p0,(3n),(0n))+(1n))),(4n),((ints_get(p0,(4n),(0n))===(0n))?(ints_get(p0,(3n),(0n))+(1n)):ints_get(p0,(4n),(0n)))),(5n),(ints_get(p0,(5n),(0n))+(1n)))));
}
function f78(ctx,p0,p1,p2,p3){
  let cache=ctx.get("f78");if(!cache){cache=new Map();ctx.set("f78",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(ints_set(ints_set(f74(ctx,p0,p1,p3),(10n),p3),(11n),(0n)),(12n),p2);cache.set(key,value);return value;
}
function f79(ctx,p0,p1,p2,p3){
  return ((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(3n))?f74(ctx,p0,(3n),(ints_get(p0,(1n),(0n))+(1n))):(((((ints_get(p0,(1n),(0n))+(2n))>=p3)||(f25(ctx,p1,ints_get(p0,(1n),(0n)),(0n))!==(9n)))||(f73(ctx,p1,p2,(ints_get(p0,(1n),(0n))+(1n)))!==(5n)))?f27(ctx,p0,(2n)):f78(ctx,p0,(2n),ints_get(p0,(1n),(0n)),(ints_get(p0,(1n),(0n))+(2n)))));
}
function f80(ctx,p0,p1,p2,p3){
  return ((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(14n))?f78(ctx,p0,(4n),ints_get(p0,(1n),(0n)),(ints_get(p0,(1n),(0n))+(1n))):f74(ctx,f76(ctx,p0,p3,ints_get(p0,(1n),(0n))),(5n),ints_get(p0,(1n),(0n))));
}
function f81(ctx,p0,p1,p2,p3,p4){
  return ((p4<=ints_get(p0,(10n),(0n)))?f27(ctx,p0,(2n)):((p2===(2n))?f74(ctx,f31(ctx,p0,p1,(11n),ints_get(p0,(12n),(0n)),ints_get(p0,(10n),(0n)),p4,ints_get(p0,(9n),(0n))),((p3===(3n))?(3n):(1n)),(p4+(1n))):f74(ctx,f76(ctx,f31(ctx,p0,p1,(12n),ints_get(p0,(12n),(0n)),ints_get(p0,(10n),(0n)),p4,ints_get(p0,(9n),(0n))),p1,p4),(5n),p4)));
}
function f82(ctx,p0,p1,p2,p3,p4){
  return (((ints_get(p0,(11n),(0n))===(0n))&&((p4===(2n))?((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(3n))||(f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(4n))):((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))>=(11n))&&(f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))<=(15n)))))?f81(ctx,p0,p3,p4,f73(ctx,p1,p2,ints_get(p0,(1n),(0n))),ints_get(p0,(1n),(0n))):(((((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(0n))||(f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(15n)))||(ints_get(p0,(11n),(0n))<(0n)))||((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(3n))&&(ints_get(p0,(11n),(0n))===(0n))))?f27(ctx,p0,(2n)):ints_set(ints_set(p0,(11n),((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(2n))?(ints_get(p0,(11n),(0n))+(1n)):((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(3n))?(ints_get(p0,(11n),(0n))-(1n)):ints_get(p0,(11n),(0n))))),(1n),(ints_get(p0,(1n),(0n))+(1n)))));
}
function f83(ctx,p0,p1,p2){
  let cache=ctx.get("f83");if(!cache){cache=new Map();ctx.set("f83",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(f74(ctx,p0,(6n),(p2+(1n))),(11n),(0n)),(13n),p2),(14n),p1),(15n),(0n)),(16n),(1n)),(17n),((p1===(15n))?(1n):ints_get(p0,(17n),(0n))));cache.set(key,value);return value;
}
function f84(ctx,p0,p1,p2){
  return ints_set(f74(ctx,ints_set(p0,(f23(ctx,p1,ints_get(p0,(9n),(0n)))+(4n)),p2),(0n),(p2+(1n))),(17n),(0n));
}
function f85(ctx,p0,p1,p2,p3){
  return ((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(15n))?f84(ctx,p0,p3,ints_get(p0,(1n),(0n))):(((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(11n))||(f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(12n)))?f83(ctx,p0,(f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))+(2n)),ints_get(p0,(1n),(0n))):(((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(13n))&&(ints_get(p0,(17n),(0n))===(0n)))?f83(ctx,p0,(15n),ints_get(p0,(1n),(0n))):f27(ctx,p0,(2n)))));
}
function f86(ctx,p0,p1,p2){
  return ((p2<=(ints_get(p0,(13n),(0n))+(1n)))?f27(ctx,p0,(2n)):f74(ctx,f31(ctx,p0,p1,ints_get(p0,(14n),(0n)),ints_get(p0,(13n),(0n)),(ints_get(p0,(13n),(0n))+(1n)),p2,ints_get(p0,(9n),(0n))),(5n),p2));
}
function f87(ctx,p0,p1,p2){
  let cache=ctx.get("f87");if(!cache){cache=new Map();ctx.set("f87",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=(((ints_get(p0,(((7n)*p2)+(15n)),(-1n))===(9n))&&(ints_get(p0,(((7n)*p2)+(28n)),(-1n))===(ints_get(p0,(((7n)*p2)+(27n)),(-1n))+(1n))))&&(ints_get(p1,ints_get(p0,(((7n)*p2)+(27n)),(-1n)),(-1n))===(61n)));cache.set(key,value);return value;
}
function f88(p0){
  return ((((((p0===(2n))||(p0===(4n)))||(p0===(5n)))||(p0===(6n)))||(p0===(7n)))?(1n):(0n));
}
function f89(ctx,p0,p1,p2){
  let cache=ctx.get("f89");if(!cache){cache=new Map();ctx.set("f89",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(ints_set(ints_set(p0,(1n),(p1+(3n))),(15n),p2),(16n),(1n));cache.set(key,value);return value;
}
function f90(ctx,p0,p1,p2,p3){
  return (((ints_get(p0,(11n),(0n))===(0n))&&((((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(11n))||(f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(12n)))||(f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(15n)))||(((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(13n))&&(ints_get(p0,(15n),(0n))===(0n)))&&(ints_get(p0,(17n),(0n))===(0n)))))?f86(ctx,p0,p3,ints_get(p0,(1n),(0n))):((((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(0n))||(f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(15n)))||((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(3n))&&(ints_get(p0,(11n),(0n))===(0n))))?f27(ctx,p0,(2n)):(((((ints_get(p0,(11n),(0n))===(0n))&&(f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(16n)))&&(ints_get(p0,(16n),(0n))===(1n)))&&f87(ctx,p1,p2,ints_get(p0,(1n),(0n))))?f89(ctx,p0,ints_get(p0,(1n),(0n)),(ints_get(p0,(15n),(0n))+(1n))):((((((ints_get(p0,(11n),(0n))===(0n))&&(f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(4n)))&&(ints_get(p0,(15n),(0n))>(0n)))&&(ints_get(p0,(16n),(0n))===(0n)))&&f87(ctx,p1,p2,ints_get(p0,(1n),(0n))))?f89(ctx,p0,ints_get(p0,(1n),(0n)),ints_get(p0,(15n),(0n))):(((((ints_get(p0,(11n),(0n))===(0n))&&(f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(17n)))&&(ints_get(p0,(15n),(0n))>(0n)))&&(ints_get(p0,(16n),(0n))===(0n)))?ints_set(ints_set(ints_set(p0,(15n),(ints_get(p0,(15n),(0n))-(1n))),(16n),(1n)),(1n),(ints_get(p0,(1n),(0n))+(1n))):ints_set(ints_set(ints_set(p0,(11n),((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(2n))?(ints_get(p0,(11n),(0n))+(1n)):((f73(ctx,p1,p2,ints_get(p0,(1n),(0n)))===(3n))?(ints_get(p0,(11n),(0n))-(1n)):ints_get(p0,(11n),(0n))))),(16n),f88(f25(ctx,p1,ints_get(p0,(1n),(0n)),(0n)))),(1n),(ints_get(p0,(1n),(0n))+(1n))))))));
}
function f91(ctx,p0,p1,p2,p3,p4){
  let s0;
  return ((ints_get(p0,(0n),(3n))!==(0n))?p0:(((ints_get(p0,(1n),(0n))<(0n))||(ints_get(p0,(1n),(0n))>p4))?(s0??=f27(ctx,p0,(3n))):((ints_get(p0,(8n),(0n))===(0n))?f77(ctx,p0,p2,p3,p4):((ints_get(p0,(8n),(0n))===(1n))?f79(ctx,p0,p2,p3,p4):(((ints_get(p0,(8n),(0n))===(2n))||(ints_get(p0,(8n),(0n))===(4n)))?f82(ctx,p0,p2,p3,p4,ints_get(p0,(8n),(0n))):((ints_get(p0,(8n),(0n))===(3n))?f80(ctx,p0,p2,p3,p4):((ints_get(p0,(8n),(0n))===(5n))?f85(ctx,p0,p2,p3,p4):((ints_get(p0,(8n),(0n))===(6n))?f90(ctx,p0,p2,p3,p4):(s0??=f27(ctx,p0,(3n)))))))))));
}
function f92(ctx,p0,p1,p2){
  return ((((((ints_get(p1,(0n),(0n))!==(1n))||(ints_get(p1,(1n),(-1n))<(0n)))||(ints_len(p1)<f53(ints_get(p1,(1n),(-1n)))))||(ints_len(p0)<f21(ints_get(p1,(1n),(-1n)))))||(f25(ctx,p1,ints_get(p1,(1n),(-1n)),(0n))!==(0n)))?f27(ctx,p0,(3n)):iterate((...xs)=>f91(ctx,...xs),((4n)*(ints_get(p1,(1n),(-1n))+(1n))),ints_set(f49(ctx,p0),(17n),(0n)),p1,p2,ints_get(p1,(1n),(-1n))));
}
function f93(p0,p1){
  return (((12n)+p0)+((3n)*p1));
}
function f94(ctx,p0,p1){
  let cache=ctx.get("f94");if(!cache){cache=new Map();ctx.set("f94",cache);}
  const key=String(p0)+","+String(p1);if(cache.has(key))return cache.get(key);
  const value=(((3n)*p1)+(p0+(6n)));cache.set(key,value);return value;
}
function f95(ctx,p0,p1,p2,p3){
  let cache=ctx.get("f95");if(!cache){cache=new Map();ctx.set("f95",cache);}
  const key=JSON.stringify([String(p0),String(p1),String(p2),String(p3)]);if(cache.has(key))return cache.get(key);
  const value=ints_get(p0,(((3n)*p2)+(p1+(p3+(6n)))),(0n));cache.set(key,value);return value;
}
function f96(ctx,p0,p1){
  let cache=ctx.get("f96");if(!cache){cache=new Map();ctx.set("f96",cache);}
  const key=JSON.stringify([String(p0),String(p1)]);if(cache.has(key))return cache.get(key);
  const value=ints_set(ints_set(p0,(0n),(2n)),(7n),p1);cache.set(key,value);return value;
}
function f97(ctx,p0,p1,p2,p3){
  return (((ints_get(p0,(6n),(0n))===(0n))||(f95(ctx,p0,p2,ints_get(p0,(6n),(0n)),(2n))===p3))?p0:ints_set(p0,(6n),f95(ctx,p0,p2,ints_get(p0,(6n),(0n)),(1n))));
}
function f98(ctx,p0,p1,p2){
  return ((ints_get(p0,(6n),(0n))>(0n))?ints_set(p0,(3n),ints_get(p0,(6n),(0n))):(((ints_get(p0,(3n),(0n))<(1n))||((f94(ctx,p1,(ints_get(p0,(2n),(0n))+(1n)))+(2n))>=ints_len(p0)))?f96(ctx,p0,ints_get(p0,(5n),(0n))):ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(p0,f94(ctx,p1,(ints_get(p0,(2n),(0n))+(1n))),(0n)),(f94(ctx,p1,(ints_get(p0,(2n),(0n))+(1n)))+(1n)),f95(ctx,p0,p1,ints_get(p0,(3n),(0n)),(0n))),(f94(ctx,p1,(ints_get(p0,(2n),(0n))+(1n)))+(2n)),p2),f94(ctx,p1,ints_get(p0,(3n),(0n))),(ints_get(p0,(2n),(0n))+(1n))),(2n),(ints_get(p0,(2n),(0n))+(1n))),(3n),(ints_get(p0,(2n),(0n))+(1n)))));
}
function f99(ctx,p0,p1,p2,p3){
  return ((ints_get(p0,(0n),(2n))!==(0n))?p0:((((f0(ctx,ints_get(p2,(ints_get(p0,(4n),(0n))+p1),(-1n)))!==(2n))&&(f0(ctx,ints_get(p2,(ints_get(p0,(4n),(0n))+p1),(-1n)))!==(3n)))&&(ints_get(p2,(ints_get(p0,(4n),(0n))+p1),(-1n))!==(46n)))?f96(ctx,p0,ints_get(p0,(5n),(0n))):f98(ctx,iterate((...xs)=>f97(ctx,...xs),(64n),ints_set(p0,(6n),f95(ctx,p0,p3,ints_get(p0,(3n),(0n)),(0n))),p3,ints_get(p2,(ints_get(p0,(4n),(0n))+p1),(-1n))),p3,ints_get(p2,(ints_get(p0,(4n),(0n))+p1),(-1n)))));
}
function f100(p0,p1){
  return ints_set(p0,((8n)+p1),((ints_get(p0,(0n),(2n))===(0n))?ints_get(p0,(3n),(0n)):(0n)));
}
function f101(ctx,p0,p1,p2,p3,p4){
  let s0,s1;
  return ((ints_get(p0,(0n),(2n))!==(0n))?p0:(((((s0??=f25(ctx,p2,p1,(5n)))<(0n))||((s1??=f25(ctx,p2,p1,(6n)))<(s0??=f25(ctx,p2,p1,(5n)))))||((s1??=f25(ctx,p2,p1,(6n)))>ints_len(p3)))?f96(ctx,p0,p1):((((s1??=f25(ctx,p2,p1,(6n)))>(s0??=f25(ctx,p2,p1,(5n))))&&(f0(ctx,ints_get(p3,(s0??=f25(ctx,p2,p1,(5n))),(-1n)))===(2n)))?f100(iterate((...xs)=>f99(ctx,...xs),((s1??=f25(ctx,p2,p1,(6n)))-(s0??=f25(ctx,p2,p1,(5n)))),ints_set(ints_set(ints_set(p0,(3n),(1n)),(4n),(s0??=f25(ctx,p2,p1,(5n)))),(5n),p1),p3,p4),p1):ints_set(p0,((8n)+p1),(0n)))));
}
function f102(p0,p1){
  return ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(p0,(0n),(0n)),(1n),p1),(2n),(1n)),(3n),(1n)),(7n),(0n)),((3n)+(p1+(6n))),(0n)),(p1+(10n)),(0n)),(p1+(11n)),(0n));
}
function f103(p0){
  return ((ints_get(p0,(0n),(2n))===(0n))?ints_set(p0,(0n),(1n)):p0);
}
function f104(ctx,p0,p1,p2){
  return (((((ints_get(p1,(0n),(0n))!==(1n))||(ints_get(p1,(1n),(-1n))<(0n)))||(ints_len(p1)<f53(ints_get(p1,(1n),(-1n)))))||(ints_len(p0)<f93(ints_get(p1,(1n),(-1n)),ints_len(p2))))?f96(ctx,p0,(0n)):f103(iterate((...xs)=>f101(ctx,...xs),(ints_get(p1,(1n),(-1n))+(1n)),f102(p0,ints_get(p1,(1n),(-1n))),p1,p2,ints_get(p1,(1n),(-1n)))));
}
function f105(ctx,p0,p1,p2,p3,p4){
  return (((ints_get(p0,(0n),(2n))!==(0n))||(ints_get(p2,f23(ctx,p4,(p1+(1n))),(0n))!==(10n)))?p0:((((ints_get(p3,((8n)+ints_get(p2,(f23(ctx,p4,(p1+(1n)))+(2n)),(-1n))),(0n))<=(1n))||(((8n)+ints_get(p3,((8n)+ints_get(p2,(f23(ctx,p4,(p1+(1n)))+(2n)),(-1n))),(0n)))>=ints_len(p0)))||(ints_get(p0,((8n)+ints_get(p3,((8n)+ints_get(p2,(f23(ctx,p4,(p1+(1n)))+(2n)),(-1n))),(0n))),(0n))!==(0n)))?f96(ctx,p0,ints_get(p2,(f23(ctx,p4,(p1+(1n)))+(2n)),(-1n))):ints_set(ints_set(p0,((8n)+ints_get(p3,((8n)+ints_get(p2,(f23(ctx,p4,(p1+(1n)))+(2n)),(-1n))),(0n))),(p1+(1n))),(2n),(ints_get(p0,(2n),(0n))+(1n)))));
}
function f106(p0,p1){
  return ints_set(p0,p1,(0n));
}
function f107(ctx,p0,p1,p2,p3){
  return ((((((((((ints_get(p1,(0n),(0n))!==(1n))||(ints_get(p2,(0n),(0n))!==(1n)))||(p3<(0n)))||(p3!==ints_get(p2,(1n),(-1n))))||(ints_get(p1,(3n),(-1n))<(0n)))||(ints_get(p1,(3n),(-1n))>((2n)*p3)))||(ints_len(p1)<f21(p3)))||(ints_get(p2,(2n),(0n))<(1n)))||(ints_len(p0)<((9n)+ints_get(p2,(2n),(0n)))))?f96(ctx,p0,(0n)):f103(iterate((...xs)=>f105(ctx,...xs),ints_get(p1,(3n),(-1n)),((q0,q1)=>{if(q0<=0n)return q1;const r=q1.slice();for(let i=0n;i<q0;i++){const at=i,item=(0n);if(at>=0n&&at<BigInt(r.length))r[Number(at)]=item;}return Object.freeze(r);})(ints_len(p0),p0),p1,p2,p3)));
}
function f108(p0){
  return ((10n)+p0);
}
function f110(p0){
  return ((p0*(32n))+(3250n));
}
function f111(p0){
  return ((p0*(33n))+(3260n));
}
function f112(p0){
  return ((9n)+p0);
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["lexical_class",(p0)=>f0(new Map(),p0)],["lexical_pair",(p0,p1)=>f1(new Map(),p0,p1)],["lexical_singleton",(p0)=>f2(new Map(),p0)],["lexical_symbol",(p0)=>f3(new Map(),p0)],["lexical_prefix",(p0)=>f4(new Map(),p0)],["lexical_start",(p0,p1)=>f5(new Map(),p0,p1)],["lexical_width",f6],["lexical_output",f7],["lexical_span",(p0,p1)=>f8(new Map(),p0,p1)],["lexical_follow",f9],["lexical_trace_next",f10],["lexical_trace_begin_mode",f11],["lexical_trace_begin",(p0,p1)=>f12(new Map(),p0,p1)],["lexical_trace_action",(p0,p1,p2)=>f13(new Map(),p0,p1,p2)],["lexical_trace_continue",f14],["lexical_trace_apply",(p0,p1,p2)=>f15(new Map(),p0,p1,p2)],["lexical_trace_mark",(p0,p1,p2)=>f16(new Map(),p0,p1,p2)],["lexical_trace_step",(p0,p1,p2)=>f17(new Map(),p0,p1,p2)],["lexical_trace",(p0,p1)=>f18(new Map(),p0,p1)],["lexical_trace_units_step",(p0,p1,p2)=>f19(new Map(),p0,p1,p2)],["lexical_trace_units",(p0,p1)=>f20(new Map(),p0,p1)],["pg_workspace",f21],["pg_frame",(p0)=>f22(new Map(),p0)],["pg_address",(p0,p1)=>f23(new Map(),p0,p1)],["pg_field",(p0,p1)=>f24(new Map(),p0,p1)],["pg_fact",(p0,p1,p2)=>f25(new Map(),p0,p1,p2)],["pg_peek",(p0,p1,p2,p3,p4)=>f26(new Map(),p0,p1,p2,p3,p4)],["pg_fail",(p0,p1)=>f27(new Map(),p0,p1)],["pg_phase",(p0,p1)=>f28(new Map(),p0,p1)],["pg_new_frame",(p0,p1,p2)=>f29(new Map(),p0,p1,p2)],["pg_push",(p0,p1,p2)=>f30(new Map(),p0,p1,p2)],["pg_node",(p0,p1,p2,p3,p4,p5,p6)=>f31(new Map(),p0,p1,p2,p3,p4,p5,p6)],["pg_value",(p0,p1,p2,p3)=>f32(new Map(),p0,p1,p2,p3)],["pg_start",(p0,p1,p2,p3,p4,p5,p6,p7)=>f33(new Map(),p0,p1,p2,p3,p4,p5,p6,p7)],["pg_let_begin",(p0,p1,p2,p3,p4,p5,p6)=>f34(new Map(),p0,p1,p2,p3,p4,p5,p6)],["pg_atom",(p0,p1,p2)=>f35(new Map(),p0,p1,p2)],["pg_return",(p0,p1)=>f36(new Map(),p0,p1)],["pg_follow",(p0,p1,p2)=>f37(new Map(),p0,p1,p2)],["pg_binary",(p0,p1)=>f38(new Map(),p0,p1)],["pg_child",(p0,p1,p2,p3)=>f39(new Map(),p0,p1,p2,p3)],["pg_call_argument",(p0,p1,p2)=>f40(new Map(),p0,p1,p2)],["pg_call_next",(p0,p1,p2)=>f41(new Map(),p0,p1,p2)],["pg_call_child",(p0,p1,p2)=>f42(new Map(),p0,p1,p2)],["pg_let_value",(p0,p1,p2)=>f43(new Map(),p0,p1,p2)],["pg_let_body",(p0,p1)=>f44(new Map(),p0,p1)],["pg_match_subject",(p0,p1,p2)=>f45(new Map(),p0,p1,p2)],["pg_match_arm",(p0,p1,p2)=>f46(new Map(),p0,p1,p2)],["pg_match_body",(p0,p1,p2)=>f47(new Map(),p0,p1,p2)],["pg_step",(p0,p1,p2,p3)=>f48(new Map(),p0,p1,p2,p3)],["pg_init",(p0)=>f49(new Map(),p0)],["pg_parse_window",(p0,p1,p2,p3)=>f50(new Map(),p0,p1,p2,p3)],["pg_parse",(p0,p1)=>f51(new Map(),p0,p1)],["pg_punctuation",(p0,p1)=>f52(new Map(),p0,p1)],["pg_token_capacity",f53],["pg_token_error",(p0,p1,p2)=>f54(new Map(),p0,p1,p2)],["pg_token_marker",f55],["pg_token_finish",(p0,p1,p2)=>f56(new Map(),p0,p1,p2)],["pg_token_row",(p0,p1,p2,p3,p4,p5,p6)=>f57(new Map(),p0,p1,p2,p3,p4,p5,p6)],["pg_token_begin",(p0,p1,p2,p3,p4)=>f58(new Map(),p0,p1,p2,p3,p4)],["pg_token_eof",(p0,p1,p2)=>f59(new Map(),p0,p1,p2)],["pg_token_apply",(p0,p1,p2,p3,p4)=>f60(new Map(),p0,p1,p2,p3,p4)],["pg_token_step",(p0,p1,p2,p3,p4)=>f61(new Map(),p0,p1,p2,p3,p4)],["pg_tokens",(p0,p1,p2,p3)=>f62(new Map(),p0,p1,p2,p3)],["frontend_token_step",(p0,p1,p2,p3)=>f63(new Map(),p0,p1,p2,p3)],["frontend_tokens",(p0,p1,p2)=>f64(new Map(),p0,p1,p2)],["frontend_grammar_words",f65],["frontend_token_base",f66],["frontend_graph_base",f67],["frontend_total",f68],["frontend_token_words",f53],["frontend_node_start",(p0)=>f70(new Map(),p0)],["frontend_node_words",f71],["dm_capacity",f21],["dm_tag",(p0,p1,p2)=>f73(new Map(),p0,p1,p2)],["dm_phase",(p0,p1,p2)=>f74(new Map(),p0,p1,p2)],["dm_owner",f75],["dm_header",(p0,p1,p2)=>f76(new Map(),p0,p1,p2)],["dm_open",(p0,p1,p2,p3)=>f77(new Map(),p0,p1,p2,p3)],["dm_type_start",(p0,p1,p2,p3)=>f78(new Map(),p0,p1,p2,p3)],["dm_param",(p0,p1,p2,p3)=>f79(new Map(),p0,p1,p2,p3)],["dm_result",(p0,p1,p2,p3)=>f80(new Map(),p0,p1,p2,p3)],["dm_type_end",(p0,p1,p2,p3,p4)=>f81(new Map(),p0,p1,p2,p3,p4)],["dm_type_scan",(p0,p1,p2,p3,p4)=>f82(new Map(),p0,p1,p2,p3,p4)],["dm_clause_start",(p0,p1,p2)=>f83(new Map(),p0,p1,p2)],["dm_close",(p0,p1,p2)=>f84(new Map(),p0,p1,p2)],["dm_clause",(p0,p1,p2,p3)=>f85(new Map(),p0,p1,p2,p3)],["dm_clause_end",(p0,p1,p2)=>f86(new Map(),p0,p1,p2)],["dm_binding",(p0,p1,p2)=>f87(new Map(),p0,p1,p2)],["dm_expect",f88],["dm_binding_start",(p0,p1,p2)=>f89(new Map(),p0,p1,p2)],["dm_expr_scan",(p0,p1,p2,p3)=>f90(new Map(),p0,p1,p2,p3)],["dm_step",(p0,p1,p2,p3,p4)=>f91(new Map(),p0,p1,p2,p3,p4)],["dm_index",(p0,p1,p2)=>f92(new Map(),p0,p1,p2)],["si_capacity",f93],["si_address",(p0,p1)=>f94(new Map(),p0,p1)],["si_get",(p0,p1,p2,p3)=>f95(new Map(),p0,p1,p2,p3)],["si_fail",(p0,p1)=>f96(new Map(),p0,p1)],["si_seek",(p0,p1,p2,p3)=>f97(new Map(),p0,p1,p2,p3)],["si_finish",(p0,p1,p2)=>f98(new Map(),p0,p1,p2)],["si_char",(p0,p1,p2,p3)=>f99(new Map(),p0,p1,p2,p3)],["si_remember",f100],["si_token",(p0,p1,p2,p3,p4)=>f101(new Map(),p0,p1,p2,p3,p4)],["si_init",f102],["si_complete",f103],["si_index",(p0,p1,p2)=>f104(new Map(),p0,p1,p2)],["si_decl_step",(p0,p1,p2,p3,p4)=>f105(new Map(),p0,p1,p2,p3,p4)],["si_clear",f106],["si_declarations",(p0,p1,p2,p3)=>f107(new Map(),p0,p1,p2,p3)],["si_lookup_capacity",f108],["frontend_symbol_base",f68],["frontend_lookup_base",f110],["frontend_module_total",f111],["si_output_words",f112]])));
