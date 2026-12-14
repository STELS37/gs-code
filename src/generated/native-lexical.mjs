// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="0b3e0a62d439015ccf8f7ea3abd38a9ef3495b32bc788c7d2b60747a4a694c05";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function f0(p0){
  return (((((((((((((p0>=(9n))&&(p0<=(13n)))||(p0===(32n)))||(p0===(160n)))||(p0===(5760n)))||((p0>=(8192n))&&(p0<=(8202n))))||(p0===(8232n)))||(p0===(8233n)))||(p0===(8239n)))||(p0===(8287n)))||(p0===(12288n)))||(p0===(65279n)))?(1n):(((((p0>=(65n))&&(p0<=(90n)))||((p0>=(97n))&&(p0<=(122n))))||(p0===(95n)))?(2n):(((p0>=(48n))&&(p0<=(57n)))?(3n):((((((((((((((p0===(40n))||(p0===(41n)))||(p0===(43n)))||(p0===(42n)))||(p0===(45n)))||(p0===(33n)))||(p0===(60n)))||(p0===(62n)))||(p0===(44n)))||(p0===(58n)))||(p0===(59n)))||(p0===(61n)))||(p0===(63n)))?(4n):(0n)))));
}
function f1(p0,p1){
  return ((((((p0===(45n))||(p0===(61n)))&&(p1===(62n)))||(((((p0===(61n))||(p0===(33n)))||(p0===(60n)))||(p0===(62n)))&&(p1===(61n))))||((p0===(38n))&&(p1===(38n))))||((p0===(124n))&&(p1===(124n))));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["lexical_class",f0],["lexical_pair",f1]])));
