// Exact parametric composition. Hard affine equations are reduced at
// compile time; unconstrained degrees of freedom get reversible defaults.
// The published plan contains only integer coefficients, no solver or UI.
import {nativeFunctions as algebra} from "../scripts/legacy-archive/generated/native-linear.mjs";
const fail=m=>{throw new Error("GS composition "+m);};
class CompositionConflict extends Error{
  constructor(){super("GS composition inconsistent relations");}
}
const inconsistent=()=>{throw new CompositionConflict();};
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
function solve(unknowns,hard,defaults,bounds=[]){
  const basis=new Map(),inferred=[];
  function add(input,required,name){
    let r=input;
    for(const key of unknowns)if(basis.has(key))r=eliminate(r,basis.get(key),key);
    const key=unknowns.find(k=>r.has(k));
    if(key===undefined){
      if(required&&r.size){
        if(numeric({n:r}))inconsistent();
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
  function substitute(r){
    let residual=number(0n);
    for(const [key,n] of r)residual=plus(residual,scale(solved.get(key)??variable(key),n));
    return residual;
  }
  const conditions=[];
  for(const r of hard){
    const residual=substitute(r);
    if(residual.n.size){
      if(numeric(residual))inconsistent();
      conditions.push(encoded(affine(row(residual.n))));
    }
  }
  // Inequalities are obligations on the completed plan, not equations
  // used to remove degrees of freedom. Preserve even a false constant
  // bound so another preference completion can satisfy it.
  const obligations=bounds.map(substitute).filter(a=>!numeric(a)||(a.n.get(constant)??0n)<0n)
    .map(a=>encoded(affine(row(a.n))));
  return {solutions:[...solved].map(([key,a])=>[key,encoded(a)]),conditions,inferred,
    ...(obligations.length?{bounds:obligations}:{})};
}
// Each subset has exactly one parent in this two-child enumeration of
// excluded-weight sums. The heap visits preference sets in descending
// weight without constructing an exponential list of subsets.
function rankedSubsets(preferences,total){
  const heap=[];
  const higher=(a,b)=>a.score>b.score||a.score===b.score&&a.mask>b.mask;
  function push(item){
    let i=heap.length;heap.push(item);
    while(i){const p=Math.floor((i-1)/2);if(!higher(heap[i],heap[p]))break;[heap[i],heap[p]]=[heap[p],heap[i]];i=p;}
  }
  function pop(){
    const top=heap[0],last=heap.pop();
    if(heap.length){
      heap[0]=last;
      for(let i=0;;){
        const l=i*2+1,r=l+1;
        if(l>=heap.length)break;
        const best=r<heap.length&&higher(heap[r],heap[l])?r:l;
        if(!higher(heap[best],heap[i]))break;
        [heap[i],heap[best]]=[heap[best],heap[i]];i=best;
      }
    }
    return top;
  }
  push({mask:(1n<<BigInt(preferences.length))-1n,score:total,last:-1});
  return {
    next(){
      if(!heap.length)return null;
      const current=pop(),i=current.last+1;
      if(i<preferences.length){
        const bit=1n<<BigInt(i),weight=preferences[i].weight;
        push({mask:current.mask^bit,score:current.score-weight,last:i});
        if(current.last>=0){
          const prior=1n<<BigInt(current.last);
          push({mask:current.mask^bit^prior,score:current.score+preferences[current.last].weight-weight,last:i});
        }
      }
      return current;
    }
  };
}
const decode=f=>affine(new Map([[constant,BigInt(f.constant)],...f.terms.map(([k,n])=>[k,BigInt(n)])].filter(([,n])=>n!==0n)),BigInt(f.denominator));
const floorDiv=(a,b)=>a/b-(a<0n&&a%b!==0n?1n:0n);
// Exact feasible integer widths for the horizontal solution. Vertical
// feasibility depends on the target's measured intrinsic heights.
function widthInterval(plan,ids,minWidth){
  let lo=BigInt(Math.max(1,minWidth)),hi=BigInt(Number.MAX_SAFE_INTEGER);
  function nonnegative(f){
    const a=f.n.get("frame.width")??0n,b=f.n.get(constant)??0n;
    if([...f.n.keys()].some(k=>k!==constant&&k!=="frame.width"))fail("invalid horizontal dependency");
    if(a>0n){const q=-floorDiv(b,a);if(q>lo)lo=q;}
    else if(a<0n){const q=floorDiv(b,-a);if(q<hi)hi=q;}
    else if(b<0n)hi=0n;
  }
  for(const f of plan.horizontal.conditions){
    const a=decode(f);nonnegative(a);nonnegative(scale(a,-1n));
  }
  for(const f of plan.horizontal.bounds??[])nonnegative(decode(f));
  const solved=new Map(plan.horizontal.solutions.map(([k,f])=>[k,decode(f)]));
  for(const id of ids){
    const l=solved.get(id+".left"),r=solved.get(id+".right");
    nonnegative(l);nonnegative(plus(variable("frame.width"),r,-1n));
    nonnegative(plus(plus(r,l,-1n),number(1n),-1n));
  }
  return lo<=hi?{minWidth:Number(lo),maxWidth:Number(hi)}:null;
}
function planKey(plan){
  const axis=a=>[a.solutions,[...new Set(a.conditions.map(f=>{
    const sign=[f.constant,...f.terms.map(t=>t[1])].find(n=>n!=="0")?.startsWith("-")?-1n:1n;
    return JSON.stringify(encoded(scale(decode(f),sign)));
  }))].sort(),[...new Set((a.bounds??[]).map(f=>JSON.stringify(f)))].sort()];
  return JSON.stringify([axis(plan.horizontal),axis(plan.vertical)]);
}
const compareText=(a,b)=>a<b?-1:a>b?1:0;
const scoreOrder=(a,b)=>BigInt(a.score)>BigInt(b.score)?-1:BigInt(a.score)<BigInt(b.score)?1:compareText(a.id,b.id);
export function compileNativeComposition(children,input,gap){
  if(!integer(gap,0)||!children.length||!Array.isArray(input))fail("invalid composition");
  const bindings=nativeCompositionBindings(children),seen=new Set();
  const variants=input.length?input:[{minWidth:0,relations:[]}];
  const layouts=variants.map(variant=>{
    shape(variant,["minWidth","relations"],["preferences","searchBudget"]);
    if(!integer(variant.minWidth,0)||seen.has(variant.minWidth)||!Array.isArray(variant.relations))fail("invalid or repeated arrangement width");
    seen.add(variant.minWidth);
    const hDefaults=[],vDefaults=[];
    function rows(relations){
      const h=[],v=[],hBounds=[],vBounds=[];
      for(const relation of relations){
        shape(relation,["op","type","args"]);
        if(!["eq","gte","lte"].includes(relation.op)||relation.type!=="bool"||!Array.isArray(relation.args)||relation.args.length!==2)
          fail("expected an equality or non-strict affine inequality");
        const [a,b]=relation.args.map(e=>expression(e,bindings));
        const r=relation.op==="lte"?difference(b,a):difference(a,b);
        const isVertical=[...r.keys()].some(k=>/\.(top|bottom|natural)$/.test(k));
        (relation.op==="eq"?(isVertical?v:h):(isVertical?vBounds:hBounds)).push(r);
      }
      return {h,v,hBounds,vBounds};
    }
    const hard=rows(variant.relations);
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
    const hu=vars.flatMap(id=>[id+".left",id+".right"]),vu=vars.flatMap(id=>[id+".top",id+".bottom"]);
    const axisCache={h:new Map(),v:new Map()};
    let axisCompilations=0,axisCacheHits=0;
    function compileAxis(key,unknowns,defaults,selected){
      const boundsKey=key+"Bounds";
      const relevant=selected.filter(p=>p[key].length||p[boundsKey].length);
      const identity=JSON.stringify(relevant.map(p=>p.id)),cache=axisCache[key];
      if(cache.has(identity)){
        axisCacheHits++;
        const value=cache.get(identity);
        if(value===null)inconsistent();
        return value;
      }
      axisCompilations++;
      try{
        const result=solve(unknowns,[...hard[key],...relevant.flatMap(p=>p[key])],defaults,
          [...hard[boundsKey],...relevant.flatMap(p=>p[boundsKey])]);
        cache.set(identity,result);return result;
      }catch(e){if(e instanceof CompositionConflict)cache.set(identity,null);throw e;}
    }
    function compile(selected=[]){
      return {horizontal:compileAxis("h",hu,hDefaults,selected),vertical:compileAxis("v",vu,vDefaults,selected)};
    }
    const base={minWidth:variant.minWidth,...compile()};
    if(!own(variant,"preferences")&&!own(variant,"searchBudget"))return base;
    const preferences=variant.preferences??[],budget=variant.searchBudget??32,ids=new Set();
    if(!Array.isArray(preferences)||!integer(budget,1))fail("invalid preference search");
    const ordered=preferences.map(p=>{
      shape(p,["id","weight","relations"]);
      if(typeof p.id!=="string"||!/^[A-Za-z_][A-Za-z_0-9]*$/.test(p.id)||ids.has(p.id)||!integer(p.weight,1)||
        !Array.isArray(p.relations)||!p.relations.length)fail("invalid or repeated preference bundle");
      ids.add(p.id);
      return {id:p.id,weight:BigInt(p.weight),...rows(p.relations)};
    }).sort((a,b)=>a.weight<b.weight?-1:a.weight>b.weight?1:compareText(a.id,b.id));
    if(!ordered.length)return base;
    const total=ordered.reduce((n,p)=>n+p.weight,0n),search=rankedSubsets(ordered,total),unique=new Map();
    let examined=0,conflicts=0,infeasible=0,duplicates=0,complete=false;
    while(examined<budget){
      const next=search.next();
      if(!next||next.mask===0n){complete=true;break;}
      examined++;
      const selected=ordered.filter((_,i)=>next.mask&(1n<<BigInt(i)));
      let plan;
      try{plan=compile(selected);}
      catch(e){if(e instanceof CompositionConflict){conflicts++;continue;}throw e;}
      const interval=widthInterval(plan,vars,variant.minWidth);
      if(!interval){infeasible++;continue;}
      const preferences=selected.map(p=>p.id).sort(compareText),candidate={id:preferences.join("+"),score:String(next.score),preferences,interval,...plan};
      const key=planKey(plan),old=unique.get(key);
      if(old){duplicates++;if(scoreOrder(old,candidate)<=0)continue;}
      unique.set(key,candidate);
    }
    if(BigInt(examined)===(1n<<BigInt(ordered.length))-1n)complete=true;
    // Serialize shared axis plans once, including the base axes at
    // reference 0. Candidate identities and preference provenance stay
    // independent of geometry storage.
    const horizontalPlans=[],verticalPlans=[];
    const hIndex=new Map([[JSON.stringify(base.horizontal),0]]),vIndex=new Map([[JSON.stringify(base.vertical),0]]);
    function intern(plan,table,index){
      const key=JSON.stringify(plan);
      if(index.has(key))return index.get(key);
      table.push(plan);index.set(key,table.length);return table.length;
    }
    const candidates=[...unique.values()].sort(scoreOrder).map(({horizontal,vertical,...c})=>({...c,
      horizontalPlan:intern(horizontal,horizontalPlans,hIndex),verticalPlan:intern(vertical,verticalPlans,vIndex)}));
    return {...base,synthesis:{budget,examined,complete,conflicts,infeasible,duplicates,axisCompilations,axisCacheHits,totalWeight:String(total),
      horizontalPlans,verticalPlans,candidates}};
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
  if(axis.conditions.some(f=>evalFormula(f,env)[0]!==0n)||(axis.bounds??[]).some(f=>evalFormula(f,env)[0]<0n))return null;
  return new Map(axis.solutions.map(([key,f])=>[key,evalFormula(f,env)]));
}
export function resolveNativeComposition(plan,ids,width,measure,visible=()=>true){
  if(plan.schema!=="gs-code/native-composition-v1"||!integer(width,1)||!Array.isArray(ids)||typeof measure!=="function")
    fail("invalid measured environment");
  const shown=new Map(ids.map(id=>[id,!!visible(id)])),errors=[],frame=[BigInt(width),1n];
  const env=new Map([["frame.width",frame]]);
  let measuredKey,measured;
  for(const layout of plan.layouts){
    if(width<layout.minWidth)continue;
    const variants=layout.synthesis?[...layout.synthesis.candidates,{id:"",score:"0",preferences:[],horizontalPlan:0,verticalPlan:0}]:[layout];
    for(const candidate of variants){
      if(candidate.interval&&(width<candidate.interval.minWidth||width>candidate.interval.maxWidth))continue;
      const horizontal=layout.synthesis?(candidate.horizontalPlan===0?layout.horizontal:layout.synthesis.horizontalPlans[candidate.horizontalPlan-1]):layout.horizontal;
      const vertical=layout.synthesis?(candidate.verticalPlan===0?layout.vertical:layout.synthesis.verticalPlans[candidate.verticalPlan-1]):layout.vertical;
      const h=evaluateAxis(horizontal,env);
      const reason=m=>errors.push({minWidth:layout.minWidth,reason:m,...(layout.synthesis?{candidate:candidate.id}: {})});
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
      const key=JSON.stringify(sizes.map(s=>[s.id,s.width,s.visible]));
      if(key!==measuredKey){
        measured=measure(sizes);
        if(!(measured instanceof Map))fail("expected intrinsic height map");
        measuredKey=key;
      }
      const heights=measured;
      const inputs=new Map([...env,...h]);
      for(const id of ids){
        const height=shown.get(id)?heights.get(id):0;
        if(!integer(height,0))fail("invalid intrinsic height for "+id);
        inputs.set(id+".natural",[BigInt(height),1n]);
        inputs.set(id+".spacing",[BigInt(shown.get(id)?plan.gap:0),1n]);
      }
      const v=evaluateAxis(vertical,inputs);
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
      return {status:"placed",minWidth:layout.minWidth,height,placements,diagnostics:errors,
        ...(layout.synthesis?{selection:{id:candidate.id,score:candidate.score,preferences:candidate.preferences}}:{})};
    }
  }
  return {status:"unresolved",diagnostics:errors.length?errors:[{reason:"no arrangement matches this width"}]};
}
