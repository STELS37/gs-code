// Reproducible synthetic context-size comparison. Measures declaration counts,
// not model tokens or agent task completion time.
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {analyze} from '../src/graph.mjs';
import {compare} from '../src/change.mjs';
const count=Number(process.argv[2]??100);
assert.ok(Number.isSafeInteger(count)&&count>0,'Expected a positive sibling count');
const root=mkdtempSync(path.join(tmpdir(),'gs-code-impact-bench-'));
try {
  const put=(file,text)=>writeFileSync(path.join(root,file),text);
  const siblings=prefix=>Array.from({length:count},(_,i)=>
    'export function '+prefix+i+'(){return '+i+';}').join('\n');
  put('tsconfig.json',JSON.stringify({compilerOptions:{target:'ES2022',module:'ESNext',
    moduleResolution:'Bundler',types:[],strict:true,skipLibCheck:true},include:['*.ts']}));
  const base=n=>'export function base(x:number){return x+'+n+';}\n'+siblings('baseSibling');
  put('base.ts',base(1));
  put('middle.ts',"import {base} from './base';\nexport function middle(){return base(1);}\n"+siblings('middleSibling'));
  put('top.ts',"import {middle} from './middle';\nexport function top(){return middle();}\n"+siblings('topSibling'));
  const config=path.join(root,'tsconfig.json'),before=analyze(config);
  assert.equal(before.diagnostics.filter(d=>d.category==='Error').length,0);
  put('base.ts',base(2));
  const after=analyze(config),delta=compare(before,after);
  assert.equal(after.diagnostics.filter(d=>d.category==='Error').length,0);
  const broad=after.nodes.filter(n=>n.category==='function'&&delta.verificationFiles.includes(n.file));
  const focused=delta.declarationImpact.after.filter(r=>r.node.category==='function');
  assert.deepEqual(focused.map(r=>r.node.name).sort(),['base','middle','top']);
  assert.equal(broad.length,3*(count+1));
  console.log(JSON.stringify({schema:'gs-code/declaration-context-benchmark-v1',fixtureFiles:3,
    unrelatedFunctions:3*count,functionsInVerificationFiles:broad.length,focusedFunctionCandidates:focused.length,
    contextCountRatio:broad.length/focused.length,affectedFunctions:focused.map(r=>r.node.name),
    verificationFiles:delta.verificationFiles},null,2));
} finally {rmSync(root,{recursive:true,force:true});}
