import { createHash } from 'node:crypto';
import { linearRefutationSchema, checkLinearRefutation, linearBranches } from './native-condition-opt.mjs';
import { canonicalNativeCore, canonicalNativeBranch, canonicalNativeEmbedding } from './native-proof-cache.mjs';

// Knowledge of a mathematical formula, not of a source function. The
// ordered DAG encoding preserves checker branch order and sharing without
// allocation-specific node IDs. Sparse rows avoid serializing zeroes.

export const nativeKnowledgeSchema="gs-code/native-formula-knowledge-v2";
export const nativeTheoremSchema="gs-code/native-theorem-reference-v1";
const digest=value=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
const atomSignature=row=>{
  const values=[];
  for(let i=0;i<row.a.length;i++)if(row.a[i]!==0n)values.push(i,row.a[i].toString());
  return JSON.stringify(values);
};
const theoremAnchor=(parameters,signature)=>digest([nativeTheoremSchema,"row",parameters.map(p=>p.type),signature]);

// Translation is shared by positional and permutation-independent
// identities. Both operate on exact sparse integer coefficients.
function translateNodes(nodes,width,weighted=false){
  // Choose a deterministic integer origin in each connected component
  // of the unit-difference constraints. A tree edge fixes one relative
  // coordinate. The distinguished zero vertex anchors absolute bounds.
  // Traversal order depends only on coefficient support, not constants.
  // For x = y + offset, every atom a*x+c <= 0 becomes
  // a*y+(c+a*offset) <= 0. No atom or Boolean edge is removed.
  const edges=Array.from({length:width+1},()=>[]);
  const add=(from,to,delta)=>{
    edges[from].push([to,delta]);edges[to].push([from,-delta]);
  };
  // For a*u+b*v+c <= 0, choose v's integer origin after u's
  // origin is known. Floor commutes with an integral translation of v.
  // The remainder stays in the resulting atom; no rounding of the
  // original obligation or scaling of an inequality is performed.
  const floorDivide=(n,d)=>{
    if(d<0n){n=-n;d=-d;}
    const q=n/d;
    return n<0n&&n%d!==0n?q-1n:q;
  };
  const weightedEdge=(from,to,a,b,c)=>{
    edges[from].push([to,c,a,b]);
    if(from!==width)edges[to].push([from,c,b,a]);
  };
  for(const row of nodes){
    if(row[0]!=="l")continue;
    const values=row[1];
    if(values[0].length>2048)return undefined;
    const constant=BigInt(values[0]);
    if(weighted){
      if(values.length===3||values.length===5){
        if(values[2].length>2048||values[4]?.length>2048)return undefined;
        const a=BigInt(values[2]);
        if(values.length===3)weightedEdge(width,values[1],0n,a,constant);
        else weightedEdge(values[1],values[3],a,BigInt(values[4]),constant);
      }
    }else if(values.length===3&&(values[2]==="1"||values[2]==="-1"))
      add(width,values[1],values[2]==="1"?-constant:constant);
    else if(values.length===5&&
      (values[2]==="1"&&values[4]==="-1"||values[2]==="-1"&&values[4]==="1")){
      const positive=values[2]==="1"?values[1]:values[3];
      const negative=values[2]==="-1"?values[1]:values[3];
      add(negative,positive,-constant);
    }
  }
  const offsets=Array(width+1);
  function anchor(root){
    if(offsets[root]!==undefined)return true;
    offsets[root]=0n;
    const queue=[root];
    for(let i=0;i<queue.length;i++){
      const from=queue[i];
      for(const [to,delta,a,b] of edges[from])if(offsets[to]===undefined){
        offsets[to]=weighted?floorDivide(-delta-a*offsets[from],b):offsets[from]+delta;
        if(offsets[to].toString().length>4096)return false;
        queue.push(to);
      }
    }
    return true;
  }
  if(!anchor(width))return undefined;
  for(let i=0;i<width;i++)if(!anchor(i))return undefined;
  offsets.pop();
  if(offsets.some(v=>v!==0n)){
    let translatedCharacters=0;
    for(const row of nodes){
      if(row[0]!=="l")continue;
      const values=row[1];let constant=BigInt(values[0]);
      for(let i=1;i<values.length;i+=2){
        if(values[i+1].length>2048)return undefined;
        constant+=BigInt(values[i+1])*offsets[values[i]];
      }
      values[0]=constant.toString();
      translatedCharacters+=values[0].length;
      if(translatedCharacters>131072)return undefined;
    }
  }
  return offsets;
}
const canonicalFormulaSchema="gs-code/theorem-canonical-formula-v2";
function orderedCanonicalFormula(nodes,constants,root){
  // Column profiles are the complete signed coefficient incidence in
  // ordered atom occurrences. Equal profiles are interchangeable, so
  // sorting them is a canonical labeling without graph search.
  const profiles=new Map(),boolIds=new Map(),booleans=[];
  for(let i=0;i<nodes.length;i++){
    const row=nodes[i];
    if(row[0]==="v"&&!boolIds.has(row[1])){
      boolIds.set(row[1],booleans.length);booleans.push(row[1]);
    }
    if(row[0]!=="l")continue;
    const values=row[1];
    for(let j=1;j<values.length;j+=2){
      const column=values[j];
      if(!profiles.has(column))profiles.set(column,[]);
      profiles.get(column).push(i,values[j+1]);
    }
  }
  const columns=[...profiles].map(([column,profile])=>[column,JSON.stringify(profile)])
    .sort((a,b)=>a[1]<b[1]?-1:a[1]>b[1]?1:a[0]-b[0]).map(([column])=>column);
  const positions=new Map(columns.map((column,i)=>[column,i]));
  const normalized=nodes.map((row,i)=>{
    if(row[0]==="v")return ["v",boolIds.get(row[1])];
    if(row[0]!=="l")return row;
    const values=row[1],pairs=[];
    for(let j=1;j<values.length;j+=2)pairs.push([positions.get(values[j]),values[j+1]]);
    pairs.sort((a,b)=>a[0]-b[0]);
    return ["l",[constants[i],...pairs.flat()]];
  });
  const offsets=translateNodes(normalized,columns.length,true);
  if(!offsets)return;
  const key=digest([canonicalFormulaSchema,linearRefutationSchema,columns.length,booleans.length,normalized,root]);
  return {key,columns,booleans,offsets};
}
export function nativeFormulaIdentity(formula,parameters,{canonical=false}={}){
  if(formula.kind==="bool")return undefined;
  const positions=new Map(parameters.map((p,i)=>[p.name,i]));
  const width=parameters.filter(p=>p.type==="int").length;
  const nodes=[],ids=new Map(),stack=[[formula,false]];
  let work=0,weight=0,characters=0;
  while(stack.length){
    if(++work>8192)return undefined;
    const [node,ready]=stack.pop();
    if(ids.has(node))continue;
    const children=node.kind==="not"?[node.arg]:
      node.kind==="and"||node.kind==="or"?node.args:[];
    if(!ready&&children.length){
      stack.push([node,true]);
      for(let i=children.length-1;i>=0;i--)if(!ids.has(children[i]))stack.push([children[i],false]);
      continue;
    }
    let row;
    switch(node.kind){
      case "bool":row=["b",node.value];weight++;break;
      case "boolean-variable":{
        const i=positions.get(node.name);
        if(i===undefined||parameters[i].type!=="bool")return undefined;
        row=["v",i];weight++;break;
      }
      case "le":{
        const {coeff,constant}=node.expr;
        if(!Array.isArray(coeff)||coeff.length!==width||width>512||typeof constant!=="bigint")return undefined;
        const values=[constant.toString()];
        characters+=values[0].length;
        for(let i=0;i<coeff.length;i++){
          const value=coeff[i];
          if(typeof value!=="bigint")return undefined;
          if(value===0n)continue;
          const encoded=value.toString();
          characters+=encoded.length+8;
          if(characters>131072)return undefined;
          values.push(i,encoded);
        }
        if(characters>131072)return undefined;
        row=["l",values];weight+=width+1;break;
      }
      case "not":case "and":case "or":
        row=[node.kind,...children.map(c=>ids.get(c))];weight+=children.length+1;break;
      default:return undefined;
    }
    if(nodes.length>=4096||weight>32768)return undefined;
    ids.set(node,nodes.length);nodes.push(row);
  }
  // Trivial proof search is normally cheaper than a second memo lookup.
  if(weight<128)return undefined;
  const originalConstants=canonical?nodes.map(row=>row[0]==="l"?row[1][0]:undefined):undefined;
  const offsets=translateNodes(nodes,width);
  if(!offsets)return undefined;
  const types=parameters.map(p=>p.type);
  const key=digest([nativeKnowledgeSchema,linearRefutationSchema,types,nodes,ids.get(formula)]);
  // Constants do not participate in this secondary lookup identity.
  // A matching family is only a candidate, never an equivalence claim.
  let shape,canonicalIdentity,canonicalReady=false;
  return {key,offsets,weight,get canonical(){
    if(!canonical)return undefined;
    if(!canonicalReady){
      canonicalReady=true;
      canonicalIdentity=orderedCanonicalFormula(nodes,originalConstants,ids.get(formula));
    }
    return canonicalIdentity;
  },branching:nodes.some(row=>row[0]==="or"||row[0]==="not"&&nodes[row[1]][0]==="and"),get shape(){
    return shape??=digest([nativeTheoremSchema,"shape",types,nodes.map(row=>row[0]==="l"?["l",row[1].slice(1)]:row),ids.get(formula)]);
  }};
}
export function nativeFormulaKey(formula,parameters){return nativeFormulaIdentity(formula,parameters)?.key;}

export function nativeFormulaEvidence(result,parameters,identity){
  if(result.status==="unsat"&&result.certificate)return {schema:nativeKnowledgeSchema,status:"unsat",certificate:result.certificate};
  if(result.status==="sat"){
    let i=0;
    return {schema:nativeKnowledgeSchema,status:"sat",
      witness:parameters.map(p=>p.type==="int"?
        String(result.values.get(p.name)-(identity?.offsets[i++]??0n)):result.values.get(p.name))};
  }
}
function witnessValues(evidence,parameters,identity){
  if(!Array.isArray(evidence.witness)||evidence.witness.length!==parameters.length)return;
  const values=new Map();let index=0;
  for(let i=0;i<parameters.length;i++){
    const p=parameters[i],v=evidence.witness[i];
    if(p.type==="bool"&&typeof v==="boolean")values.set(p.name,v);
    else if(p.type==="int"&&typeof v==="string"&&v.length<=19730&&/^-?(0|[1-9][0-9]*)$/.test(v))values.set(p.name,BigInt(v)+(identity?.offsets[index++]??0n));
    else return;
  }
  return values;
}
function satisfies(formula,parameters,values,{timeoutMs=2000,maxWork=200000}={}){
  const ints=parameters.filter(p=>p.type==="int").map(p=>values.get(p.name));
  const memo=new Map(),stack=[[formula,false]];
  let work=0;const deadline=performance.now()+timeoutMs;
  while(stack.length){
    if(++work>maxWork||performance.now()>deadline)return false;
    const [node,ready]=stack.pop();
    if(memo.has(node))continue;
    const children=node.kind==="not"?[node.arg]:node.kind==="and"||node.kind==="or"?node.args:[];
    if(!ready&&children.length){
      stack.push([node,true]);
      for(const child of children)if(!memo.has(child))stack.push([child,false]);
      continue;
    }
    let value;
    switch(node.kind){
      case "bool":value=node.value;break;
      case "boolean-variable":value=values.get(node.name);break;
      case "le":{
        const {coeff,constant}=node.expr;
        if(coeff.length!==ints.length)return false;
        let sum=constant;
        for(let i=0;i<coeff.length;i++){
          if(++work>maxWork)return false;
          if(coeff[i]!==0n)sum+=coeff[i]*ints[i];
        }
        value=sum<=0n;break;
      }
      case "not":value=!memo.get(node.arg);break;
      case "and":value=children.every(c=>memo.get(c));break;
      case "or":value=children.some(c=>memo.get(c));break;
      default:return false;
    }
    if(typeof value!=="boolean")return false;
    memo.set(node,value);
  }
  return memo.get(formula)===true;
}

// The original formula evidence remains in its original coordinate
// system. A canonical alias carries only the transport metadata (or
// a compact canonical witness), never a duplicate proof record.
export function nativeCanonicalFormulaEvidence(result,parameters,identity){
  const canonical=identity?.canonical;
  if(!canonical)return;
  const {key,columns,booleans,offsets}=canonical;
  if(result.status==="unsat"&&result.certificate)return {key,columns};
  if(result.status==="sat"){
    const ints=parameters.filter(p=>p.type==="int");
    return {key,witness:[
      ...columns.map((column,i)=>String(result.values.get(ints[column].name)-offsets[i])),
      ...booleans.map(position=>result.values.get(parameters[position].name))
    ]};
  }
}
export function reuseNativeCanonicalFormula(formula,parameters,evidence,identity,options){
  const canonical=identity?.canonical,source=evidence?.canonicalFormula;
  if(!canonical||source?.key!==canonical.key||evidence.schema!==nativeKnowledgeSchema)return;
  if(evidence.status==="unsat"){
    if(!Array.isArray(source.columns)||source.columns.length!==canonical.columns.length||
      evidence.certificate?.schema!==linearRefutationSchema||!Array.isArray(evidence.certificate.branches))return;
    const mapping=new Map();
    for(let i=0;i<source.columns.length;i++){
      const column=source.columns[i];
      if(!Number.isSafeInteger(column)||column<0||mapping.has(column))return;
      mapping.set(column,canonical.columns[i]);
    }
    const branches=[];
    for(const branch of evidence.certificate.branches){
      if(!Array.isArray(branch?.steps))return;
      const steps=[];
      for(const step of branch.steps){
        if(!Array.isArray(step))return;
        if(step[0]==="d"&&step.length===2)steps.push(step);
        else if(step[0]==="e"&&step.length===4&&mapping.has(step[3]))steps.push(["e",step[1],step[2],mapping.get(step[3])]);
        else return;
      }
      branches.push({steps,contradiction:branch.contradiction});
    }
    const certificate={schema:linearRefutationSchema,branches};
    if(checkLinearRefutation(formula,parameters,certificate,options).status==="verified")return {status:"unsat",certificate};
  }else if(evidence.status==="sat"){
    const {columns,booleans,offsets}=canonical;
    if(!Array.isArray(source.witness)||source.witness.length!==columns.length+booleans.length)return;
    const ints=parameters.filter(p=>p.type==="int");
    const values=new Map(parameters.map(p=>[p.name,p.type==="int"?0n:false]));
    for(let i=0;i<columns.length;i++){
      const value=source.witness[i];
      if(typeof value!=="string"||value.length>19730||!/^[-]?(0|[1-9][0-9]*)$/.test(value))return;
      values.set(ints[columns[i]].name,BigInt(value)+offsets[i]);
    }
    for(let i=0;i<booleans.length;i++){
      const value=source.witness[columns.length+i];
      if(typeof value!=="boolean")return;
      values.set(parameters[booleans[i]].name,value);
    }
    if(satisfies(formula,parameters,values,options))return {status:"sat",values};
  }
}

// A verified key identifies the ordered Boolean DAG modulo an exact
// integer translation. Refutation steps commute with that translation:
// elimination is linear; gcd division changes floor(b/d) by the integer
// (a/d)*offset; a contradiction has zero coefficients and is unchanged.
// A satisfying assignment is translated back into the current coordinates.
// Disk evidence still requires independent checking on first use.
export function reuseNativeFormula(formula,parameters,evidence,{verified=false,identity,...options}={}){
  if(evidence?.schema!==nativeKnowledgeSchema)return;
  if(evidence.status==="unsat"){
    if(!verified&&checkLinearRefutation(formula,parameters,evidence.certificate,options).status!=="verified")return;
    return {status:"unsat",certificate:evidence.certificate};
  }
  if(evidence.status==="sat"){
    const values=witnessValues(evidence,parameters,identity);
    if(values&&(verified||satisfies(formula,parameters,values,options)))return {status:"sat",values};
  }
}


// A theorem core is a compact row-interface for an existing derivation.
// It contains no premise bounds: the new proof uses only the actual rows
// of the new obligation. Selecting the tightest matching row can even
// strengthen a derivation when an additional premise has been supplied.
function boundedBranches(formula,{maxWork=24000,timeoutMs=100}={}){
  let work=0;const deadline=performance.now()+timeoutMs;
  const tick=(cost=1)=>{work+=cost;if(work>maxWork||performance.now()>deadline)throw new Error("Theorem transfer budget exhausted");};
  return {branches:linearBranches(formula,tick),tick};
}
function coreForRows(rows,parameters,proof,tick,abstraction,canonical){
  const inputCount=rows.length;
  if(!inputCount||inputCount>256||!Array.isArray(proof?.steps)||proof.steps.length>2048)return;
  const needed=new Set();
  const use=index=>{
    if(!Number.isSafeInteger(index)||index<0)throw new Error("Invalid theorem input");
    if(index<inputCount)needed.add(index);
  };
  for(const step of proof.steps){
    tick();use(step[1]);if(step[0]==="e")use(step[2]);
  }
  use(proof.contradiction);
  if(!needed.size)return;
  const inputs=[...needed].sort((a,b)=>a-b).map(i=>{
    tick(rows[i].a.length+1);return [i,atomSignature(rows[i])];
  });
  const anchor=theoremAnchor(parameters,inputs.map(([,signature])=>signature).sort()[0]);
  const tree=canonical?canonicalNativeCore(inputs,tick):undefined;
  const pattern=abstraction?nativePatternAnchor(inputs,tick):undefined;
  return {inputCount,inputs,anchor,...(pattern?{pattern}:{}),...(tree?{canonical:tree}:{})};
}
export function nativeTheoremCores(formula,parameters,certificate,options){
  if(certificate?.schema!==linearRefutationSchema||!Array.isArray(certificate.branches)||
    !certificate.branches.length||certificate.branches.length>32)return [];
  try{
    const {branches,tick}=boundedBranches(formula,options),cores=[];
    let i=0;
    for(const branch of branches){
      if(i>=certificate.branches.length)return [];
      const core=coreForRows(branch.rows,parameters,certificate.branches[i],tick,options?.abstraction!==false,options?.canonical===true);
      if(core)cores.push({...core,branch:i});
      i++;
    }
    return i===certificate.branches.length?cores:[];
  }catch{return [];}
}
export function nativeTheoremCore(formula,parameters,certificate,options){
  if(certificate?.branches?.length!==1)return;
  const core=nativeTheoremCores(formula,parameters,certificate,options)[0];
  if(core){const {branch,...rest}=core;return rest;}
}
function rowIndex(rows,tick){
  const best=new Map();
  for(let i=0;i<rows.length;i++){
    tick(rows[i].a.length+1);
    const signature=atomSignature(rows[i]),previous=best.get(signature);
    if(previous===undefined||rows[i].b<rows[previous].b)best.set(signature,i);
  }
  return best;
}
export function nativeTheoremAnchors(formula,parameters,options){
  try{
    const {branches,tick}=boundedBranches(formula,options),first=branches.next();
    if(first.done)return [];
    return [...rowIndex(first.value.rows,tick).keys()].sort().slice(0,6).map(signature=>theoremAnchor(parameters,signature));
  }catch{return [];}
}
function remapBranchCore(rows,best,core,proof,tick,embedding){
  if(!core||!Number.isSafeInteger(core.inputCount)||core.inputCount<1||core.inputCount>256||
    !Array.isArray(core.inputs)||!core.inputs.length||core.inputs.length>core.inputCount||
    !Array.isArray(proof?.steps)||proof.steps.length>2048)return;
  const inputs=new Map();
  for(const input of core.inputs){
    tick();
    if(!Array.isArray(input)||input.length!==2||!Number.isSafeInteger(input[0])||
      input[0]<0||input[0]>=core.inputCount||typeof input[1]!=="string"||inputs.has(input[0]))return;
    const index=embedding?embedding.inputs.get(input[0]):best.get(input[1]);
    if(index===undefined)return;
    inputs.set(input[0],index);
  }
  function reference(id,steps){
    if(!Number.isSafeInteger(id)||id<0)return undefined;
    if(id<core.inputCount)return inputs.get(id);
    if(id-core.inputCount>=steps)return undefined;
    return rows.length+id-core.inputCount;
  }
  const steps=[];
  for(const step of proof.steps){
    tick();
    if(!Array.isArray(step))return;
    const first=reference(step[1],steps.length);
    if(first===undefined)return;
    if(step[0]==="d"&&step.length===2)steps.push(["d",first]);
    else if(step[0]==="e"&&step.length===4){
      const second=reference(step[2],steps.length);
      if(second===undefined)return;
      const pivot=embedding?embedding.columns.get(step[3]):step[3];
      if(pivot===undefined)return;
      steps.push(["e",first,second,pivot]);
    }else return;
  }
  const contradiction=reference(proof.contradiction,steps.length);
  if(contradiction===undefined)return;
  return {steps,contradiction};
}
function remapCore(formula,core,proof,options){
  const result=[];
  const {branches,tick}=boundedBranches(formula,options);
  for(const branch of branches){
    if(result.length>=64)return;
    const remapped=remapBranchCore(branch.rows,rowIndex(branch.rows,tick),core,proof,tick);
    if(!remapped)return;
    result.push(remapped);
  }
  return {schema:linearRefutationSchema,branches:result};
}
// Build candidates lazily from each actual Boolean branch. A bounded
// alias lookup can retrieve different learned derivations for different
// branches. The native solver independently checks every candidate.
export function createNativeBranchCandidates(parameters,lookup,{timeoutMs=100,maxWork=48000,abstraction=false,canonical=false}={}){
  const deadline=performance.now()+timeoutMs;
  let work=0,branches=0,references=0;
  const loaded=new Map(),known=new Map(),origins=new WeakMap();
  const tick=(cost=1)=>{
    work+=cost;if(work>maxWork||performance.now()>deadline)throw new Error("Branch transfer budget exhausted");
  };
  function* candidates(rows){
    if(++branches>64||work>maxWork||performance.now()>deadline)return;
    try{
      const best=rowIndex(rows,tick),seen=new Set(),abstractSeen=new Set();
      let attempts=0;
      const load=alias=>{
        if(!loaded.has(alias)){
          if(loaded.size>=24||references>=16)return [];
          const values=lookup(alias,16-references);
          loaded.set(alias,values);references+=values.length;
          for(const [reference,value] of values)known.set(reference,value);
        }
        return loaded.get(alias);
      };
      function* offer(reference,value){
        if(seen.has(reference)||value?.schema!==nativeKnowledgeSchema||value.status!=="unsat")return;
        seen.add(reference);
        const cores=Array.isArray(value.cores)?value.cores:
          value.core?[{...value.core,branch:0}]:[];
        for(const core of cores.slice(0,32)){
          tick();
          if(attempts>=6)return;
          const proof=value.certificate?.branches?.[core.branch];
          const remapped=remapBranchCore(rows,best,core,proof,tick);
          if(remapped){attempts++;origins.set(remapped,{reference,single:!!value.core&&!value.cores});yield remapped;}
        }
      }
      for(const [reference,value] of known){yield* offer(reference,value);if(attempts>=6)return;}
      if(canonical){
        // A complete connected tree can be placed directly. This path
        // never enumerates alternative variable assignments.
        for(const component of canonicalNativeBranch(best,tick)){
          for(const [reference,value] of load(component.key)){
            if(value?.schema!==nativeKnowledgeSchema||value.status!=="unsat")continue;
            const cores=Array.isArray(value.cores)?value.cores:
              value.core?[{...value.core,branch:0}]:[];
            for(const core of cores.slice(0,32)){
              if(attempts>=6)return;
              const embedding=canonicalNativeEmbedding(core.canonical,component,tick);
              if(!embedding)continue;
              const proof=value.certificate?.branches?.[core.branch];
              const remapped=remapBranchCore(rows,best,core,proof,tick,embedding);
              if(remapped){
                attempts++;origins.set(remapped,{reference,single:!!value.core&&!value.cores,abstract:true,canonical:true});
                yield remapped;
              }
            }
          }
        }
      }
      for(const signature of [...best.keys()].sort().slice(0,6)){
        const alias=theoremAnchor(parameters,signature);
        for(const [reference,value] of load(alias)){
          yield* offer(reference,value);if(attempts>=6)return;
        }
      }
      if(!abstraction)return;
      let patternIndex;
      const patterns=()=>patternIndex??=createNativePatternIndex(best,tick);
      function* offerAbstract(reference,value){
        if(abstractSeen.has(reference)||value?.schema!==nativeKnowledgeSchema||value.status!=="unsat")return;
        abstractSeen.add(reference);
        const cores=Array.isArray(value.cores)?value.cores:value.core?[{...value.core,branch:0}]:[];
        for(const core of cores.slice(0,32)){
          if(!core.pattern)continue;
          tick();
          const proof=value.certificate?.branches?.[core.branch];
          for(const embedding of nativePatternEmbeddings(patterns(),core,tick)){
            if(attempts>=6)return;
            // The original positional candidate was already offered.
            if(seen.has(reference)&&[...embedding.columns].every(([from,to])=>from===to))continue;
            const remapped=remapBranchCore(rows,best,core,proof,tick,embedding);
            if(remapped){
              attempts++;
              origins.set(remapped,{reference,single:!!value.core&&!value.cores,abstract:true});
              yield remapped;
            }
          }
        }
      }
      for(const [reference,value] of known){
        yield* offerAbstract(reference,value);if(attempts>=6)return;
      }
      for(const alias of patterns().anchors()){
        for(const [reference,value] of load(alias)){
          yield* offerAbstract(reference,value);if(attempts>=6)return;
        }
      }
    }catch{
      // Bad speculative evidence or budget exhaustion cannot obstruct
      // ordinary search of any remaining branch.
    }
  }
  candidates.origin=proof=>origins.get(proof);
  return candidates;
}
export function transferNativeTheorem(formula,parameters,evidence,{sameShape=false,allowCore=true,timeoutMs=2000}={}){
  if(evidence?.schema!==nativeKnowledgeSchema||evidence.status!=="unsat")return;
  const options={timeoutMs:Math.min(timeoutMs,100),maxWork:100000};
  // The trusted checker, not the index or signature, decides transfer.
  if(sameShape&&checkLinearRefutation(formula,parameters,evidence.certificate,options).status==="verified")
    return {status:"unsat",certificate:evidence.certificate,method:"shape"};
  if(!allowCore||evidence.certificate?.branches?.length!==1)return;
  try{
    const certificate=remapCore(formula,evidence.core,evidence.certificate.branches[0],{timeoutMs:options.timeoutMs});
    if(certificate&&checkLinearRefutation(formula,parameters,certificate,options).status==="verified")
      return {status:"unsat",certificate,method:"core"};
  }catch{}
}

// --- Merged from src/native-knowledge.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Sparse coefficient-incidence patterns for transporting an integer
// derivation into a different variable space. Patterns are retrieval and
// matching hints only; the existing certificate kernel checks the result.
const schema="gs-code/theorem-incidence-v1";
const _r12g1_digest=value=>createHash("sha256").update(JSON.stringify([schema,value])).digest("hex");
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function sparseTheoremRow(signature){
  const flat=JSON.parse(signature),pairs=[];
  if(!Array.isArray(flat)||flat.length%2||flat.length>128)throw new Error("Invalid sparse theorem row");
  let last=-1;
  for(let i=0;i<flat.length;i+=2){
    const index=flat[i],coefficient=flat[i+1];
    if(!Number.isSafeInteger(index)||index<=last||index>=512||
      typeof coefficient!=="string"||coefficient.length>2048||!/^[-]?[1-9][0-9]*$/.test(coefficient))
      throw new Error("Invalid sparse theorem column");
    last=index;pairs.push([index,coefficient]);
  }
  return pairs;
}
const rowShape=pairs=>JSON.stringify(pairs.map(p=>p[1]).sort(cmp));
function pairShape(left,right){
  const columns=new Map(left.map(([i,v])=>[i,[v,"0"]]));
  for(const [i,v] of right){
    if(columns.has(i))columns.get(i)[1]=v;
    else columns.set(i,["0",v]);
  }
  const a=[...columns.values()].map(v=>JSON.stringify(v)).sort(cmp);
  const b=[...columns.values()].map(([x,y])=>JSON.stringify([y,x])).sort(cmp);
  const x=JSON.stringify(a),y=JSON.stringify(b);
  return x<y?x:y;
}
// A pair motif records incidence, signs and exact coefficients but not
// source column numbers, bounds, ambient dimension or row ordering.
function motifs(rows,tick){
  const incidence=new Map(),result=new Set(),seen=new Set();
  for(let i=0;i<rows.length;i++){
    for(const [column] of rows[i]){
      tick();
      const prior=incidence.get(column)??[];
      for(const j of prior){
        tick();
        const key=i*rows.length+j;
        if(seen.has(key))continue;
        seen.add(key);tick(rows[i].length+rows[j].length);
        result.add(pairShape(rows[i],rows[j]));
      }
      prior.push(i);incidence.set(column,prior);
    }
  }
  return [...result].sort(cmp);
}
export function nativePatternAnchor(inputs,tick){
  try{
    const rows=inputs.map(([,signature])=>sparseTheoremRow(signature));
    const keys=motifs(rows,tick);
    if(keys.length)return _r12g1_digest(["pair",keys[0]]);
    if(rows.length===1)return _r12g1_digest(["row",rowShape(rows[0])]);
  }catch{}
}
// One sparse representation and inverted column index per target
// branch, shared by all candidate cores. Motif retrieval is lazy.
export function createNativePatternIndex(best,tick){
  const rows=[],byShape=new Map(),byColumn=new Map();
  for(const [signature,id] of best){
    const pairs=sparseTheoremRow(signature),shape=rowShape(pairs);
    const target={id,pairs,columns:new Map(pairs)};
    rows.push(pairs);
    if(!byShape.has(shape))byShape.set(shape,[]);
    byShape.get(shape).push(target);
    for(const [column,value] of pairs){
      tick();
      const key=JSON.stringify([shape,column,value]);
      if(!byColumn.has(key))byColumn.set(key,[]);
      byColumn.get(key).push(target);
    }
  }
  let anchors;
  return {byShape,byColumn,anchors(){
    if(anchors)return anchors;
    const pairs=motifs(rows,tick).slice(0,8).map(key=>_r12g1_digest(["pair",key]));
    anchors=[...pairs,...[...byShape.keys()].map(key=>_r12g1_digest(["row",key]))].slice(0,10);
    return anchors;
  }};
}
// Find injective embeddings of the source coefficient-incidence graph.
// Bounds are intentionally not used as equivalence evidence. The target
// proof checker decides whether the mapped inequalities are sufficient.
export function* nativePatternEmbeddings(index,core,tick){
  if(!Array.isArray(core?.inputs)||!core.inputs.length||core.inputs.length>128)return;
  const {byShape,byColumn}=index;
  const source=core.inputs.map(input=>{
    if(!Array.isArray(input)||input.length!==2)throw new Error("Invalid theorem pattern");
    const [id,signature]=input,pairs=sparseTheoremRow(signature);
    const shape=rowShape(pairs);
    return {id,pairs,shape,choices:byShape.get(shape)??[]};
  });
  if(source.some(row=>!row.choices.length))return;
  const mapping=new Map(),used=new Set(),assigned=new Map(),pending=new Set(source);
  function compatible(row,target){
    tick(row.pairs.length+1);
    for(const [i,value] of row.pairs)
      if(mapping.has(i)&&target.columns.get(mapping.get(i))!==value)return false;
    return true;
  }
  function* bind(row,target,k=0){
    tick();
    if(k===row.pairs.length){yield true;return;}
    const [from,value]=row.pairs[k];
    if(mapping.has(from)){
      if(target.columns.get(mapping.get(from))===value)yield* bind(row,target,k+1);
      return;
    }
    for(const [to,coefficient] of target.pairs){
      tick();
      if(coefficient!==value||used.has(to))continue;
      mapping.set(from,to);used.add(to);
      try{yield* bind(row,target,k+1);}
      finally{mapping.delete(from);used.delete(to);}
    }
  }
  function* search(){
    tick();
    if(!pending.size){yield {inputs:new Map(assigned),columns:new Map(mapping)};return;}
    let selected,choices;
    // Fail first on the row with fewest currently compatible targets.
    // Prefer already-bound columns on ties to propagate connected paths.
    let bound=-1;
    for(const row of pending){
      tick(row.pairs.length+1);
      let candidates=row.choices,count=0;
      for(const [i,value] of row.pairs)if(mapping.has(i)){
        count++;
        const constrained=byColumn.get(JSON.stringify([row.shape,mapping.get(i),value]))??[];
        if(constrained.length<candidates.length)candidates=constrained;
      }
      if(!candidates.length)return;
      if(!selected||candidates.length<choices.length||candidates.length===choices.length&&count>bound){
        selected=row;choices=candidates;bound=count;
      }
      if(choices.length===1&&bound===selected.pairs.length)break;
    }
    pending.delete(selected);
    try{
      for(const target of choices){
        if(!compatible(selected,target))continue;
        for(const _ of bind(selected,target)){
          assigned.set(selected.id,target.id);
          try{yield* search();}finally{assigned.delete(selected.id);}
        }
      }
    }finally{pending.add(selected);}
  }
  yield* search();
}
