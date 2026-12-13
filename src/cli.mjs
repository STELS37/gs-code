import {analyze,impact} from "./graph.mjs";
const [command,config,...files]=process.argv.slice(2);
try {
  if (!config || !["analyze","impact"].includes(command) || (command==="impact" && !files.length)) {
    throw new Error("Usage: node src/cli.mjs analyze <tsconfig> | impact <tsconfig> <relative-file> [...]");
  }
  const graph=analyze(config);
  console.log(JSON.stringify(command==="analyze"?graph:impact(graph,files),null,2));
  if (graph.diagnostics.some(d=>d.category==="Error")) process.exitCode=2;
} catch(e) { console.error(e.message); process.exitCode=1; }
