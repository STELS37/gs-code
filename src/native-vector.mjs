// Shared exact logical display commands, independent of the paint toolkit.
import {nativeFunctions as k,semanticHash} from "../scripts/legacy-archive/generated/native-vector.mjs";
import {nativePathTopology} from "./native-path.mjs";
export const vectorKernelHash=semanticHash;
export const vectorCoordinates=Object.freeze(["x1","y1","x2","y2"]);
export const vectorKinds=Object.freeze(["rect","ellipse","line","bezier","path"]);
export const curveCoordinates=Object.freeze(["x1","y1","cx1","cy1","cx2","cy2","x2","y2"]);
export const vectorCoordinateKeys=(kind,segments)=>kind==="path"?nativePathTopology(segments).keys:kind==="bezier"?curveCoordinates:vectorCoordinates;
export function vectorGeometryVisible(kind,coords){
  if(kind==="bezier"||kind==="path")return coords.some((v,i)=>v!==coords[i%2]);
  return kind==="line"?(coords[0]!==coords[2]||coords[1]!==coords[3]):coords[0]!==coords[2]&&coords[1]!==coords[3];
}
const valid=value=>typeof value==="string"&&/^(0|-?[1-9][0-9]*)$/.test(value);
export function boundedVectorCoordinate(value,limit){
  if(!valid(value))throw new Error("Invalid exact vector coordinate");
  // Only the equivalence class of an out-of-viewport integer matters.
  // Do not allocate a huge BigInt merely to discard it after clamping.
  const representative=value[0]==="-"?-1n:value.length>String(limit).length?limit+1n:BigInt(value);
  return k.vector_coord(representative,limit);
}
export function createNativeVectorShape(scene,spec,read){
  const keys=vectorCoordinateKeys(spec.kind,spec.segments);
  const values=Object.fromEntries(keys.map(key=>{
    const v=spec.coordinates[key];return [key,v.binding===undefined?v.literal:read(v.binding)];
  }));
  let visible=spec.when===undefined||read(spec.when),previous;
  const width=BigInt(scene.width),height=BigInt(scene.height);
  function resolve(){
    const p=keys.map((key,i)=>boundedVectorCoordinate(values[key],i%2?height:width));
    if(spec.kind!=="line"&&spec.kind!=="bezier"&&spec.kind!=="path"){
      const [a,b,c,d]=p;
      p[0]=k.vector_lower(a,c);p[1]=k.vector_lower(b,d);
      p[2]=k.vector_upper(a,c);p[3]=k.vector_upper(b,d);
    }
    const coords=p.map(Number);
    const shown=visible&&vectorGeometryVisible(spec.kind,coords);
    if(previous&&previous.visible===shown&&previous.coords.every((v,i)=>v===coords[i]))return null;
    return previous=Object.freeze({coords:Object.freeze(coords),visible:shown});
  }
  return Object.freeze({
    set(slot,value){
      if(slot==="visible"){
        if(typeof value!=="boolean")throw new Error("Invalid vector visibility");
        if(visible===value)return false;
        visible=value;return true;
      }
      if(!Object.hasOwn(values,slot)||!valid(value))throw new Error("Invalid vector coordinate update");
      if(values[slot]===value)return false;
      values[slot]=value;return true;
    },
    resolve,
    current:()=>previous,
    enabled:()=>visible
  });
}
