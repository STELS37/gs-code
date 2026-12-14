// A shared graph traversal primitive for the single- and dual-snapshot analyzers.
const sorted=xs=>[...new Set(xs)].sort();
function adjacency(edges,reverse=false) {
  const result=new Map();
  for(const edge of edges) {
    const [from,to]=reverse?[edge.to,edge.from]:[edge.from,edge.to];
    if(!result.has(from)) result.set(from,[]);
    result.get(from).push({to,edge});
  }
  return result;
}
// Reusable adjacency indexes let a resident analysis session serve many
// bounded requests without rebuilding graph-wide maps or traversing everything.
export function createTraversalIndex(graph,{select}={}) {
  let forward,reverse;
  function walk(seeds,direction,{maxDepth=Infinity,maxNodes=Infinity,kinds}={}) {
    if(!["dependencies","dependents"].includes(direction))throw new Error("Invalid traversal direction");
    if(!(maxDepth===Infinity||Number.isSafeInteger(maxDepth)&&maxDepth>=0)||
      !(maxNodes===Infinity||Number.isSafeInteger(maxNodes)&&maxNodes>=1))throw new Error("Invalid traversal budget");
    const outgoing=direction==="dependencies";
    const adjacent=select?null:outgoing?(forward??=adjacency(graph.edges)):(reverse??=adjacency(graph.edges,true));
    const neighbors=id=>select?select(outgoing?"from":"to",id).map(edge=>({
      to:outgoing?edge.to:edge.from,edge})):adjacent.get(id)??[];
    const starts=sorted(seeds),initial=starts.slice(0,maxNodes);
    const reached=new Map(initial.map(id=>[id,{id,distance:0}]));
    const queue=[...initial];
    let truncated=initial.length<starts.length;
    const allowed=kinds?new Set(kinds):null;
    for(let i=0;i<queue.length;i++) {
      const id=queue[i],distance=reached.get(id).distance;
      for(const {to,edge} of neighbors(id)) {
        if(allowed&&!allowed.has(edge.kind)||reached.has(to))continue;
        if(distance>=maxDepth||reached.size>=maxNodes){truncated=true;continue;}
        reached.set(to,{id:to,distance:distance+1,via:id,edge});
        queue.push(to);
      }
    }
    return {reached,truncated};
  }
  return {walk};
}
export function traverse(graph,seeds,direction) {
  return createTraversalIndex(graph).walk(seeds,direction).reached;
}
// Shared state-aware impact traversal. A declaration-scoped query stops at
// implicit file ownership, while ordinary file verification remains broad.
export function createImpactIndex(graph,topology) {
  const reverse=topology?topology.reverse:(()=>{
    const rows=adjacency(graph.edges,true);return id=>rows.get(id)??[];
  })();
  const forward=topology?topology.forward:(()=>{
    const rows=adjacency(graph.edges);return id=>rows.get(id)??[];
  })();
  const isFile=topology?topology.isFile:(()=>{
    const files=new Set(graph.nodes.filter(n=>n.category==="file").map(n=>n.id));return id=>files.has(id);
  })();
  const step=topology?topology.step:e=>({from:e.from,to:e.to,kind:e.kind,certainty:e.certainty,
    ...(e.evidence[0]?{evidence:e.evidence[0]}:{})});
  function start({declarationScope=false,evidence=false,onVisit}={}) {
    const initial=new Set(),affected=new Map(),queue=[];
    const inspectedEffects=new Set();
    let cursor=0;
    function add(id,reason) {
      if(affected.has(id))return;
      affected.set(id,evidence?reason:null);queue.push(id);onVisit?.(id);
    }
    function propagateWrites(seed) {
      const pending=[{id:seed,link:null}];
      for(let i=0;i<pending.length;i++) {
        const {id,link}=pending[i];
        if(inspectedEffects.has(id))continue;
        inspectedEffects.add(id);
        for(const {to,edge} of forward(id)) {
          if(edge.kind==="writes") {
            if(affected.has(to))continue;
            let reason;
            if(evidence) {
              const chain=[step(edge)];
              for(let p=link;p;p=p.previous)chain.push(step(p.edge));
              chain.reverse();
              const parent=affected.get(seed);
              reason={id:to,root:parent.root,distance:parent.distance+chain.length,
                reason:"state-write",via:seed,chain};
            }
            add(to,reason);
          } else if(edge.kind==="calls"||edge.kind==="contains") {
            pending.push({id:to,link:evidence?{edge,previous:link}:null});
          }
        }
      }
    }
    function extend(seeds){
      for(const id of seeds){initial.add(id);add(id,{id,root:id,distance:0,reason:"direct"});}
      for(;cursor<queue.length;cursor++){
        const id=queue[cursor],parent=affected.get(id);
        // An import/reference at module scope does not imply every sibling
        // declaration is affected. Explicit file seeds still expand normally.
        if(declarationScope&&isFile(id)&&!initial.has(id))continue;
        for(const {to,edge} of reverse(id)){
          if(affected.has(to)||declarationScope&&edge.kind==="contains"&&isFile(to))continue;
          add(to,evidence?{id:to,root:parent.root,distance:parent.distance+1,
            reason:"dependent",via:id,chain:[step(edge)]}:undefined);
        }
        propagateWrites(id);
      }
      return affected;
    }
    return {extend};
  }
  function walk(seeds,options){return start(options).extend(seeds);}
  // Broad impact is monotone. A file newly discovered in either version
  // extends the existing closure rather than restarting the graph walk.
  // Evidence walks still start from one canonical ordered seed set.
  return {walk,closure:onVisit=>start({onVisit})};
}
export function affectedNodes(graph,seeds) {
  return new Set(createImpactIndex(graph).walk(seeds).keys());
}
