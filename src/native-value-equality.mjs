// Exact value equality shared by typed native values and their wire encoding.
export function nativeEqual(a,b){
  if(a===b)return true;
  return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
}
