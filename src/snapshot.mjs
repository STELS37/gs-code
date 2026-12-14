import {assertFlow} from "./flow-model.mjs";
import {assertInterfaces} from "./interfaces.mjs";
import {createHash} from "node:crypto";
export const digest=value=>createHash("sha256").update(value).digest("hex");
export const canonical=value=>{
  if(Array.isArray(value)) return value.map(canonical);
  if(value&&typeof value==="object") return Object.fromEntries(
    Object.keys(value).sort().filter(k=>value[k]!==undefined).map(k=>[k,canonical(value[k])]));
  return value;
};
export const hashObject=value=>digest(JSON.stringify(canonical(value)));
export function assertSnapshot(g) {
  if(g?.schema!=="gs-code/graph-v1" ||
    !["nodes","edges","inputs","effects","boundaries","diagnostics"].every(k=>Array.isArray(g[k])) ||
    typeof g.snapshotHash!=="string" || !g.producer || typeof g.producer.id!=="string" ||
    typeof g.producer.version!=="string" || !Array.isArray(g.capabilities)) throw new Error("Expected gs-code/graph-v1 snapshot");
  const {snapshotHash,...body}=g;
  if(hashObject(body)!==snapshotHash) throw new Error("Snapshot fingerprint mismatch");
  const ids=new Set(g.nodes.map(n=>n.id));
  if(g.nodes.some(n=>typeof n.category!=="string") || ids.size!==g.nodes.length||g.edges.some(e=>!ids.has(e.from)||!ids.has(e.to)||!["static-observation","candidate"].includes(e.certainty)||!Array.isArray(e.evidence)||!e.evidence.length)||
    [...g.effects,...g.boundaries].some(e=>!ids.has(e.owner)))
    throw new Error("Invalid snapshot: duplicate node IDs or dangling reference");
  assertFlow(g.flow,ids);
  assertInterfaces(g.interfaces,ids,g.flow);
}
