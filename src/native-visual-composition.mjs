// Exact parametric composition. Hard affine equations are reduced at
// compile time; unconstrained degrees of freedom get reversible defaults.
// The published plan contains only integer coefficients, no solver or UI.
import {nativeFunctions as algebra} from "./generated/native-linear.mjs";
const fail=m=>{throw new Error("GS composition "+m);};
const own=(x,k)=>Object.hasOwn(x,k);
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const abs=x=>x<0n?-x:x;
function gcd(a,b){a=abs(a);b=abs(b);while(b)[a,b]=[b,a%b];return a;}
const constant="$";
const horizontal=["left","right","width","center"];
const vertical=["top","bottom","height","middle","natural"];
const validInt=v=>typeof v==="string"&&/^(0|-?[1-9][0-9]*)$/.test(v);
const integer=(v,min)=>Number.isSafeInteger(v)&&v>=min;
function shape(x,required,optional=[]){
  if(!object(x)||required.some(k=>!own(x,k))||Object.keys(x).some(k=>!required.includes(k)&&!optional.includes(k)))fail("invalid declaration");
}
function put(map,key,n){if(n===0n)map.delete(key);else map.set(key,n);}
function combine(a,b,x=1n,y=1n){
  const out=new Map();
  for(const [key,n] of a)put(out,key,n*x);
  for(const [key,n] of b)put(out,key,algebra.linear_combination(1n,y,out.get(key)??0n,n));
  return out;
}
function row(map){
  let factor=0n;
  for(const n of map.values())factor=gcd(factor,n);
  if(factor<=1n)return map;
  return new Map([...map].map(([k,n])=>[k,n/factor]));
}
function affine(n,d=1n){
  let g=d;
  for(const c of n.values())g=gcd(g,c);
  if(g>1n)return {n:new Map([...n].map(([k,v])=>[k,v/g])),d:d/g};
  return {n,d};
}
const number=n=>affine(n===0n?new Map():new Map([[constant,n]]));
const variable=k=>affine(new Map([[k,1n]]));
const plus=(a,b,sign=1n)=>affine(combine(a.n,b.n,b.d,sign*a.d),a.d*b.d);
const scale=(a,n,d=1n)=>affine(combine(a.n,new Map(),n),a.d*d);
const numeric=a=>[...a.n.keys()].every(k=>k===constant);
export function nativeCompositionBindings(children){
  const out=new Map([["frame.width","int"]]);
  for(const {id} of children){
    if(id==="frame")fail("frame is the composition environment");
    for(const key of [...horizontal,...vertical])out.set(id+"."+key,"int");
  }
  return out;
}
function expand(name,bindings){
  if(!bindings.has(name))fail("unknown anchor "+name);
  if(name==="frame.width")return variable(name);
  const [id,key]=name.split("."),v=k=>variable(id+"."+k);
  if(key==="width")return plus(v("right"),v("left"),-1n);
  if(key==="center")return scale(plus(v("left"),v("right")),1n,2n);
  if(key==="height")return plus(v("bottom"),v("top"),-1n);
  if(key==="middle")return scale(plus(v("top"),v("bottom")),1n,2n);
  return variable(name);
}
function expression(e,bindings){
  if(!object(e)||e.type!=="int")fail("expected affine integer expression");
  if(e.op==="literal"){
    shape(e,["op","type","value"]);
    if(!validInt(e.value))fail("invalid affine constant");
    return number(BigInt(e.value));
  }
  if(e.op==="var"){shape(e,["op","type","name"]);return expand(e.name,bindings);}
  shape(e,["op","type","args"]);
  if(!Array.isArray(e.args)||e.args.length!==(e.op==="neg"?1:2))fail("invalid affine operands");
  const a=expression(e.args[0],bindings);
  if(e.op==="neg")return scale(a,-1n);
  const b=expression(e.args[1],bindings);
  if(e.op==="add"||e.op==="sub")return plus(a,b,e.op==="sub"?-1n:1n);
  if(e.op==="mul"){
    if(numeric(a))return scale(b,a.n.get(constant)??0n,a.d);
    if(numeric(b))return scale(a,b.n.get(constant)??0n,b.d);
  }
  fail("non-affine relation");
}
const difference=(a,b)=>row(plus(a,b,-1n).n);
function eliminate(a,b,key){
  const x=a.get(key);
  if(x===undefined)return a;
  return row(combine(a,b,b.get(key),-x));
}
function encoded(a){
  return {denominator:String(a.d),constant:String(a.n.get(constant)??0n),
    terms:[...a.n].filter(([k])=>k!==constant).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>[k,String(v)])};
}
function solve(unknowns,hard,defaults){
  const basis=new Map(),inferred=[];
  function add(input,required,name){
    let r=input;
    for(const key of unknowns)if(basis.has(key))r=eliminate(r,basis.get(key),key);
    const key=unknowns.find(k=>r.has(k));
    if(key===undefined){
      if(required&&r.size){
        if(numeric({n:r}))fail("inconsistent relations");
        // Parameter-dependent consistency is checked independently below.
      }
      return;
    }
    for(const [prior,b] of basis)basis.set(prior,eliminate(b,r,key));
    basis.set(key,r);
    if(!required)inferred.push(name);
  }
  for(const r of hard)add(r,true);
  for(const [name,r] of defaults)add(r,false,name);
  if(basis.size!==unknowns.length)fail("unresolved composition dimensions");
  const solved=new Map(unknowns.map(key=>{
    const b=basis.get(key),p=b.get(key),rest=new Map(b);rest.delete(key);
    return [key,affine(combine(rest,new Map(),p>0n?-1n:1n),abs(p))];
  }));
  // Substitute into EVERY original relation, independently of the
  // elimination trace. A nonzero residual becomes a required condition
  // on the measured environment, never a silently relaxed equality.
  const conditions=[];
  for(const r of hard){
    let residual=number(0n);
    for(const [key,n] of r)residual=plus(residual,scale(solved.get(key)??variable(key),n));
    if(residual.n.size){
      if(numeric(residual))fail("inconsistent relations");
      conditions.push(encoded(affine(row(residual.n))));
    }
  }
  return {solutions:[...solved].map(([key,a])=>[key,encoded(a)]),conditions,inferred};
}
export function compileNativeComposition(children,input,gap){
  if(!integer(gap,0)||!children.length||!Array.isArray(input))fail("invalid composition");
  const bindings=nativeCompositionBindings(children),seen=new Set();
  const variants=input.length?input:[{minWidth:0,relations:[]}];
  const layouts=variants.map(variant=>{
    shape(variant,["minWidth","relations"]);
    if(!integer(variant.minWidth,0)||seen.has(variant.minWidth)||!Array.isArray(variant.relations))fail("invalid or repeated arrangement width");
    seen.add(variant.minWidth);
    const h=[],v=[],hDefaults=[],vDefaults=[];
    for(const relation of variant.relations){
      shape(relation,["op","type","args"]);
      if(relation.op!=="eq"||relation.type!=="bool"||!Array.isArray(relation.args)||relation.args.length!==2)fail("expected an equality");
      const r=difference(expression(relation.args[0],bindings),expression(relation.args[1],bindings));
      const isVertical=[...r.keys()].some(k=>/\.(top|bottom|natural)$/.test(k));
      (isVertical?v:h).push(r);
    }
    const vars=children.map(({id})=>id);
    for(const id of vars){
      const left=variable(id+".left"),right=variable(id+".right");
      hDefaults.push([id+".left",difference(left,number(0n))],[id+".right",difference(right,variable("frame.width"))]);
      vDefaults.push([id+".height",difference(plus(variable(id+".bottom"),variable(id+".top"),-1n),variable(id+".natural"))]);
    }
    for(let i=0;i<vars.length;i++){
      const id=vars[i],previous=vars[i-1];
      vDefaults.push([id+".top",difference(variable(id+".top"),previous?plus(variable(previous+".bottom"),variable(previous+".spacing")):number(0n))]);
    }
    return {minWidth:variant.minWidth,horizontal:solve(vars.flatMap(id=>[id+".left",id+".right"]),h,hDefaults),
      vertical:solve(vars.flatMap(id=>[id+".top",id+".bottom"]),v,vDefaults)};
  }).sort((a,b)=>b.minWidth-a.minWidth);
  return {schema:"gs-code/native-composition-v1",gap,layouts};
}

// Device evaluation is exact until shared edges are rounded to logical pixels.
// The same immutable plans can be evaluated by a native window adapter.
const rational=(n,d=1n)=>{
  if(d===0n)fail("zero denominator");
  if(d<0n){n=-n;d=-d;}
  const g=gcd(n,d);return [n/g,d/g];
};
const addR=(a,b)=>rational(a[0]*b[1]+b[0]*a[1],a[1]*b[1]);
const subtractR=(a,b)=>addR(a,[-b[0],b[1]]);
const compareR=(a,b)=>{const v=a[0]*b[1]-b[0]*a[1];return v<0n?-1:v>0n?1:0;};
function evalFormula(formula,env){
  let value=[BigInt(formula.constant),1n];
  for(const [key,n] of formula.terms){
    const input=env.get(key);
    if(input===undefined)fail("missing measurement "+key);
    value=addR(value,[input[0]*BigInt(n),input[1]]);
  }
  return rational(value[0],value[1]*BigInt(formula.denominator));
}
function roundR([n,d]){
  const num=2n*n+d,den=2n*d;
  const q=num/den-(num<0n&&num%den!==0n?1n:0n);
  if(q>BigInt(Number.MAX_SAFE_INTEGER)||q<BigInt(Number.MIN_SAFE_INTEGER))return null;
  return Number(q);
}
const zero=[0n,1n],one=[1n,1n];
function evaluateAxis(axis,env){
  if(axis.conditions.some(f=>evalFormula(f,env)[0]!==0n))return null;
  return new Map(axis.solutions.map(([key,f])=>[key,evalFormula(f,env)]));
}
export function resolveNativeComposition(plan,ids,width,measure,visible=()=>true){
  if(plan.schema!=="gs-code/native-composition-v1"||!integer(width,1)||!Array.isArray(ids)||typeof measure!=="function")
    fail("invalid measured environment");
  const shown=new Map(ids.map(id=>[id,!!visible(id)])),errors=[],frame=[BigInt(width),1n];
  const env=new Map([["frame.width",frame]]);
  for(const layout of plan.layouts){
    if(width<layout.minWidth)continue;
    const h=evaluateAxis(layout.horizontal,env);
    const reason=m=>errors.push({minWidth:layout.minWidth,reason:m});
    if(!h){reason("horizontal relations disagree at this width");continue;}
    const sizes=[];let valid=true;
    for(const id of ids){
      const l=h.get(id+".left"),r=h.get(id+".right"),left=roundR(l),right=roundR(r);
      if(compareR(l,zero)<0||compareR(r,frame)>0||compareR(subtractR(r,l),one)<0||
        left===null||right===null||right<=left){
        valid=false;break;
      }
      sizes.push({id,left,width:right-left,visible:shown.get(id)});
    }
    if(!valid){reason("horizontal region does not fit");continue;}
    const heights=measure(sizes);
    if(!(heights instanceof Map))fail("expected intrinsic height map");
    const inputs=new Map([...env,...h]);
    for(const id of ids){
      const height=shown.get(id)?heights.get(id):0;
      if(!integer(height,0))fail("invalid intrinsic height for "+id);
      inputs.set(id+".natural",[BigInt(height),1n]);
      inputs.set(id+".spacing",[BigInt(shown.get(id)?plan.gap:0),1n]);
    }
    const v=evaluateAxis(layout.vertical,inputs);
    if(!v){reason("vertical relations disagree with measured content");continue;}
    const placements=[];let height=0;
    for(const s of sizes){
      const t=v.get(s.id+".top"),b=v.get(s.id+".bottom"),top=roundR(t),bottom=roundR(b);
      // Do not truncate content to make an infeasible arrangement appear
      // valid. The caller can try another explicit variant or show recovery.
      if(compareR(t,zero)<0||compareR(subtractR(b,t),inputs.get(s.id+".natural"))<0||
        top===null||bottom===null||bottom-top<Number(inputs.get(s.id+".natural")[0])){
        valid=false;break;
      }
      placements.push({id:s.id,x:s.left,y:top,width:s.width,height:bottom-top,visible:s.visible});
      if(s.visible)height=Math.max(height,bottom);
    }
    if(!valid){reason("vertical region does not fit measured content");continue;}
    return {status:"placed",minWidth:layout.minWidth,height,placements,diagnostics:errors};
  }
  return {status:"unresolved",diagnostics:errors.length?errors:[{reason:"no arrangement matches this width"}]};
}
