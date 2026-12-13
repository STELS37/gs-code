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
export function traverse(graph,seeds,direction) {
  const adjacent=adjacency(graph.edges,direction!=="dependencies");
  const reached=new Map(sorted(seeds).map(id=>[id,{id,distance:0}]));
  const queue=[...reached.keys()];
  for(let i=0;i<queue.length;i++) {
    const id=queue[i];
    for(const {to,edge} of adjacent.get(id)??[]) {
      if(reached.has(to)) continue;
      reached.set(to,{id:to,distance:reached.get(id).distance+1,via:id,edge});
      queue.push(to);
    }
  }
  return reached;
}
export function affectedNodes(graph,seeds) {
  const reverse=adjacency(graph.edges,true),forward=adjacency(graph.edges);
  const affected=new Set(seeds),queue=[...affected];
  const inspectedEffects=new Set();
  function add(id) {
    if(!affected.has(id)) {affected.add(id);queue.push(id);}
  }
  // A changed caller may change state through its callees. Follow calls and
  // lexical containment for effect discovery, then propagate written state to
  // its readers and callers. A call alone does not mark its target as changed.
  function propagateWrites(seed) {
    const pending=[seed];
    for(let i=0;i<pending.length;i++) {
      const id=pending[i];
      if(inspectedEffects.has(id)) continue;
      inspectedEffects.add(id);
      for(const {to,edge} of forward.get(id)??[]) {
        if(edge.kind==="writes") add(to);
        else if(edge.kind==="calls"||edge.kind==="contains") pending.push(to);
      }
    }
  }
  for(let i=0;i<queue.length;i++) {
    const id=queue[i];
    for(const {to} of reverse.get(id)??[]) add(to);
    propagateWrites(id);
  }
  return affected;
}
