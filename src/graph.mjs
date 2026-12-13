// Public facade: preserve the original TypeScript tsconfig API while all
// language adapters share the engine, snapshot model and change algorithms.
import path from "node:path";
import {createEngine} from "./engine.mjs";
import {typescriptProvider} from "./adapters/typescript.mjs";
import {pythonProvider} from "./adapters/python.mjs";
export {impact} from "./impact.mjs";
export const engine=createEngine([typescriptProvider,pythonProvider]);
export function analyze(configPath) {
  return path.basename(configPath)==="gs-code.json"
    ?engine.analyzeManifest(configPath):engine.analyze("typescript",configPath);
}
