import {engine,impact} from "../../src/graph.mjs";
import {ecosystemGuide} from "../../src/agent-guide.mjs";
import {renderVision} from "../../src/vision.mjs";
import {compileContract} from "../../src/contracts.mjs";
import {resolveBindings} from "../../src/assessment.mjs";
import {providerDocument,graphDocument,indexDocument,isGeneratedDocument} from "../../src/documentation.mjs";
import {existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync,unlinkSync} from "node:fs";
import {fileURLToPath} from "node:url";
import path from "node:path";
const root=fileURLToPath(new URL("../../examples/",import.meta.url));
const out=fileURLToPath(new URL("../../docs/generated/",import.meta.url));
const providers=engine.listProviders();
const documents=new Map(),examples=[];
documents.set("providers.md",providerDocument(providers));
// New providers and examples require no change to this renderer or README.
for(const entry of readdirSync(root,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)) {
  if(!entry.isDirectory()) continue;
  const manifestPath=path.join(root,entry.name,"gs-code.json");
  if(!existsSync(manifestPath)) continue;
  const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
  if(!manifest.documentation) continue;
  if(!/^[a-z0-9][a-z0-9-]*$/.test(entry.name)||["index","providers"].includes(entry.name))
    throw new Error("Invalid documented example name: "+entry.name);
  const graph=engine.analyzeManifest(manifestPath);
  if(graph.diagnostics.some(d=>d.category==="Error")) throw new Error("Example has compiler errors: "+entry.name);
  const {title=entry.name,impact:files}=manifest.documentation;
  const filename=entry.name+".md";
  let contracts;
  if(manifest.contracts) {
    const load=relative=>JSON.parse(readFileSync(path.resolve(path.dirname(manifestPath),relative),"utf8"));
    const specification=load(manifest.contracts.specification);
    const plan=compileContract(specification);
    const bindings=resolveBindings(graph,specification,load(manifest.contracts.bindings));
    contracts={plan,bindings};
  }
  documents.set(filename,graphDocument(title,graph,files?.length?impact(graph,files):undefined,contracts));
  examples.push({title,filename});
}
documents.set("index.md",indexDocument(providers,examples));
mkdirSync(out,{recursive:true});
for(const [name,content] of documents) {
  const filename=path.join(out,name);
  if(existsSync(filename)&&!isGeneratedDocument(readFileSync(filename,"utf8")))
    throw new Error("Generated document would overwrite a non-generated file: "+name);
  writeFileSync(filename,content);
}
for(const entry of readdirSync(out,{withFileTypes:true})) {
  if(entry.isFile()&&entry.name.endsWith(".md")&&!documents.has(entry.name)&&
      isGeneratedDocument(readFileSync(path.join(out,entry.name),"utf8")))
    unlinkSync(path.join(out,entry.name));
}
writeFileSync(new URL("../../docs/VISION.md",import.meta.url),renderVision());
writeFileSync(new URL("../../gs-agent.json",import.meta.url),JSON.stringify(ecosystemGuide(),null,2)+"\n");
console.log("Generated "+documents.size+" documents and the agent guide from "+providers.length+" providers and "+examples.length+" examples.");
