// Normalize typed scalar/vector transitions onto independent exact coordinates.
// The caller supplies its proof budget and dynamic input coordinates.
import {createNativeIntegerBasis} from "./native-polynomial.mjs";
import {mapNativeExpressionGraph,shareNativeExpressionRoots} from "./native-expression-graph.mjs";
const literal=n=>({op:"literal",type:"int",value:String(n)});
const variable=name=>({op:"var",type:"int",name});
const operation=(op,...args)=>({op,type:"int",args});
const exact=e=>e?.op==="literal"&&e.type==="int"?BigInt(e.value):
  e?.op==="neg"&&e.args[0].op==="literal"?-BigInt(e.args[0].value):undefined;
const ring=new Set(["add","sub","mul","neg"]);
export function normalizeStateCoordinates(fn,tick,{inputNames=["$index"]}={}){
  if(!fn)return;
  const [state,...tail]=fn.parameters,inputs=tail.slice(0,inputNames.length),captures=tail.slice(inputNames.length),vector=fn.resultType==="ints";
  if(fn.requires.length||!state||inputs.length!==inputNames.length||inputs.some(p=>p.type!=="int")||
    state.type!==(vector?"ints":"int")||(!vector&&fn.resultType!=="int")||captures.some(p=>p.type!=="int"))return;
  // The result must establish the same number of coordinates on every
  // positive step. A different-length seed is handled by one exact step.
  const shapes=new WeakMap();
  function shape(e){
    if(shapes.has(e))return shapes.get(e);
    let result;
    if(e.op==="ints")result=e.args.length;
    else if(e.op==="var"&&e.name===state.name)result=-1;
    else if(e.op==="if"){
      const a=shape(e.args[1]),b=shape(e.args[2]);
      if(a===b)result=a;else if(a===-1)result=b;else if(b===-1)result=a;
    }else if(e.op==="ints_concat"){
      const a=shape(e.args[0]),b=shape(e.args[1]);
      if(a!==undefined&&b!==undefined&&a>=0&&b>=0)result=Math.min(129,a+b);
    }
    shapes.set(e,result);return result;
  }
  const width=vector?shape(fn.body):1;
  if(width===undefined||width<0||width>128)return;
  const stateNames=Array.from({length:width},(_,i)=>"$state"+i),indexName="$index",
    captureNames=captures.map((_,i)=>"$capture"+i),names=[...stateNames,...inputNames,...captureNames],
    stateVars=stateNames.map(variable),stateRef={kind:"vector",items:stateVars},bindings=new Map([
      [state.name,vector?stateRef:stateVars[0]],...inputs.map((p,i)=>[p.name,variable(inputNames[i])]),
      ...captures.map((p,i)=>[p.name,variable(captureNames[i])])]);
  const basis=createNativeIntegerBasis(names,tick),terms=e=>basis.terms(basis.normalForm(e));
  const normalized=mapNativeExpressionGraph([fn.body],(e,args)=>{
    tick();
    if(e.op==="var")return bindings.get(e.name);
    if(e.op==="literal")return e.type==="int"||e.type==="bool"?e:undefined;
    if(!args||args.some(a=>!a))return;
    if(ring.has(e.op)&&args.every(a=>a.type==="int"))return operation(e.op,...args);
    if(e.op==="if"&&args[0].type==="bool"){
      const [c,y,n]=args;
      if(y.kind==="vector"&&n.kind==="vector"&&y.items.length===n.items.length)
        return {kind:"vector",items:y.items.map((v,i)=>({op:"if",type:"int",args:[c,v,n.items[i]]}))};
      if(y.type===n.type&&["int","bool"].includes(y.type))return {op:"if",type:y.type,args};
    }
    if(["lt","lte","gt","gte","eq","ne"].includes(e.op)&&args.every(a=>a.type==="int"))
      return {op:e.op,type:"bool",args};
    if(["eq","ne","and","or","not"].includes(e.op)&&args.every(a=>a.type==="bool"))
      return {op:e.op,type:"bool",args};

    if(e.op==="ints"&&args.every(a=>a.type==="int")){
      tick(args.length);if(args.length>128)return;return {kind:"vector",items:args};
    }
    if(e.op==="ints_concat"&&args.every(a=>a.kind==="vector")){
      const size=args[0].items.length+args[1].items.length;tick(size);if(size>128)return;
      return {kind:"vector",items:args[0].items.concat(args[1].items)};
    }
    if(e.op==="ints_len"&&args[0].kind==="vector")return literal(args[0].items.length);
    if(e.op==="ints_get"&&args[0].kind==="vector"&&args[1].type==="int"&&args[2].type==="int"){
      const i=exact(args[1]);if(i===undefined)return;
      return i>=0n&&i<BigInt(args[0].items.length)?args[0].items[Number(i)]:args[2];
    }
  })[0];
  if(!normalized||vector&&normalized.kind!=="vector"||!vector&&normalized.type!=="int")return;
  const roots=shareNativeExpressionRoots(vector?normalized.items:[normalized]);
  if(vector&&roots.length!==width)return;
  return {roots,vector,width,captures:captures.length,names,basis,tick,terms,indexName};
}
