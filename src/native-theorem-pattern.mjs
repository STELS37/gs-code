// Sparse coefficient-incidence patterns for transporting an integer
// derivation into a different variable space. Patterns are retrieval and
// matching hints only; the existing certificate kernel checks the result.
import {createHash} from "node:crypto";
const schema="gs-code/theorem-incidence-v1";
const digest=value=>createHash("sha256").update(JSON.stringify([schema,value])).digest("hex");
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
    if(keys.length)return digest(["pair",keys[0]]);
    if(rows.length===1)return digest(["row",rowShape(rows[0])]);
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
    const pairs=motifs(rows,tick).slice(0,8).map(key=>digest(["pair",key]));
    anchors=[...pairs,...[...byShape.keys()].map(key=>digest(["row",key]))].slice(0,10);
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
