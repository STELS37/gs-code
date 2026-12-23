// A single structural projection for scalar machine graphs, exact wide
// integer slots, and packed record coordinates. Products and tagged
// sums are mathematical views of leaves; no intermediate object needs
// to be allocated merely to select a field or an active case.
import {nativeRecordFields,nativeChoiceCases,nativeSequenceElementType} from "./native-values.mjs";
import {typedRecordCoordinates} from "./native-value-coordinates.mjs";
import {mapNativeExpressionGraph,shareNativeExpressionRoots} from "./native-expression-graph.mjs";
export class NativeFixedProjectionUnsupported extends Error{}
const fail=message=>{throw new NativeFixedProjectionUnsupported("GS fixed coordinates: "+message);};
const scalar=t=>t==="int"||t==="bool";

// Fixed structured values use the very same canonical physical
// coordinates as packed record regions. Only the representation of an
// integer coordinate differs: a signed, finite limb slot.
const coordinateCache=new Map();
export const pathKey=path=>JSON.stringify(path);
function fixedCoordinates(type){
  if(coordinateCache.has(type))return coordinateCache.get(type);
  const raw=typedRecordCoordinates(type),rows=raw?.every(c=>scalar(c.type)&&!c.spanRole)?
    Object.freeze(raw.map(c=>Object.freeze({...c,path:Object.freeze(c.path)}))):undefined,
    result=rows?{rows,index:new Map(rows.map((c,i)=>[pathKey(c.path),i]))}:undefined;
  if(coordinateCache.size>=256)coordinateCache.delete(coordinateCache.keys().next().value);
  coordinateCache.set(type,result);return result;
}
export const hasFixedCoordinates=type=>!!fixedCoordinates(type);
export function coordinates(type){
  const plan=fixedCoordinates(type);if(!plan)fail("no fixed integer coordinates for "+type);
  return plan.rows;
}
export const projection=(type,leaves)=>({type,leaves});
const scalarProjection=e=>projection(e.type,[e]);
const term=(op,type,...args)=>({op,type,args});
const int=n=>({op:"literal",type:"int",value:String(n)});
const bool=value=>({op:"literal",type:"bool",value});
const defaultLeaf=type=>type==="int"?int(0):bool(false);
function expression(v){
  if(!scalar(v.type))fail("expected scalar integer projection");
  return v.leaves[0];
}
function coordinate(v,path){
  const i=fixedCoordinates(v.type)?.index.get(pathKey(path));
  if(i===undefined)fail("unknown fixed value coordinate");
  return v.leaves[i];
}
const productDemands=new WeakMap();
function part(v,prefix,type){
  if(v.productChoice){
    const key=pathKey(prefix),prior=productDemands.get(v);
    if(prior?.has(key))return prior.get(key);
    const {condition,a,b}=v.productChoice,value=select(condition,part(a,prefix,type),part(b,prefix,type));
    const demands=prior??new Map();demands.set(key,value);if(!prior)productDemands.set(v,demands);
    return value;
  }
  if(v.product){
    if(!prefix.length)return v;
    const child=v.product.get(prefix[0]);
    if(!child)fail("unknown product field");
    return prefix.length===1?child:part(child,prefix.slice(1),type);
  }
  return projection(type,coordinates(type).map(c=>coordinate(v,[...prefix,...c.path])));
}
function select(c,a,b){
  if(a.type!==b.type)fail("inconsistent fixed value selection");
  if(a===b)return a;
  if(c.op==="literal"&&c.type==="bool")return c.value?a:b;
  if(a.sequence||b.sequence){
    if(!a.sequence||!b.sequence)fail("inconsistent finite sequence selection");
    return sequenceView(a.type,"choice",{condition:c,a,b},scalarSelect(c,a.length,b.length),
      a.uniform&&a.uniform===b.uniform?a.uniform:undefined);
  }
  if(a.product||b.product||a.productChoice||b.productChoice){
    if(!nativeRecordFields(a.type))fail("inconsistent product selection");
    return {type:a.type,productChoice:{condition:c,a,b}};
  }
  if(a.variant||b.variant||a.variantChoice||b.variantChoice){
    if(!nativeChoiceCases(a.type))fail("inconsistent alternative selection");
    return {type:a.type,variantChoice:{condition:c,a,b}};
  }
  return projection(a.type,a.leaves.map((x,i)=>x===b.leaves[i]?x:scalarSelect(c,x,b.leaves[i])));
}
function tagTest(value,name){
  if(value.variant)return bool(value.variant.name===name);
  if(value.variantChoice){
    const {condition,a,b}=value.variantChoice;
    return scalarSelect(condition,tagTest(a,name),tagTest(b,name));
  }
  const ordinal=nativeChoiceCases(value.type)?.findIndex(c=>c.name===name);
  if(ordinal===undefined||ordinal<0)fail("unknown fixed choice tag");
  // A known tag is an exact coordinate fact, so its guard can be
  // discharged before a backend examines the unused branch.
  return integerBinary("eq",coordinate(value,["$tag"]),int(ordinal));
}
function caseValue(value,name,fallback){
  if(value.variant)return value.variant.name===name?value.variant.payload:fallback;
  if(value.variantChoice){
    const {condition,a,b}=value.variantChoice;
    return select(condition,caseValue(a,name,fallback),caseValue(b,name,fallback));
  }
  return select(tagTest(value,name),part(value,["$case",name],fallback.type),fallback);
}
const equalityMemo=new WeakMap();
function equalProjection(a,b){
  if(a===b)return bool(true);
  let cache=equalityMemo.get(a);if(!cache){cache=new WeakMap();equalityMemo.set(a,cache);}
  if(cache.has(b))return cache.get(b);
  const value=compareProjection(a,b);cache.set(b,value);return value;
}
function compareProjection(a,b){
  if(a===b)return bool(true);
  if(scalar(a.type))return term("eq","bool",expression(a),expression(b));
  if(a.sequence||b.sequence)return equalFiniteSequences(a,b);
  const fields=nativeRecordFields(a.type),and=xs=>xs.reduce((x,y)=>term("and","bool",x,y),bool(true));
  if(fields)return and(fields.map(f=>equalProjection(part(a,[f.name],f.type),part(b,[f.name],f.type))));
  const cases=nativeChoiceCases(a.type);
  if(!cases)fail("equality needs fixed integer coordinates");
  if(a.variantChoice){
    const {condition,a:x,b:y}=a.variantChoice;
    return scalarSelect(condition,equalProjection(x,b),equalProjection(y,b));
  }
  if(b.variantChoice){
    const {condition,a:x,b:y}=b.variantChoice;
    return scalarSelect(condition,equalProjection(a,x),equalProjection(a,y));
  }
  if(a.variant&&b.variant)return a.variant.name!==b.variant.name?bool(false):
    equalProjection(a.variant.payload,b.variant.payload);
  if(a.variant||b.variant)fail("inconsistent alternative projection");
  return and([term("eq","bool",coordinate(a,["$tag"]),coordinate(b,["$tag"])),...cases.map(c=>
    term("or","bool",term("not","bool",tagTest(a,c.name)),
      equalProjection(part(a,["$case",c.name],c.type),part(b,["$case",c.name],c.type))))]);
}

// Local finite sequences are immutable coordinate views. A concatenation
// or replacement never creates an array of copied scalar expressions.
// Only a requested length or element contributes a machine graph.
const finiteReads=new WeakMap(),intern=e=>shareNativeExpressionRoots([e])[0];
function literalInteger(e){
  if(e?.op==="literal"&&e.type==="int")return BigInt(e.value);
  if(e?.op==="neg"&&e.args[0].op==="literal")return -BigInt(e.args[0].value);
}
function scalarSelect(c,a,b){
  if(a===b)return a;
  if(c.op==="literal"&&c.type==="bool")return c.value?a:b;
  return intern(term("if",a.type,c,a,b));
}
function integerBinary(op,a,b){
  const x=literalInteger(a),y=literalInteger(b);
  if(x!==undefined&&y!==undefined){
    if(op==="add"||op==="sub")return intern(int(op==="add"?x+y:x-y));
    return bool(op==="eq"?x===y:op==="lt"?x<y:op==="gt"?x>y:op==="gte"?x>=y:op==="lte"?x<=y:false);
  }
  return intern(term(op,op==="add"||op==="sub"?"int":"bool",a,b));
}
function both(a,b){
  if(a===b)return a;
  if(a.op==="literal")return a.value?b:a;
  if(b.op==="literal")return b.value?a:b;
  return intern(term("and","bool",a,b));
}
function sequenceView(type,kind,data,length,uniform){
  // Bounds describe the logical extent, not allocated cells. Keep them
  // exact even for exponentially shared concatenations.
  const bound=kind==="literal"?BigInt(data.items.length):
    kind==="concat"?data.a.bound+data.b.bound:
    kind==="choice"?(data.a.bound>data.b.bound?data.a.bound:data.b.bound):data.base.bound;
  const sample=kind==="literal"?data.items[0]:kind==="set"?data.item:
    kind==="slice"?data.base.sample:data.a.sample??data.b.sample;
  return {type,sequence:{kind,...data},length:intern(length),uniform,bound,sample};
}
function finiteRead(view,index,fallback,budget={remaining:20000}){
  if(!view.sequence||(view.type==="text"?"int":nativeSequenceElementType(view.type))!==fallback.type)fail("invalid finite sequence demand");
  index=intern(index);
  let byIndex=finiteReads.get(view);
  if(!byIndex){byIndex=new WeakMap();finiteReads.set(view,byIndex);}
  let byFallback=byIndex.get(index);
  if(!byFallback){byFallback=new WeakMap();byIndex.set(index,byFallback);}
  if(byFallback.has(fallback))return byFallback.get(fallback);
  if(--budget.remaining<0)fail("finite element demand exceeds composition work budget");
  const result=readFinite(view,index,fallback,budget);
  byFallback.set(fallback,result);return result;
}
function readFinite(view,index,fallback,budget){
  const v=view.sequence,i=literalInteger(index),length=literalInteger(view.length);
  if(i!==undefined&&(i<0n||length!==undefined&&i>=length))return fallback;
  if(v.kind==="external")return scalarProjection(v.read(index,expression(fallback)));
  if(view.uniform){
    const valid=both(integerBinary("gte",index,int(0)),integerBinary("lt",index,view.length));
    return select(valid,view.uniform,fallback);
  }
  if(v.kind==="literal"||v.kind==="text-literal"){
    const size=v.kind==="literal"?v.items.length:v.text.length,
      item=j=>v.kind==="literal"?v.items[j]:scalarProjection(int(v.text.charCodeAt(j)));
    if(i!==undefined)return item(Number(i))??fallback;
    if(!size)return fallback;
    if(v.kind==="text-literal"){
      // A text literal denotes an exact finite function of its UTF-16
      // coordinate. Distinct equality cases have no overlapping domain,
      // and the unchanged fallback covers every other mathematical index.
      // Keep that canonical coordinate form when proving native text
      // observations, rather than introducing an independent tree of
      // overlapping interval refinements around every literal read.
      let value=fallback;
      for(let j=0;j<size;j++){
        if(--budget.remaining<0)fail("finite element demand exceeds composition work budget");
        value=select(integerBinary("eq",index,int(j)),item(j),value);
      }
      return value;
    }
    // Balanced decisions avoid a linear chain for an unknown index.
    function choose(lo,hi){
      if(--budget.remaining<0)fail("finite element demand exceeds composition work budget");
      if(hi-lo===1)return item(lo);
      const mid=lo+Math.floor((hi-lo)/2);
      return select(integerBinary("lt",index,int(mid)),choose(lo,mid),choose(mid,hi));
    }
    const valid=both(integerBinary("gte",index,int(0)),integerBinary("lt",index,view.length));
    return select(valid,choose(0,size),fallback);
  }
  if(v.kind==="choice")return select(v.condition,finiteRead(v.a,index,fallback,budget),finiteRead(v.b,index,fallback,budget));
  if(v.kind==="concat"){
    const first=integerBinary("lt",index,v.a.length),shifted=integerBinary("sub",index,v.a.length);
    if(first.op==="literal")return first.value?finiteRead(v.a,index,fallback,budget):finiteRead(v.b,shifted,fallback,budget);
    // A repeated view has one element demand, even after many doublings.
    if(v.a===v.b)return finiteRead(v.a,scalarSelect(first,index,shifted),fallback,budget);
    // On the unselected branch retain the original index rather than
    // manufacture a potentially overflowing signed subtraction. The
    // selected right branch still observes exactly index-left.length.
    const safeShift=scalarSelect(first,index,shifted);
    return select(first,finiteRead(v.a,index,fallback,budget),finiteRead(v.b,safeShift,fallback,budget));
  }
  if(v.kind==="slice"){
    const zero=int(0),valid=literalInteger(view.length)===1n?integerBinary("eq",index,zero):
      both(integerBinary("gte",index,zero),integerBinary("lt",index,view.length));
    if(valid.op==="literal"&&!valid.value)return fallback;
    const shifted=integerBinary("add",v.start,scalarSelect(valid,index,zero)),
      safe=scalarSelect(valid,shifted,int(-1));
    return finiteRead(v.base,safe,fallback,budget);
  }
  if(v.kind==="set"){
    const valid=both(integerBinary("gte",index,int(0)),integerBinary("lt",index,view.length)),
      changed=both(valid,integerBinary("eq",index,v.index));
    if(changed.op==="literal"&&changed.value)return v.item;
    return select(changed,v.item,finiteRead(v.base,index,fallback,budget));
  }
  fail("unknown finite sequence view");
}

// Independent projection of equality. The length equation and the
// positional observations are sufficient; the shared pair memo can
// discharge aligned subgraphs without asking for all their positions.
function equalFiniteSequences(a,b){
  if(!a.sequence||!b.sequence||a.type!==b.type)fail("inconsistent finite sequence equality");
  const x=a.sequence,y=b.sequence;
  // A shared immutable external authority may summarize an entire
  // equality, just as its read callback summarizes one bounded cell.
  // Never compose authorities from different projection sessions.
  if(x.kind==="external"&&y.kind==="external"&&typeof x.equal==="function"&&x.equal===y.equal)
    return x.equal(a,b);
  if(x.kind==="set"||y.kind==="set"){
    // Find the common immutable base and compare only the union of
    // the updated indices. Equal reads outside its extent use a common
    // fallback and therefore do not manufacture a difference.
    const indices=new Set(),origin=view=>{
      while(view.sequence.kind==="set"){
        indices.add(intern(view.sequence.index));view=view.sequence.base;
      }
      return view;
    };
    if(origin(a)===origin(b)){
      const fallback=a.sample??b.sample,budget={remaining:20000};
      let result=bool(true);
      for(const index of indices){
        if(result.op==="literal"&&!result.value)break;
        result=both(result,equalProjection(finiteRead(a,index,fallback,budget),finiteRead(b,index,fallback,budget)));
      }
      return result;
    }
  }
  if(x.kind==="choice")return scalarSelect(x.condition,equalProjection(x.a,b),equalProjection(x.b,b));
  if(y.kind==="choice")return scalarSelect(y.condition,equalProjection(a,y.a),equalProjection(a,y.b));
  const length=a.length===b.length?bool(true):integerBinary("eq",a.length,b.length);
  if(length.op==="literal"&&!length.value)return length;
  if(a.bound===0n||b.bound===0n)return length;
  if(a.uniform&&b.uniform)return both(length,equalProjection(a.uniform,b.uniform));
  if(x.kind==="text-literal"&&y.kind==="text-literal")return bool(x.text===y.text);
  if(x.kind==="literal"&&y.kind==="literal"){
    if(x.items.length!==y.items.length)return bool(false);
    return x.items.reduce((prior,item,i)=>both(prior,equalProjection(item,y.items[i])),length);
  }
  if(x.kind==="concat"&&y.kind==="concat"&&x.a.length===y.a.length)
    return both(equalProjection(x.a,y.a),equalProjection(x.b,y.b));
  const count=a.bound<b.bound?a.bound:b.bound,defaultValue=a.sample??b.sample;
  if(count>20000n||!defaultValue)fail("unaligned finite sequence equality exceeds composition work budget");
  const budget={remaining:20000};
  let result=length;
  for(let i=0n;i<count;i++){
    if(result.op==="literal"&&!result.value)break;
    const index=int(i);
    result=both(result,equalProjection(finiteRead(a,index,defaultValue,budget),finiteRead(b,index,defaultValue,budget)));
  }
  return result;
}

export function projectFixedNativeNode(e,children){
  if(e.op==="literal"){
    // A literal can be a structural label or an ordinary text value.
    // Both use the same exact UTF-16 string; only an actual element
    // demand creates scalar coordinates, never one allocation per unit.
    if(e.type==="text")return {type:"text",label:e.value,
      sequence:{kind:"text-literal",text:e.value},length:intern(int(e.value.length)),
      bound:BigInt(e.value.length),
      sample:e.value.length?scalarProjection(int(e.value.charCodeAt(0))):undefined};
    if(scalar(e.type))return scalarProjection(e);
    fail("unsupported literal in fixed integer projection");
  }
  if(e.op==="text_len"&&children[0].sequence)return scalarProjection(children[0].length);
  if(e.op==="text_at"&&children[0].sequence)
    return finiteRead(children[0],expression(children[1]),scalarProjection(int(-1)));
  if(e.op==="text_slice"){
    const [base,from,to]=children;
    if(!base.sequence)fail("text slice needs a finite view");
    const zero=int(0),clamp=v=>{
      const low=scalarSelect(integerBinary("lt",v,zero),zero,v);
      return scalarSelect(integerBinary("gt",low,base.length),base.length,low);
    },start=clamp(expression(from)),end=clamp(expression(to)),delta=integerBinary("sub",end,start);
    const length=scalarSelect(integerBinary("lt",delta,zero),zero,delta);
    return sequenceView("text","slice",{base,start},length,base.uniform);
  }
  if(e.op==="ints"||e.op==="seq"){
    const items=e.op==="seq"?children.slice(1):children;
    if(!items.every(v=>v.type===nativeSequenceElementType(e.type)&&(v.leaves||v.product||v.productChoice||v.sequence||v.variant||v.variantChoice)))fail("unsupported finite sequence element");
    return sequenceView(e.type,"literal",{items},int(items.length),
      items.length&&items.every(v=>v===items[0])?items[0]:undefined);
  }
  if(e.op==="ints_len"||e.op==="seq_len"){
    if(!children[0].sequence)fail("length needs a finite local view");
    return scalarProjection(children[0].length);
  }
  if(e.op==="ints_get"||e.op==="seq_get")return finiteRead(children[0],expression(children[1]),children[2]);
  if(e.op==="ints_concat"||e.op==="seq_concat"||e.op==="text_concat"){
    const [a,b]=children;
    if(!a.sequence||!b.sequence)fail("concatenation needs finite local views");
    if(literalInteger(a.length)===0n)return b;
    if(literalInteger(b.length)===0n)return a;
    return sequenceView(e.type,"concat",{a,b},integerBinary("add",a.length,b.length),
      a.uniform&&a.uniform===b.uniform?a.uniform:undefined);
  }
  if(e.op==="ints_set"||e.op==="seq_set"){
    const [base,index,item]=children;
    if(!base.sequence)fail("replacement needs a finite local view");
    if(base.uniform===item)return base;
    return sequenceView(e.type,"set",{base,index:expression(index),item},base.length);
  }
  if(e.op==="record"){
    const fields=new Map();
    for(let i=0;i<children.length;i+=2)fields.set(children[i].label,children[i+1]);
    // Products with variable-shaped children have no fixed physical
    // coordinates until a particular field is demanded. Keep those
    // children as value views, not as allocated offset/length pairs.
    return hasFixedCoordinates(e.type)?
      projection(e.type,coordinates(e.type).map(c=>coordinate(fields.get(c.path[0]),c.path.slice(1)))):
      {type:e.type,product:fields};
  }
  if(e.op==="field")return part(children[0],[children[1].label],e.type);
  if(e.op==="variant"){
    const name=children[1].label,payload=children[2],ordinal=nativeChoiceCases(e.type).findIndex(c=>c.name===name);
    if(!hasFixedCoordinates(e.type))return {type:e.type,variant:{name,payload}};
    return projection(e.type,coordinates(e.type).map(c=>c.path[0]==="$tag"?int(ordinal):
      c.path[1]===name?coordinate(payload,c.path.slice(2)):defaultLeaf(c.type)));
  }
  if(e.op==="is_case")return scalarProjection(tagTest(children[0],children[1].label));
  if(e.op==="case_get"){
    const [v,label,fallback]=children;
    return caseValue(v,label.label,fallback);
  }
  if(e.op==="if")return select(expression(children[0]),children[1],children[2]);
  if((e.op==="eq"||e.op==="ne")&&!scalar(children[0].type)){
    const equal=equalProjection(children[0],children[1]);
    return scalarProjection(e.op==="eq"?equal:term("not","bool",equal));
  }
  if(!scalar(e.type))fail("unsupported non-scalar value in fixed projection");
  return scalarProjection({...e,args:children.map(expression)});
}

export function projectFixedNativeExpressions(roots,bindings){
  const projected=mapNativeExpressionGraph(roots,(e,args)=>{
    if(e.op==="var"){
      const value=bindings.get(e.name);
      if(!value)fail("unknown fixed value binding "+e.name);
      return value;
    }
    return projectFixedNativeNode(e,args);
  });
  return projected.map(v=>{
    if(!v.leaves)fail("expected a fixed coordinate result");
    return projection(v.type,shareNativeExpressionRoots(v.leaves));
  });
}
