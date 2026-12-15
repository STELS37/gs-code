// Exact value equality shared by typed native values and their wire encoding.
import {isNativeSequence,isNativePersistentSequence,knownNativeSequence,nativeSequenceCommonEdge} from "./native-persistent-sequence.mjs";
export const nativeFlatEqual=function nativeEqual(a,b){
  if(a===b)return true;
  return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
};
export function nativeEqual(a,b){
  if(a===b)return true;
  if(!isNativeSequence(a)||!isNativeSequence(b)||a.length!==b.length)return false;
  const x=knownNativeSequence(a),y=knownNativeSequence(b);
  if(x&&y)return nativeSequenceCommonEdge(x,y)===a.length;
  if(isNativePersistentSequence(a)||isNativePersistentSequence(b))
    return nativeSequenceCommonEdge(a,b)===a.length;
  return nativeFlatEqual(a,b);
}
