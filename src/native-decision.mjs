// Shared reduced ordered decision DAG. Clients own typed terminals, guard
// ordering and the work budget; equal branches and cofactors are interned.
export const nativeDecisionSide=(n,g,yes)=>n.kind==="branch"&&n.guard.key===g.key?(yes?n.yes:n.no):n;
export function createNativeDecisionGraph({yes,no,allocate,tick,earlier=(a,b)=>a.key<b.key}){
  const branches=new Map(),combinations=new Map();
  const ordered=nodes=>nodes.reduce((g,n)=>n.kind==="branch"&&(!g||earlier(n.guard,g))?n.guard:g,undefined);
  function branch(guard,a,b){
    if(a===b)return a;
    const key=JSON.stringify([guard.key,a.id,b.id]);
    if(!branches.has(key))branches.set(key,allocate({kind:"branch",guard,yes:a,no:b}));
    return branches.get(key);
  }
  function ite(c,a,b){
    if(c.kind==="boolean")return c.value?a:b;
    if(a===b)return a;
    if(a===yes&&b===no)return c;
    const key=c.id+":"+a.id+":"+b.id;
    if(combinations.has(key))return combinations.get(key);
    tick();
    const g=ordered([c,a,b]);
    const out=branch(g,ite(nativeDecisionSide(c,g,true),nativeDecisionSide(a,g,true),nativeDecisionSide(b,g,true)),
      ite(nativeDecisionSide(c,g,false),nativeDecisionSide(a,g,false),nativeDecisionSide(b,g,false)));
    combinations.set(key,out);return out;
  }
  return {branch,ite,ordered};
}
