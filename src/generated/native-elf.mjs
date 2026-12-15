// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="ce85b7afc164b32f1d9ea3784bf0de770fca03482aee41cab3c633a8c561f178";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function ints(...values){return Object.freeze(values);}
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
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["elf_header",f0],["elf_transfer",f1],["elf_args",f2],["elf_frame",f3],["elf_guard",f4],["elf_result",f5],["elf_exit",f6],["elf_plan",f7]])));
