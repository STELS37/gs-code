// Exact graph fragment of integer affine constraints. An edge u -> v
// means x_v - x_u <= weight. The distinguished origin has value zero.
// Bellman-Ford produces either integral potentials or a negative cycle.
// A cycle is translated to the existing elimination certificate rules.
export function solveDifferenceRows(rows,width,tick,{certificates=false}={}){
  const origin=width,vertices=width+1,edges=[];
  for(const row of rows){
    let from=origin,to=origin,positive=false,negative=false;
    tick(row.a.length+1);
    for(let i=0;i<row.a.length;i++){
      const c=row.a[i];
      if(c===0n)continue;
      if(c===1n&&!positive){to=i;positive=true;}
      else if(c===-1n&&!negative){from=i;negative=true;}
      else return undefined; // Let the general affine kernel handle it.
    }
    if(!positive&&!negative){
      if(row.b<0n)return {status:"unsat",contradiction:row};
      continue;
    }
    edges.push({from,to,weight:row.b,row});
  }
  const distance=Array(vertices).fill(0n),predecessor=Array(vertices);
  const charge=v=>tick(1+Math.ceil((v<0n?-v:v).toString(2).length/64));
  let last=-1;
  for(let pass=0;pass<vertices;pass++){
    last=-1;
    for(const edge of edges){
      charge(distance[edge.from]);charge(edge.weight);
      const candidate=distance[edge.from]+edge.weight;
      if(candidate<distance[edge.to]){
        distance[edge.to]=candidate;predecessor[edge.to]=edge;last=edge.to;
      }
    }
    if(last<0){
      const zero=distance[origin];
      return {status:"sat",values:distance.slice(0,width).map(v=>v-zero)};
    }
  }
  // The last relaxed vertex is downstream of a negative cycle. Walk
  // predecessor links into it, then recover only the simple cycle.
  let current=last;
  for(let i=0;i<vertices;i++){
    tick();const e=predecessor[current];
    if(!e)return undefined;
    current=e.from;
  }
  const start=current,cycle=[];
  do{
    tick();const e=predecessor[current];
    if(!e||cycle.length>=vertices)return undefined;
    cycle.push(e);current=e.from;
  }while(current!==start);
  cycle.reverse();
  // Rotate a cycle through the distinguished origin so that every
  // intermediate cancellation is an actual variable in the obligation.
  const rotation=cycle.findIndex(e=>e.from===origin);
  if(rotation>0)cycle.push(...cycle.splice(0,rotation));
  let total=0n;
  for(const edge of cycle){charge(total);charge(edge.weight);total+=edge.weight;}
  if(total>=0n)return undefined;
  let trace=cycle[0].row.trace;
  if(certificates){
    for(let i=1;i<cycle.length;i++){
      const pivot=cycle[i].from;
      if(pivot===origin)return undefined;
      trace={kind:"eliminate",parents:[trace,cycle[i].row.trace],pivot};
    }
  }
  return {status:"unsat",contradiction:{a:Array(width).fill(0n),b:total,...(certificates?{trace}:{})}};
}
