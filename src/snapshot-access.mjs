// Common record access algebra. The resident index and persistent snapshots
// use the same selection and traversal logic; only physical lookup differs.
export const snapshotLookupFields=Object.freeze({
  inputs:["file"],nodes:["id","name","file","owner"],edges:["from","to"],
  effects:["owner"],boundaries:["owner"],"flow.ports":["id","owner"],
  "flow.edges":["from","to"],"flow.boundaries":["owner"],
  "interfaces.facts":["owner","id"],"interfaces.links":["endpoint"],
  "interfaces.checks":["endpoint"]
});
export function recordKeys(collection,field,record){
  if(field==="endpoint"){
    if(collection==="interfaces.links")return [record.consumer,...record.providers];
    if(collection==="interfaces.checks")return [record.consumer,record.provider];
  }
  return typeof record[field]==="string"?[record[field]]:[];
}
export function collectionAt(graph,collection){
  return collection.split(".").reduce((v,k)=>v?.[k],graph);
}
export function graphSummary(graph,sourceCount){
  return {snapshot:graph.snapshotHash,...(graph.snapshotIdentity?{snapshotIdentity:graph.snapshotIdentity}:{}),producer:graph.producer,components:graph.components?.map(c=>({
    id:c.id,provider:c.producer.id,snapshot:c.snapshotHash
  })),
  files:graph.inputs.filter(i=>i.kind==="source").length,capturedSources:sourceCount,
  nodes:graph.nodes.length,edges:graph.edges.length,flowPorts:graph.flow?.ports.length??0,
  interfaces:graph.interfaces?.facts.length??0,compilerErrors:graph.diagnostics.filter(d=>d.category==="Error").length,
  graphBoundaries:graph.boundaries.length,flowBoundaries:graph.flow?.boundaries.length??0};
}
export function residentSnapshotAccess(graph,sources){
  const maps=new Map(),hashes=new Map(graph.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
  return {
    snapshotHash:graph.snapshotHash,summary:graphSummary(graph,sources.size),
    hasFlow:!!graph.flow,relations:[...new Set(graph.edges.map(e=>e.kind).filter(k=>k!=="contains"))],
    all:collection=>collectionAt(graph,collection)??[],
    select(collection,field,key){
      const identity=collection+":"+field;
      let map=maps.get(identity);
      if(!map){
        map=new Map();
        for(const record of collectionAt(graph,collection)??[])
          for(const value of new Set(recordKeys(collection,field,record))){
            if(!map.has(value))map.set(value,[]);
            map.get(value).push(record);
          }
        maps.set(identity,map);
      }
      return map.get(key)??[];
    },
    sourceHash:file=>hashes.get(file),
    hasSource:file=>sources.has(file),source:file=>sources.get(file),
    materialize:()=>graph,sources:()=>sources
  };
}
