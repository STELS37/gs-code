import {readFileSync} from "node:fs";
import path from "node:path";
import {assertSnapshot,hashObject} from "./snapshot.mjs";

export function createEngine(providers) {
  const registry=new Map();
  for(const provider of providers) {
    const {id,version,title,capabilities}=provider.descriptor??{};
    if(typeof id!=="string"||!id||typeof version!=="string"||!version||
       typeof title!=="string"||!Array.isArray(capabilities)||
       typeof provider.analyze!=="function"||registry.has(id))
      throw new Error("Invalid or duplicate analysis provider: "+id);
    registry.set(id,provider);
  }
  return Object.freeze({
    listProviders:()=>[...registry.values()].map(p=>structuredClone(p.descriptor)).sort((a,b)=>a.id<b.id?-1:1),
    analyze(providerId,target,options={}) {
      const provider=registry.get(providerId);
      if(!provider) throw new Error("Unknown analysis provider: "+providerId);
      const data=provider.analyze(path.resolve(target),options);
      const {snapshotHash:discard,...observations}=data;
      const body={...observations,schema:"gs-code/graph-v1",
        producer:{id:provider.descriptor.id,version:provider.descriptor.version,
          tool:provider.descriptor.tool,toolVersion:data.compiler},
        capabilities:structuredClone(provider.descriptor.capabilities)};
      const graph={...body,snapshotHash:hashObject(body)};
      assertSnapshot(graph);
      return graph;
    },
    analyzeManifest(filename) {
      const manifest=JSON.parse(readFileSync(filename,"utf8"));
      if(manifest.schema!=="gs-code/project-v1"||typeof manifest.provider!=="string"||
         typeof manifest.target!=="string") throw new Error("Expected gs-code/project-v1 manifest");
      return this.analyze(manifest.provider,path.resolve(path.dirname(filename),manifest.target),manifest.options??{});
    }
  });
}
