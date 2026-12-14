// Conservative integer argument boxes shared by cost estimation and
// machine range admission. Each extracted bound follows from a required
// conjunct. Missing bounds remain undefined; no synthetic ABI is imposed.
const min=(a,b)=>a===undefined||b<a?b:a;
const max=(a,b)=>a===undefined||b>a?b:a;
function literal(e){
  if(e.type!=="int")return;
  if(e.op==="literal")return BigInt(e.value);
  if(e.op==="neg"&&e.args[0].op==="literal")return -BigInt(e.args[0].value);
}
export function nativeIntegerBox(fn,initial=[undefined,undefined]){
  const box=new Map(fn.parameters.filter(p=>p.type==="int").map(p=>[p.name,[...initial]]));
  const seen=new Set(),pending=[...fn.requires];let extracted=0,complete=true;
  while(pending.length){
    const e=pending.pop();
    if(seen.has(e))continue;seen.add(e);
    if(e.op==="and"){pending.push(...e.args);continue;}
    if(e.op==="literal"&&e.type==="bool"&&e.value===true)continue;
    if(!["lt","lte","gt","gte","eq"].includes(e.op)){complete=false;continue;}
    let [a,b]=e.args,op=e.op,k=literal(b);
    if(a.op!=="var"||k===undefined){
      [a,b]=[b,a];k=literal(b);op=({lt:"gt",lte:"gte",gt:"lt",gte:"lte",eq:"eq"})[op];
    }
    if(a.op!=="var"||k===undefined||!box.has(a.name)){complete=false;continue;}
    const [lo,hi]=box.get(a.name);
    box.set(a.name,[op==="gt"?max(lo,k+1n):op==="gte"||op==="eq"?max(lo,k):lo,
      op==="lt"?min(hi,k-1n):op==="lte"||op==="eq"?min(hi,k):hi]);extracted++;
  }
  return {box,extracted,complete,empty:[...box.values()].some(([lo,hi])=>lo!==undefined&&hi!==undefined&&lo>hi)};
}
