// Construct integer product witnesses from difference constraints.
// The ordinary typed isolator owns arithmetic normalization. This module
// only schedules that exact relation graph; it is NOT a proof authority.
import {mapNativeExpressionGraph,nativeExpressionObjectHash,shareNativeExpressionRoots,evaluateNativeGraph} from "./native-expression-graph.mjs";

// Distances are shared typed expressions, not copies of path trees. For
// every edge u -> v of weight c, the original constraint is v <= u+c.
// N-1 synchronous relaxations suffice for N vertices without a negative
// cycle. All initial distances are finite: the baseline provides the
// implicit super-source edges. Subtracting the origin distance restores
// the fixed zero coordinate without changing any difference. Infeasible
// or unsupported obligations still fail the independent original proof.
export function nativeDifferenceProduct({fields,entries,base,isolate,preserveBaseline=true}){
  if(fields.length<2)return;
  // Never invoke the graph interner during ES module initialization.
  // Existing evaluator/model import cycles must remain order independent.
  const share=node=>shareNativeExpressionRoots([node])[0];
  const literal=value=>share({op:"literal",type:"int",value:String(value)});
  const zero=literal(0);
  const integer=node=>node.op==="literal"&&node.type==="int";
  const operation=(op,type,...args)=>share({op,type,args});
  const neg=value=>integer(value)?literal(-BigInt(value.value)):
    value.op==="neg"?value.args[0]:
    value.op==="add"&&integer(value.args[1])?add(neg(value.args[0]),literal(-BigInt(value.args[1].value))):
    value.op==="sub"&&integer(value.args[1])?add(neg(value.args[0]),value.args[1]):
    operation("neg","int",value);
  const add=(a,b)=>{
    if(integer(a)&&integer(b))return literal(BigInt(a.value)+BigInt(b.value));
    if(a===zero)return b;
    if(b===zero)return a;
    if(integer(a)&&!integer(b))return add(b,a);
    if(integer(b)){
      if(a.op==="add"&&integer(a.args[1]))return add(a.args[0],literal(BigInt(a.args[1].value)+BigInt(b.value)));
      if(a.op==="sub"&&integer(a.args[1]))return add(a.args[0],literal(BigInt(b.value)-BigInt(a.args[1].value)));
    }
    return operation("add","int",a,b);
  };
  const sub=(a,b)=>{
    if(integer(a)&&integer(b))return literal(BigInt(a.value)-BigInt(b.value));
    if(b===zero)return a;
    if(a===zero)return neg(b);
    if(a===b)return zero;
    if(integer(b))return add(a,literal(-BigInt(b.value)));
    if(b.op==="neg")return add(a,b.args[0]);
    return operation("sub","int",a,b);
  };
  const minimum=(a,b)=>a===b?a:integer(a)&&integer(b)?
    BigInt(a.value)<=BigInt(b.value)?a:b:
    operation("if","int",operation("lte","bool",a,b),a,b);

  const indices=new Map(fields.map((f,i)=>[f.name,i])),parent=fields.map((_,i)=>i);
  function root(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  const relevant=[];
  for(const entry of entries){
    const coordinates=[...entry.deps].filter(name=>indices.has(name)).map(name=>indices.get(name));
    if(!coordinates.length)continue;
    for(let i=1;i<coordinates.length;i++)parent[root(coordinates[i])]=root(coordinates[0]);
    relevant.push({...entry,coordinates});
  }
  const components=new Map();
  for(const [i,field] of fields.entries()){
    const key=root(i);
    let group=components.get(key);
    if(!group){group={fields:[],entries:[]};components.set(key,group);}
    group.fields.push({field,index:i});
  }
  for(const entry of relevant)components.get(root(entry.coordinates[0])).entries.push(entry);
  const values=new Map(),normalized=new WeakMap();
  // The isolator may retain input-only arithmetic such as 0+7. Fold it
  // once using canonical GS evaluation before it is copied into paths.
  // Never execute calls, collections, branches or nonconstant operands.
  const boundary=root=>mapNativeExpressionGraph([root],(node,args)=>{
    if(normalized.has(node))return normalized.get(node);
    let value=args===undefined?node:{...node,args};
    if(["neg","add","sub","mul"].includes(node.op)&&node.type==="int"&&
      args?.every(n=>integer(n)&&n.value.length<=128))
      value=literal(evaluateNativeGraph([value],new Map())[0]);
    else value=share(value);
    normalized.set(node,value);return value;
  },node=>normalized.has(node))[0];
  for(const component of components.values()){
    const local=component.fields,rows=component.entries;
    // Preserve ordinary scalar and equation-only construction identities.
    // Unsupported rows fence their whole connected component, not just
    // the one relation the constructor failed to understand.
    if(local.length<2||local.some(({field})=>field.type!=="int")||
      !rows.some(e=>!e.contract&&e.coordinates.length>1&&e.predicate.op!=="eq")||
      rows.some(e=>e.guard.op!=="literal"||e.guard.value!==true))continue;
    const localIndices=new Map(local.map(({field},i)=>[field.name,i+1]));
    const dependencies=expression=>{
      const result=new Set();
      mapNativeExpressionGraph([expression],node=>{
        if(node.op==="var"&&indices.has(node.name))result.add(node.name);
      });
      return result;
    };
    const edges=[],keys=new Set();
    function edge(from,to,weight){
      weight=boundary(weight);
      const key=from+":"+to+":"+nativeExpressionObjectHash(weight);
      if(!keys.has(key)){keys.add(key);edges.push({from,to,weight});}
    }
    let supported=true;
    for(const row of rows){
      // Exact elimination leaves reflexive rows in the original ledger.
      // Their typed operands are identical, so they constrain no distance.
      // They still remain among the caller's full proof obligations.
      const predicate=row.predicate;
      if(["eq","lte","gte"].includes(predicate.op)&&predicate.args?.length===2&&
        nativeExpressionObjectHash(predicate.args[0])===nativeExpressionObjectHash(predicate.args[1]))continue;
      const name=fields[row.coordinates[0]].name,
        bound=isolate(row.predicate,name);
      if(!bound){supported=false;break;}
      const others=[...dependencies(bound.expression)];
      let from=0,weight=bound.expression;
      if(others.length){
        if(others.length!==1||others[0]===name){supported=false;break;}
        // expression = other + offset, with exact unit coefficient.
        // Reuse the same polynomial basis rather than a second parser.
        const affine=isolate({op:"eq",type:"bool",args:[bound.expression,zero]},others[0],{affine:true});
        if(affine?.coefficient!==1n||dependencies(affine.expression).size){supported=false;break;}
        from=localIndices.get(others[0]);weight=neg(affine.expression);
      }
      const to=localIndices.get(name);
      if(from===undefined||to===undefined){supported=false;break;}
      if(bound.kind!=="lower")edge(from,to,weight);
      if(bound.kind!=="upper")edge(to,from,neg(weight));
    }
    if(!supported||!edges.length)continue;
    // Acyclic predecessors need one ordered pass, not N copies of every
    // relation. Kahn's prefix is final: no residual vertex reaches it.
    // Only the cyclic remainder and its descendants need bounded rounds.
    const count=local.length+1;
    const outgoing=Array.from({length:count},()=>[]),incoming=Array.from({length:count},()=>[]);
    for(const e of edges){outgoing[e.from].push(e);incoming[e.to].push(e);}
    const minOpt=(a,b)=>a===null?b:b===null?a:minimum(a,b);
    const addOpt=(a,w)=>a===null?null:add(a,w);
    function relaxGraph(adj,outOf,toOf,init,seedEdges){
      const degree=new Uint32Array(count);
      for(const e of seedEdges)degree[toOf(e)]++;
      const order=[];
      for(let i=0;i<count;i++)if(!degree[i])order.push(i);
      for(let i=0;i<order.length;i++)for(const e of adj[order[i]])if(--degree[toOf(e)]===0)order.push(toOf(e));
      const residual=seedEdges.filter(e=>degree[outOf(e)]>0),rounds=local.length-order.length;
      if(seedEdges.length+Math.max(0,rounds)*residual.length>32*(local.length+seedEdges.length+1))return null;
      let dist=init.slice();
      for(const u of order){
        if(dist[u]===null)continue;
        for(const e of adj[u])dist[toOf(e)]=minOpt(dist[toOf(e)],addOpt(dist[u],e.weight));
      }
      for(let pass=0;pass<rounds;pass++){
        const next=dist.slice();
        for(const e of residual){
          const u=outOf(e);
          if(dist[u]===null)continue;
          next[toOf(e)]=minOpt(next[toOf(e)],addOpt(dist[u],e.weight));
        }
        if(next.every((value,i)=>value===dist[i]))break;
        dist=next;
      }
      return dist;
    }
    let solved=false;
    if(!preserveBaseline){
      // For fresh implicit declarations (no user baseline to preserve),
      // avoid spurious min(0, ...) super-source branches whenever all
      // vertices are reachable from the origin (forward or reverse).
      const reach=adj=>{
        const seen=new Uint8Array(count),q=[0];seen[0]=1;
        for(let i=0;i<q.length;i++)for(const e of adj[q[i]]){
          const nxt=adj===outgoing?e.to:e.from;
          if(!seen[nxt]){seen[nxt]=1;q.push(nxt);}
        }
        return q.length===count;
      };
      const init=Array(count).fill(null);init[0]=zero;
      if(reach(incoming)){
        // Reverse shortest path to origin: r[u] <= w + r[v] => -r[v] <= -r[u] + w
        const rev=relaxGraph(incoming,e=>e.to,e=>e.from,init,edges);
        if(rev&&rev.every(v=>v!==null)){
          for(const [i,{field}] of local.entries())values.set(field.name,sub(rev[0],rev[i+1]));
          solved=true;
        }
      }else if(reach(outgoing)){
        const fwd=relaxGraph(outgoing,e=>e.from,e=>e.to,init,edges);
        if(fwd&&fwd.every(v=>v!==null)){
          for(const [i,{field}] of local.entries())values.set(field.name,sub(fwd[i+1],fwd[0]));
          solved=true;
        }
      }
    }
    if(!solved){
      const distance=relaxGraph(outgoing,e=>e.from,e=>e.to,[zero,...local.map(({index})=>boundary(base(index)))],edges);
      if(!distance)continue;
      for(const [i,{field}] of local.entries())values.set(field.name,sub(distance[i+1],distance[0]));
    }
  }
  if(values.size)return values;
}
