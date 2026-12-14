// Shared independent expectations for native execution fixtures. These
// use source-level direct iteration, not recurrence or machine lowering.
export const dynamicEventNames=Object.freeze(["event_pulse","event_threshold","event_down","event_stride",
  "event_reverse","event_sparse_pulse","event_virtual","event_dual","event_weighted"]);
export const computedGuardNames=Object.freeze(["event_guard_polynomial","event_guard_equality"]);
export const arithmeticObservationNames=Object.freeze(["shared_product","shared_square","shared_factor","shared_wrapped","shared_bridge"]);
export const eventProjectionNames=Object.freeze([...dynamicEventNames,...computedGuardNames,...arithmeticObservationNames]);
export function eventReference(name,values){
  const [n,c=0n,d=0n,w=0n]=values;
  if(name==="event_guard_polynomial"||name==="event_guard_equality"){
    const condition=name==="event_guard_polynomial"?n*n+c<d*w:n*c+d===w;
    return condition?n+2n*c+3n*d+4n*w:n-2n*c+3n*d-4n*w;
  }
  if(arithmeticObservationNames.includes(name)){
    if(name==="shared_wrapped")return n<0n||n>=46340n?0n:n*n+(c===0n?0n:c<1n?n:c<2n?-1n:2n);
    if(name==="shared_bridge"){
      const v=n*n+c;return v<0n?v-3n:v<10n?2n*v+5n:v<20n?3n*v+7n:4n*v+11n;
    }
    if(d===0n)return 0n;
    if(name==="shared_factor")return d<1n?n*c+n:d<2n?n*n*c+c:n*c*c-1n;
    const v=name==="shared_square"?(n+c)**2n:n*c;
    return v+(d<1n?n:d<2n?c:d<3n?-1n:2n);
  }
  let a=0n;
  for(let i=0n;i<n;i++){
    const inc=i%2n===0n?2n:1n;
    switch(name){
      case "event_pulse":a+=inc+(i===c?100n:0n);break;
      case "event_threshold":a+=inc+(a<c?0n:100n);break;
      case "event_down":a-=inc+(a<c?100n:0n);break;
      case "event_stride":a+=inc+(3n*i<c?0n:10n);break;
      case "event_reverse":a+=inc+(c<3n*i?10n:0n);break;
      case "event_sparse_pulse":a+=inc+(3n*i===c?100n:0n);break;
      case "event_virtual":a+=inc+(i+7n<c?0n:10n);break;
      case "event_dual":a+=inc+(i<c?0n:10n)+(i<d?0n:20n);break;
      case "event_weighted":a+=(i%2n===0n?i:i*i)+(i<c?0n:3n*i);break;
      default:throw Error(name);
    }
  }
  return a;
}
export function eventCases(name,width=32){
  let seed=0x9e3779b9n;
  const rnd=m=>BigInt.asUintN(32,seed=seed*1664525n+1013904223n)%m,
    clamp=(x,lo,hi)=>x<lo?lo:x>hi?hi:x;
  const edges=[-10n,-1n,0n,1n,2n,3n,4n,5n,6n,7n,8n,9n,10n,11n,99n,1000n];
  return Array.from({length:96},(_,j)=>{
    let values;
    if(arithmeticObservationNames.includes(name)){
      const bound=1n<<BigInt(width-1),m=j%4===0?0n:j%4===1?1n:j%4===2?-1n:rnd(21n)-10n,
        limit=name==="shared_factor"||name==="shared_bridge"?100n:1000n;
      if(name==="shared_wrapped"){
        const edges=[-bound,-bound+1n,-1n,0n,1n,46338n,46339n,46340n,46341n,bound-1n];
        values=[j<edges.length?edges[j]:j%3===0?BigInt.asIntN(width,rnd(1n<<32n)):rnd(46340n),m];
      }else{
        const x=j%6===0?limit:j%6===1?-limit:rnd(2n*limit+1n)-limit,
          y=j%6===2?limit:j%6===3?-limit:rnd(2n*limit+1n)-limit;
        values=name==="shared_bridge"?[j%3===0?BigInt(j%7-3):x,j%3===0?BigInt(j%23-12):y]:[x,y,m];
      }
    }else if(computedGuardNames.includes(name)){
      const x=j<8?BigInt(j-4):rnd(201n)-100n,y=rnd(201n)-100n,z=rnd(201n)-100n;
      values=[x,y,z,name==="event_guard_equality"&&j%3===0?clamp(x*y+z,-100n,100n):rnd(201n)-100n];
    }else{
      const limit=name==="event_weighted"?50n:1000n,min=name==="event_weighted"?0n:-10n,
        lo=name==="event_down"?-1000n:min,hi=name==="event_down"?10n:limit,
        n=clamp(j<edges.length?edges[j]:rnd(limit-min+1n)+min,min,limit),
        boundary=name==="event_threshold"?3n*(n/2n)+2n*(n%2n):name==="event_down"?-(3n*(n/2n)+2n*(n%2n)):
          name==="event_stride"||name==="event_reverse"||name==="event_sparse_pulse"?3n*n:name==="event_virtual"?n+7n:n,
        c=clamp(j%4===0?boundary-1n:j%4===1?boundary:j%4===2?boundary+1n:rnd(hi-lo+1n)+lo,lo,hi),
        d=clamp(j%3===0?c:j%3===1?c-1n:rnd(1011n)-10n,-10n,1000n);
      values=name==="event_dual"?[n,c,d]:[n,c];
    }
    return {name,values,expected:eventReference(name,values)};
  });
}
