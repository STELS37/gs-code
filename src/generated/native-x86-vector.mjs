// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="c6602c8efd7e8da0a991eb4ad58590ca90ca6b47dc43a0e1e8b7ddfb33735828";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function ints(...values){return Object.freeze(values);}
function u32_and(a,b){return BigInt.asUintN(32,a)&BigInt.asUintN(32,b);}
function f0(ctx,p0){
  let cache=ctx.get("f0");if(!cache){cache=new Map();ctx.set("f0",cache);}
  const key=p0;if(cache.has(key))return cache.get(key);
  const value=((p0<(8n))?(1n):(0n));cache.set(key,value);return value;
}
function f1(ctx,p0,p1,p2,p3,p4,p5,p6,p7){
  return ints((196n),(((((128n)*f0(ctx,p4))+((64n)*f0(ctx,p6)))+((32n)*f0(ctx,p7)))+p0),(((((128n)*p3)+((8n)*((15n)-p5)))+((4n)*p2))+p1));
}
function f2(ctx,p0,p1,p2,p3,p4,p5,p6,p7,p8){
  return ints((98n),((((((128n)*f0(ctx,p3))+((64n)*f0(ctx,p5)))+((32n)*f0(ctx,p6)))+(16n))+p0),(p1+((p4*(-8n))+(((128n)*p2)+(124n)))),(((72n)+p7)+(p8?(128n):(0n))));
}
function f3(p0,p1,p2){
  return (p2?(((8n)*u32_and(p0,(7n)))+(4n)):(((192n)+((8n)*u32_and(p0,(7n))))+u32_and(p1,(7n))));
}
function f4(p0,p1){
  return (((128n)+((8n)*u32_and(p0,(7n))))+u32_and(p1,(7n)));
}
function f5(){
  return ints((83n),(82n),(49n),(192n),(15n),(162n),(131n),(248n),(7n),(15n),(130n),(-2n),(184n),(1n),(0n),(0n),(0n),(15n),(162n),(129n),(225n),(0n),(0n),(0n),(24n),(129n),(249n),(0n),(0n),(0n),(24n),(15n),(133n),(-2n),(49n),(201n),(15n),(1n),(208n),(137n),(193n),(131n),(224n),(6n),(131n),(248n),(6n),(15n),(133n),(-2n),(65n),(137n),(201n),(184n),(7n),(0n),(0n),(0n),(49n),(201n),(15n),(162n),(247n),(195n),(32n),(0n),(0n),(0n),(15n),(132n),(-2n));
}
function f6(){
  return ints((65n),(129n),(225n),(230n),(0n),(0n),(0n),(65n),(129n),(249n),(230n),(0n),(0n),(0n),(15n),(133n),(-2n),(247n),(195n),(0n),(0n),(1n),(0n),(15n),(132n),(-2n));
}
function f7(){
  return ints((90n),(91n));
}
function f8(){
  return ints((69n),(49n),(255n));
}
function f9(){
  return ints((65n),(191n),(8n),(0n),(0n),(0n));
}
function f10(){
  return ints((65n),(191n),(16n),(0n),(0n),(0n));
}
function f11(){
  return ints((73n),(1n),(248n),(69n),(49n),(201n));
}
function f12(){
  return ints((197n),(252n),(119n),(184n),(1n),(0n),(0n),(0n),(49n),(210n),(195n));
}
function f13(p0){
  return ints((76n),(137n),(216n),(76n),(41n),(200n),(72n),(131n),(248n),p0);
}
function f14(){
  return ints((184n),(255n),(255n),(0n),(0n),(197n),(248n),(146n),(200n));
}
function f15(){
  return ints((137n),(193n),(184n),(1n),(0n),(0n),(0n),(211n),(224n),(255n),(200n),(197n),(248n),(146n),(200n));
}
function f16(){
  return ints((49n),(192n),(197n),(248n),(146n),(200n));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["xv_rex_inv",(p0)=>f0(new Map(),p0)],["xv_vex3",(p0,p1,p2,p3,p4,p5,p6,p7)=>f1(new Map(),p0,p1,p2,p3,p4,p5,p6,p7)],["xv_evex512_mask",(p0,p1,p2,p3,p4,p5,p6,p7,p8)=>f2(new Map(),p0,p1,p2,p3,p4,p5,p6,p7,p8)],["xv_modrm",f3],["xv_sib",f4],["xv_probe_avx",f5],["xv_probe_avx512",f6],["xv_probe_restore",f7],["xv_context_none",f8],["xv_context_avx2",f9],["xv_context_avx512",f10],["xv_vector_start",f11],["xv_return_success",f12],["xv_remaining",f13],["xv_mask16_full",f14],["xv_mask16_tail",f15],["xv_mask16_clear",f16]])));
