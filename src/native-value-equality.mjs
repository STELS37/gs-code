// Exact value equality shared by typed native values and their wire encoding.
import {isNativeSequence,isNativePersistentSequence,knownNativeSequence,nativeSequenceCommonEdge} from "./native-persistent-sequence.mjs";
export const nativeFlatEqual=function nativeEqual(a,b){
  if(a===b)return true;
  if(Array.isArray(a)||Array.isArray(b))
    return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  if(!a||!b||typeof a!=="object"||typeof b!=="object")return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&nativeEqual(a[k],b[k]));
};
// Structural sequence modules select this recursive equality ABI; integer
// and existing flat record modules keep their smaller generated kernel.
export const nativeStructuralFlatEqual=function nativeEqual(a,b){
  if(a===b)return true;
  const choice=Symbol.for("gs-code/native-choice-type"),ca=a?.[choice],cb=b?.[choice];
  if(ca||cb)return ca===cb&&a.tag===b.tag&&nativeEqual(a.value,b.value);
  const brand=Symbol.for("gs-code/native-sequence-type"),ta=a?.[brand],tb=b?.[brand];
  if(ta||tb)return ta===tb&&nativeEqual(a.values,b.values);
  if(Array.isArray(a)||Array.isArray(b))
    return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]||nativeEqual(v,b[i]));
  if(!a||!b||typeof a!=="object"||typeof b!=="object")return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&nativeEqual(a[k],b[k]));
};
export function nativeEqual(a,b){
  if(a===b)return true;
  const choice=Symbol.for("gs-code/native-choice-type"),ca=a?.[choice],cb=b?.[choice];
  if(ca||cb)return ca===cb&&a.tag===b.tag&&nativeEqual(a.value,b.value);
  const brand=Symbol.for("gs-code/native-sequence-type"),ta=a?.[brand],tb=b?.[brand];
  if(ta||tb)return ta===tb&&a.values.length===b.values.length&&nativeSequenceCommonEdge(a.values,b.values,false,a.values.length,nativeEqual)===a.values.length;
  const seqA=isNativeSequence(a),seqB=isNativeSequence(b);
  if(!seqA&&!seqB){
    if(!a||!b||typeof a!=="object"||typeof b!=="object")return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&nativeEqual(a[k],b[k]));
  }
  if(!seqA||!seqB||a.length!==b.length)return false;
  const x=knownNativeSequence(a),y=knownNativeSequence(b);
  if(x&&y)return nativeSequenceCommonEdge(x,y)===a.length;
  if(isNativePersistentSequence(a)||isNativePersistentSequence(b))
    return nativeSequenceCommonEdge(a,b)===a.length;
  return a.every((v,i)=>v===b[i]||nativeEqual(v,b[i]));
}
