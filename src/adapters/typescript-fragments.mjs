// Recover file-owned record runs from a verified persisted provider graph.
// No compiler AST objects, second graph or duplicate record payloads are
// stored. Declaration and flow layouts are rebound to the new AST separately.
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const orderedOwned=e=>({owner:e.owner,kind:e.kind,detail:e.detail,file:e.file,start:e.start,end:e.end,
  line:e.line,column:e.column,endLine:e.endLine,endColumn:e.endColumn});
const sortOwned=records=>records.sort((a,b)=>cmp(JSON.stringify(a),JSON.stringify(b)));

export function projectTypeScriptFragments(access,sources,relative){
  if(access?.summary?.producer?.id!=="typescript"||!access.hasFlow||access.identity!=="merkle")
    throw Error("Expected verified TypeScript Merkle snapshot");
  const byFile=new Map(sources.map(source=>[relative(source.fileName),{
    source,nodes:[],edges:[],effects:[],boundaries:[],flow:{ports:[],edges:[],boundaries:[]}
  }]));
  if(byFile.size!==sources.length)throw Error("Duplicate restored source identity");
  for(const n of access.scan("nodes"))byFile.get(n.file)?.nodes.push(n);
  for(const e of access.scan("edges")){
    const file=e.evidence[0]?.file,fragment=byFile.get(file);
    if(fragment){
      if(!e.evidence.every(at=>at.file===file))throw Error("Nonlocal declaration evidence");
      fragment.edges.push(e);
    }
  }
  for(const field of ["effects","boundaries"])
    for(const e of access.scan(field)){
      const fragment=byFile.get(e.file);
      if(fragment)fragment[field].push(orderedOwned(e));
    }
  for(const p of access.scan("flow.ports"))byFile.get(p.file)?.flow.ports.push(p);
  for(const e of access.scan("flow.edges")){
    // An edge may have observations from several callers/files. Partition
    // the evidence, not the endpoints; the canonical merge restores order.
    const file=e.evidence[0]?.file;
    if(e.evidence.every(at=>at.file===file)){
      byFile.get(file)?.flow.edges.push(e);continue;
    }
    const parts=new Map();
    for(const at of e.evidence)if(byFile.has(at.file)){
      if(!parts.has(at.file))parts.set(at.file,[]);
      parts.get(at.file).push(at);
    }
    for(const [name,evidence] of parts)byFile.get(name).flow.edges.push({...e,evidence});
  }
  for(const e of access.scan("flow.boundaries")){
    const fragment=byFile.get(e.file);
    if(fragment)fragment.flow.boundaries.push(orderedOwned(e));
  }
  for(const fragment of byFile.values()){
    sortOwned(fragment.effects);sortOwned(fragment.boundaries);sortOwned(fragment.flow.boundaries);
    if(!fragment.nodes.some(n=>n.id==="file:"+relative(fragment.source.fileName)))
      throw Error("Missing persisted file declaration");
  }
  return new Map([...byFile.values()].map(f=>[f.source,f]));
}
