// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="ad1542b570fd0a068cfa112851a60f27bb576278ce12e21f69084a22d379d83d";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function ints(...values){return Object.freeze(values);}
function ints_get(values,index,fallback){
  // For compiler-owned host arrays, converting a valid index is exact.
  const i=Number(index);
  return i>=0&&i<values.length?values[i]:fallback;
}
function f0(p0){
  return ints((4n),(1179403647n),(1n),(2n),(1n),(1n),(1n),(1n),(1n),(0n),(8n),(0n),(2n),(2n),(2n),(62n),(4n),(1n),(8n),(4194480n),(8n),(64n),(8n),(0n),(4n),(0n),(2n),(64n),(2n),(56n),(2n),(2n),(2n),(0n),(2n),(0n),(2n),(0n),(4n),(1n),(4n),(5n),(8n),(0n),(8n),(4194304n),(8n),(4194304n),(8n),p0,(8n),p0,(8n),(4096n),(4n),(1685382481n),(4n),(6n),(8n),(0n),(8n),(0n),(8n),(0n),(8n),(0n),(8n),(0n),(8n),(16n));
}
function f1(p0,p1){
  return ints((72n),(137n),(230n),(186n),p0,(0n),(0n),(0n),(191n),p1,(0n),(0n),(0n),(184n),p1,(0n),(0n),(0n),(15n),(5n),(72n),(131n),(248n),(252n),(116n),(243n),(72n),(133n),(192n),(15n),(142n),(-1n),(72n),(1n),(198n),(72n),(41n),(194n),(117n),(226n));
}
function f2(p0){
  return ((q0,q1,q2,q3,q4,q5)=>{const l0=q0.length;const l1=q1.length;const l2=l0+l1;const l3=q2.length;const l4=q3.length;const l5=l3+l4;const l6=q4.length;const l7=q5.length;const l8=l6+l7;const l9=l5+l8;const l10=l2+l9;const r=Array(l10);let j=0;for(let i0=0;i0<l0;i0++,j++){let v=q0[i0];r[j]=v;}const o2=j;for(let i1=0;i1<l1;i1++,j++){let v=q1[i1];r[j]=v;}const o10=j;for(let i2=0;i2<l3;i2++,j++){let v=q2[i2];r[j]=v;}const o5=j;for(let i3=0;i3<l4;i3++,j++){let v=q3[i3];r[j]=v;}const o9=j;for(let i4=0;i4<l6;i4++,j++){let v=q4[i4];r[j]=v;}const o8=j;for(let i5=0;i5<l7;i5++,j++){let v=q5[i5];r[j]=v;}return Object.freeze(r);})(((p0>=(1n))?ints((72n),(139n),(60n),(36n)):ints()),((p0>=(2n))?ints((72n),(139n),(116n),(36n),(8n)):ints()),((p0>=(3n))?ints((72n),(139n),(84n),(36n),(16n)):ints()),((p0>=(4n))?ints((72n),(139n),(76n),(36n),(24n)):ints()),((p0>=(5n))?ints((76n),(139n),(68n),(36n),(32n)):ints()),((p0>=(6n))?ints((76n),(139n),(76n),(36n),(40n)):ints()));
}
function f3(){
  return ints((72n),(131n),(236n),(48n));
}
function f4(){
  return ints((232n),(-2n),(72n),(133n),(192n),(15n),(132n),(-4n));
}
function f5(){
  return ints((232n),(-3n),(72n),(137n),(4n),(36n));
}
function f6(p0){
  return ints((191n),p0,(0n),(0n),(0n),(184n),(60n),(0n),(0n),(0n),(15n),(5n),(15n),(11n));
}
function f7(p0,p1){
  return ((q0,q1,q2,q3)=>{const l0=q0.length;const l1=q1.length;const l2=q2.length;const l3=q3.length;const l4=l2+l3;const l5=l1+l4;const l6=l0+l5;const r=Array(l6);let j=0;for(let i0=0;i0<l0;i0++,j++){let v=q0[i0];r[j]=v;}const o6=j;for(let i1=0;i1<l1;i1++,j++){let v=q1[i1];r[j]=v;}const o5=j;for(let i2=0;i2<l2;i2++,j++){let v=q2[i2];r[j]=v;}const o4=j;for(let i3=0;i3<l3;i3++,j++){let v=q3[i3];r[j]=v;}return Object.freeze(r);})(ints((0n)),((p0>(0n))?ints((1n)):ints()),(p1?ints((2n),(3n)):ints()),ints((2n),(4n),(5n),(6n),(7n),(8n)));
}
function f8(p0,p1){
  return ((q0,q1,q2,q3,q4)=>{const l0=q0.length;const l1=q1.length;const l2=q2.length;const l3=q3.length;const l4=q4.length;const l5=l3+l4;const l6=l2+l5;const l7=l1+l6;const l8=l0+l7;const r=Array(l8);let j=0;for(let i0=0;i0<l0;i0++,j++){let v=q0[i0];r[j]=v;}const o8=j;for(let i1=0;i1<l1;i1++,j++){let v=q1[i1];r[j]=v;}const o7=j;for(let i2=0;i2<l2;i2++,j++){let v=q2[i2];r[j]=v;}const o6=j;for(let i3=0;i3<l3;i3++,j++){let v=q3[i3];r[j]=v;}const o5=j;for(let i4=0;i4<l4;i4++,j++){let v=q4[i4];r[j]=v;}return Object.freeze(r);})(ints((32n),(0n),(0n),(4n),(21n),(1n),(0n),(3221225534n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(0n)),(p0?ints((21n),(0n),(7n),(0n),(32n),(0n),(0n),(16n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(20n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(6n),(0n),(0n),(2147418112n)):ints()),ints((21n),(0n),(7n),(1n),(32n),(0n),(0n),(16n),(21n),(1n),(0n),(1n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(20n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(6n),(0n),(0n),(2147418112n)),(p1?ints((21n),(0n),(31n),(9n),(32n),(0n),(0n),(16n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(20n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(32n),(21n),(1n),(0n),(3n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(36n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(40n),(21n),(1n),(0n),(34n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(44n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(48n),(21n),(1n),(0n),(4294967295n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(52n),(21n),(1n),(0n),(4294967295n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(56n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(60n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(6n),(0n),(0n),(2147418112n)):ints()),ints((21n),(0n),(1n),(60n),(6n),(0n),(0n),(2147418112n),(6n),(0n),(0n),(2147483648n)));
}
function f9(){
  return ints((184n),(157n),(0n),(0n),(0n),(191n),(38n),(0n),(0n),(0n),(190n),(1n),(0n),(0n),(0n),(49n),(210n),(69n),(49n),(210n),(69n),(49n),(192n),(15n),(5n),(72n),(133n),(192n),(15n),(133n),(-2n),(72n),(131n),(236n),(16n),(102n),(199n),(4n),(36n),(-3n),(0n),(72n),(141n),(5n),(-2n),(72n),(137n),(68n),(36n),(8n),(184n),(61n),(1n),(0n),(0n),(191n),(1n),(0n),(0n),(0n),(49n),(246n),(72n),(137n),(226n),(15n),(5n),(72n),(133n),(192n),(15n),(133n),(-2n),(72n),(131n),(196n),(16n),(233n),(-2n));
}
function f10(){
  return (70n);
}
function f11(){
  return (35n);
}
function f12(){
  return (176n);
}
function f13(p0,p1){
  return ints_get(ints((4n),(1179403647n),(1n),(2n),(1n),(1n),(1n),(1n),(1n),(0n),(8n),(0n),(2n),(2n),(2n),(62n),(4n),(1n),(8n),(4194480n),(8n),(64n),(8n),(0n),(4n),(0n),(2n),(64n),(2n),(56n),(2n),(2n),(2n),(0n),(2n),(0n),(2n),(0n),(4n),(1n),(4n),(5n),(8n),(0n),(8n),(4194304n),(8n),(4194304n),(8n),p0,(8n),p0,(8n),(4096n),(4n),(1685382481n),(4n),(6n),(8n),(0n),(8n),(0n),(8n),(0n),(8n),(0n),(8n),(0n),(8n),(16n)),p1,(0n));
}
function f14(){
  return (40n);
}
function f15(){
  return (43n);
}
function f16(p0,p1,p2){
  return ints_get(ints((72n),(137n),(230n),(186n),p0,(0n),(0n),(0n),(191n),p1,(0n),(0n),(0n),(184n),p1,(0n),(0n),(0n),(15n),(5n),(72n),(131n),(248n),(252n),(116n),(243n),(72n),(133n),(192n),(15n),(142n),(-1n),(72n),(1n),(198n),(72n),(41n),(194n),(117n),(226n)),p2,(0n));
}
function f17(p0){
  return ((p0<=(0n))?(0n):((p0>=(6n))?(29n):(((5n)*p0)-(1n))));
}
function f18(p0,p1){
  return (((p1<(0n))||(p1>=f17(p0)))?(0n):ints_get(ints((72n),(139n),(60n),(36n),(72n),(139n),(116n),(36n),(8n),(72n),(139n),(84n),(36n),(16n),(72n),(139n),(76n),(36n),(24n),(76n),(139n),(68n),(36n),(32n),(76n),(139n),(76n),(36n),(40n)),p1,(0n)));
}
function f19(){
  return (4n);
}
function f20(p0){
  return ints_get(ints((72n),(131n),(236n),(48n)),p0,(0n));
}
function f21(){
  return (8n);
}
function f22(){
  return (14n);
}
function f23(p0){
  return ints_get(ints((232n),(-2n),(72n),(133n),(192n),(15n),(132n),(-4n)),p0,(0n));
}
function f24(){
  return (6n);
}
function f25(){
  return (9n);
}
function f26(p0){
  return ints_get(ints((232n),(-3n),(72n),(137n),(4n),(36n)),p0,(0n));
}
function f28(p0,p1){
  return ints_get(ints((191n),p0,(0n),(0n),(0n),(184n),(60n),(0n),(0n),(0n),(15n),(5n),(15n),(11n)),p1,(0n));
}
function f29(p0,p1){
  return ((((1n)+((p0>(0n))?(1n):(0n)))+(p1?(2n):(0n)))+(6n));
}
function f30(p0,p1,p2){
  return ((p2===(0n))?(0n):(((p0>(0n))&&(p2===(1n)))?(1n):((p1&&(p2===((1n)+((p0>(0n))?(1n):(0n)))))?(2n):((p1&&(p2===((2n)+((p0>(0n))?(1n):(0n)))))?(3n):((p2===(((1n)+((p0>(0n))?(1n):(0n)))+(p1?(2n):(0n))))?(2n):((p2===(((2n)+((p0>(0n))?(1n):(0n)))+(p1?(2n):(0n))))?(4n):((p2===(((3n)+((p0>(0n))?(1n):(0n)))+(p1?(2n):(0n))))?(5n):((p2===(((4n)+((p0>(0n))?(1n):(0n)))+(p1?(2n):(0n))))?(6n):((p2===(((5n)+((p0>(0n))?(1n):(0n)))+(p1?(2n):(0n))))?(7n):((p2===(((6n)+((p0>(0n))?(1n):(0n)))+(p1?(2n):(0n))))?(8n):(9n)))))))))));
}
function f31(p0,p1){
  return (((((16n)+(p0?(32n):(0n)))+(32n))+(p1?(128n):(0n)))+(12n));
}
function f32(p0,p1,p2){
  return ((p2<(16n))?ints_get(ints((32n),(0n),(0n),(4n),(21n),(1n),(0n),(3221225534n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(0n)),p2,(0n)):((p0&&(p2<(48n)))?ints_get(ints((21n),(0n),(7n),(0n),(32n),(0n),(0n),(16n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(20n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(6n),(0n),(0n),(2147418112n)),(p2-(16n)),(0n)):((p2<((48n)+(p0?(32n):(0n))))?ints_get(ints((21n),(0n),(7n),(1n),(32n),(0n),(0n),(16n),(21n),(1n),(0n),(1n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(20n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(6n),(0n),(0n),(2147418112n)),(p2-((16n)+(p0?(32n):(0n)))),(0n)):((p1&&(p2<(((48n)+(p0?(32n):(0n)))+(128n))))?ints_get(ints((21n),(0n),(31n),(9n),(32n),(0n),(0n),(16n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(20n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(32n),(21n),(1n),(0n),(3n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(36n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(40n),(21n),(1n),(0n),(34n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(44n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(48n),(21n),(1n),(0n),(4294967295n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(52n),(21n),(1n),(0n),(4294967295n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(56n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(32n),(0n),(0n),(60n),(21n),(1n),(0n),(0n),(6n),(0n),(0n),(2147483648n),(6n),(0n),(0n),(2147418112n)),(p2-((48n)+(p0?(32n):(0n)))),(0n)):ints_get(ints((21n),(0n),(1n),(60n),(6n),(0n),(0n),(2147418112n),(6n),(0n),(0n),(2147483648n)),(p2-(((48n)+(p0?(32n):(0n)))+(p1?(128n):(0n)))),(0n))))));
}
function f33(){
  return (79n);
}
function f34(){
  return (91n);
}
function f35(p0){
  return ints_get(ints((184n),(157n),(0n),(0n),(0n),(191n),(38n),(0n),(0n),(0n),(190n),(1n),(0n),(0n),(0n),(49n),(210n),(69n),(49n),(210n),(69n),(49n),(192n),(15n),(5n),(72n),(133n),(192n),(15n),(133n),(-2n),(72n),(131n),(236n),(16n),(102n),(199n),(4n),(36n),(-3n),(0n),(72n),(141n),(5n),(-2n),(72n),(137n),(68n),(36n),(8n),(184n),(61n),(1n),(0n),(0n),(191n),(1n),(0n),(0n),(0n),(49n),(246n),(72n),(137n),(226n),(15n),(5n),(72n),(133n),(192n),(15n),(133n),(-2n),(72n),(131n),(196n),(16n),(233n),(-2n)),p0,(0n));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["elf_header",f0],["elf_transfer",f1],["elf_args",f2],["elf_frame",f3],["elf_guard",f4],["elf_result",f5],["elf_exit",f6],["elf_plan",f7],["elf_effect_filter",f8],["elf_effect_setup",f9],["elf_header_len",f10],["elf_header_pairs",f11],["elf_header_width",f12],["elf_header_at",f13],["elf_transfer_len",f14],["elf_transfer_width",f15],["elf_transfer_at",f16],["elf_args_len",f17],["elf_args_at",f18],["elf_frame_len",f19],["elf_frame_at",f20],["elf_guard_len",f21],["elf_guard_width",f22],["elf_guard_at",f23],["elf_result_len",f24],["elf_result_width",f25],["elf_result_at",f26],["elf_exit_len",f22],["elf_exit_at",f28],["elf_plan_len",f29],["elf_plan_at",f30],["elf_effect_filter_len",f31],["elf_effect_filter_at",f32],["elf_effect_setup_len",f33],["elf_effect_setup_width",f34],["elf_effect_setup_at",f35]])));
