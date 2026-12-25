// Public facade: preserve the original TypeScript tsconfig API while all
// language adapters share the engine, snapshot model and change algorithms.
import path from "node:path";
import {createEngine} from "./engine.mjs";
import {typescriptProvider} from "./adapters/typescript.mjs";
import {pythonProvider} from "./adapters/python.mjs";
import {assertSnapshot} from "./snapshot.mjs";
import {affectedNodes} from "./traversal.mjs";
import {flowImpact} from "./flow-model.mjs";
const sorted=xs=>[...new Set(xs)].sort();
// Consolidated zero-libc ELF64 (snapshot-fragment-zero-libc/gs_snapshot_fragment.elf) replaces src/impact.mjs.
export function impact(graph,changedFiles) {
  assertSnapshot(graph);
  const files=sorted(changedFiles.map(f=>path.posix.normalize(f.replaceAll("\\","/"))));
  const knownFiles=new Set(graph.nodes.filter(n=>n.category==="file").map(n=>n.file));
  const unknownFiles=files.filter(f=>!knownFiles.has(f));
  const affected=affectedNodes(graph,graph.nodes.filter(n=>files.includes(n.file)).map(n=>n.id));
  const reasons=[];
  if(unknownFiles.length) reasons.push("changed file absent from snapshot");
  if(graph.boundaries.length) reasons.push("unresolved or external runtime boundaries");
  if(graph.diagnostics.some(d=>d.category==="Error")) reasons.push("compiler errors");
  const candidates=graph.nodes.filter(n=>affected.has(n.id));
  const valueFlow=flowImpact(graph.flow,files);
  return {schema:"gs-code/impact-v1",changedFiles:files,unknownFiles,
    graphAffected:sorted(candidates.map(n=>n.id)),
    graphAffectedFiles:sorted(candidates.map(n=>n.file)),
    valueFlow,
    verificationScope:reasons.length?"full-project":"graph-candidates",
    verificationFiles:sorted(reasons.length?[...knownFiles]:[...candidates.map(n=>n.file),...(valueFlow.affectedFiles??[])]),
    reasons,completeness:"experimental; unmodeled runtime dependencies may exist"};
}
export const engine=createEngine([typescriptProvider,pythonProvider]);
export function analyze(configPath) {
  return path.basename(configPath)==="gs-code.json"
    ?engine.analyzeManifest(configPath):engine.analyze("typescript",configPath);
}
