import {z} from "./zero-dep-schema.mjs";
import {hashObject} from "./snapshot.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";
// Cost profiles are measurements and workload assumptions, never proof
// premises. All ranked alternatives still originate in the exact ring
// planner. Profile identity includes both calibration and policy.

export const arithmeticProfileSchema="gs-code/arithmetic-cost-profile-v1";
const positive=z.number().int().min(1).max(1000000000000);
const width=z.number().int().min(1).max(1048576);
const row=z.array(positive).min(2).max(24);
export const arithmeticProfileFields=z.strictObject({
  schema:z.literal(arithmeticProfileSchema),target:z.literal("javascript-bigint"),
  runtime:z.strictObject({engine:z.literal("v8"),node:z.string(),v8:z.string(),arch:z.string(),platform:z.string(),cpu:z.string().optional()}),
  limbBits:z.union([z.literal(32),z.literal(64)]),
  widths:z.array(width).min(2).max(24),
  costs:z.strictObject({add:row,sub:row,neg:row,square:row,multiply:z.array(row).min(2).max(24)}),
  defaultBits:width,memoryWeight:z.number().int().min(0).max(1000000000).default(0),
  peakMemoryWeight:z.number().int().min(0).max(1000000000).default(0),
  minGainBps:z.number().int().min(0).max(9999).default(1000)
});
const profiles=new WeakSet(),interned=new Map(),models=new WeakMap();
function freeze(x){
  if(x&&typeof x==="object"){for(const child of Object.values(x))freeze(child);Object.freeze(x);}
  return x;
}
export function normalizeArithmeticProfile(input){
  if(input===undefined)return;
  if(profiles.has(input))return input;
  const profile=arithmeticProfileFields.parse(input),n=profile.widths.length;
  if(profile.widths.some((v,i)=>i>0&&v<=profile.widths[i-1])||
     ["add","sub","neg","square"].some(op=>profile.costs[op].length!==n)||
     profile.costs.multiply.length!==n||profile.costs.multiply.some(r=>r.length!==n))
    throw new Error("Invalid arithmetic cost table dimensions");
  // Multiplication is commutative in the cost model. A calibration may
  // have measured the two operand orders separately; normalize them.
  const m=profile.costs.multiply;
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)m[i][j]=m[j][i]=Math.round((m[i][j]+m[j][i])/2);
  const identity=hashObject(profile);
  if(interned.has(identity)){
    const value=interned.get(identity);interned.delete(identity);interned.set(identity,value);return value;
  }
  const value=freeze({...profile,identity});profiles.add(value);
  if(interned.size>=16)interned.delete(interned.keys().next().value);
  interned.set(identity,value);return value;
}
const magnitudeBits=value=>Math.max(1,(value<0n?-value:value).toString(2).length);
const estimateWidthLimit=2**30;
const capWidth=n=>Math.min(estimateWidthLimit,Math.max(1,n));
function position(widths,bits){
  const n=widths.length;
  if(bits<=widths[0])return [0,0,0,1];
  if(bits>=widths[n-1])return [n-1,n-1,0,bits/widths[n-1]];
  let hi=1;while(widths[hi]<bits)hi++;
  const lo=hi-1;
  return [lo,hi,(bits-widths[lo])/(widths[hi]-widths[lo]),1];
}
const lerp=(a,b,t)=>a+(b-a)*t;
function model(profile,inputs){
  const {widths,costs,limbBits,memoryWeight,peakMemoryWeight,minGainBps}=profile;
  const widthsByName=new Map(inputs.map(p=>[p.name,p.bits])),nodes=new WeakMap(),measurements=[new WeakMap(),new WeakMap()];
  const charge=(value)=>BigInt(Math.max(1,Math.round(Math.min(1e24,value))));
  function linear(op,bits){
    const [lo,hi,t,extra]=position(widths,bits);
    return charge(lerp(costs[op][lo],costs[op][hi],t)*extra*(op==="square"?extra:1));
  }
  function product(a,b){
    const [i,j,x,s]=position(widths,a),[k,l,y,t]=position(widths,b),m=costs.multiply;
    return charge(lerp(lerp(m[i][k],m[j][k],x),lerp(m[i][l],m[j][l],x),y)*s*t);
  }
  function squareOperands(node){
    const [x,y]=node.args;
    return x===y||x.op==="var"&&y.op==="var"&&x.name===y.name||
      x.op==="literal"&&y.op==="literal"&&BigInt(x.value)===BigInt(y.value);
  }
  function own(node,children){
    if(nodes.has(node))return nodes.get(node);
    let bits,work=0n,payload=0n;
    if(node.op==="var")bits=widthsByName.get(node.name)??profile.defaultBits;
    else if(node.op==="literal")bits=capWidth(magnitudeBits(BigInt(node.value)));
    else{
      const [a,b]=children,op=node.op;
      if(op==="neg"){bits=a.bits;work=linear("neg",a.bits);}
      else if(op==="add"||op==="sub"){
        bits=capWidth(Math.max(a.bits,b.bits)+1);
        work=linear(op,Math.max(a.bits,b.bits));
      }else if(op==="mul"){
        bits=capWidth(a.bits+b.bits);
        work=squareOperands(node)?linear("square",Math.max(a.bits,b.bits)):product(a.bits,b.bits);
      }else throw new Error("Arithmetic profile received non-ring operation "+op);
      payload=BigInt(Math.ceil(bits/limbBits)*(limbBits/8));
    }
    const value={bits,work,payload};nodes.set(node,value);return value;
  }
  // The ordinary source expression is evaluated by occurrence; an
  // extracted plan evaluates its interned DAG vertices once. In both
  // cases calculate exact aggregate counts without expanding the graph.
  function measure(root,{shared=false,tick=()=>{}}={}){
    const cache=measurements[Number(shared)];
    if(cache.has(root)){tick();return cache.get(root);}
    let work=0n,payload=0n,peak=0n;
    const uses=new Map(),order=[];
    const max=(a,b)=>a>b?a:b;
    const value=mapNativeExpressionGraph([root],(node,children)=>{
      tick();
      const v=own(node,children??[]);
      if(shared){
        work+=v.work;payload+=v.payload;order.push([node,v]);
        for(const child of node.args??[])uses.set(child,(uses.get(child)??0)+1);
        return v;
      }
      let held=0n,localPeak=0n;
      for(const c of children??[]){
        localPeak=max(localPeak,held+c.peak);held+=c.resultPayload;
      }
      localPeak=max(localPeak,held+v.payload);
      return {bits:v.bits,work:v.work+(children??[]).reduce((n,c)=>n+c.work,0n),
        payload:v.payload+(children??[]).reduce((n,c)=>n+c.payload,0n),
        peak:localPeak,resultPayload:v.payload};
    })[0];
    if(!shared){work=value.work;payload=value.payload;peak=value.peak;}
    else{
      // Abstract liveness of the canonical dependency-ordered DAG.
      // This counts numerical payload only, not engine objects or GC.
      let live=0n;
      for(const [node,v] of order){
        tick();live+=v.payload;peak=max(peak,live);
        for(const child of node.args??[]){
          const left=uses.get(child)-1;uses.set(child,left);
          if(left===0)live-=nodes.get(child).payload;
        }
      }
    }
    const result=Object.freeze({work,payload,peak,
      rank:work+BigInt(memoryWeight)*payload+BigInt(peakMemoryWeight)*peak,resultBits:value.bits});
    if(Object.isFrozen(root))cache.set(root,result);
    return result;
  }
  // Transferable cost footprint, not a semantic identity. Erase names
  // and literal values while keeping exact estimated widths, numerical
  // operation kinds, dependency topology, alias pattern and evaluation
  // multiplicity. Equal cost footprints are only empirical search leads.
  function timingShape(root,{shared=false}={}){
    const estimate=measure(root,{shared});
    const aliases=new Map(),footprints=[];
    const indices=mapNativeExpressionGraph([root],(node,children)=>{
      const {bits}=nodes.get(node);
      let row;
      if(node.op==="var"){
        const key="v:"+node.name;
        if(!aliases.has(key))aliases.set(key,aliases.size);
        row=["var",bits,aliases.get(key)];
      }else if(node.op==="literal"){
        const key="l:"+BigInt(node.value);
        if(!aliases.has(key))aliases.set(key,aliases.size);
        const k=BigInt(node.value);
        row=["literal",bits,k===0n?"zero":k===1n?"one":k===-1n?"minus-one":k<0n?"negative":"positive",aliases.get(key)];
      }else row=[node.op==="mul"&&squareOperands(node)?"square":node.op,bits,...children];
      footprints.push(row);return footprints.length-1;
    });
    return hashObject(["gs-code/arithmetic-cost-footprint-v1",footprints,indices,
      estimate.work.toString(),estimate.payload.toString(),estimate.peak.toString()]);
  }
  function describe(before,after){
    const encode=v=>({workPs:v.work.toString(),temporaryPayloadBytes:v.payload.toString(),
      peakLivePayloadBytes:v.peak.toString(),objective:v.rank.toString(),resultBits:v.resultBits});
    return freeze({profile:profile.identity,target:profile.target,inputs,defaultBits:profile.defaultBits,
      memoryWeight,peakMemoryWeight,minGainBps,before:encode(before),after:encode(after)});
  }
  return Object.freeze({profile,measure,describe,timingShape,
    improves:(candidate,baseline)=>candidate.rank<baseline.rank&&
      candidate.rank*10000n<=baseline.rank*BigInt(10000-minGainBps)});
}
// Bounds only inform cost selection. Preconditions themselves are costed
// without assuming that the precondition has already succeeded.
export function nativeArithmeticCostModel(fn,profile,{admitted=true}={}){
  if(!profile)return;
  if(!models.has(profile))models.set(profile,new WeakMap());
  const byFunction=models.get(profile);
  let pair=byFunction.get(fn);
  if(!pair){pair=new Map();byFunction.set(fn,pair);}
  if(pair.has(admitted))return pair.get(admitted);
  const {box,empty}=admitted?nativeIntegerBox(fn):{box:new Map(),empty:false};
  const inputs=Object.freeze(fn.parameters.filter(p=>p.type==="int").map(p=>{
    const [lo,hi]=box.get(p.name)??[];
    const bounded=!empty&&lo!==undefined&&hi!==undefined;
    const minimum=empty?1:lo!==undefined&&lo>0n?magnitudeBits(lo):
      hi!==undefined&&hi<0n?magnitudeBits(hi):1;
    return Object.freeze({name:p.name,bits:bounded?capWidth(Math.max(magnitudeBits(lo),magnitudeBits(hi))):
      capWidth(Math.max(profile.defaultBits,minimum)),
      source:bounded?"contract-bound":minimum>profile.defaultBits?"contract-minimum":"workload-assumption"});
  }));
  const result=model(profile,inputs);pair.set(admitted,result);return result;
}

// --- merged from src/native-integer-box.mjs (R10) ---
// Conservative integer argument boxes shared by cost estimation and
// machine range admission. Each extracted bound follows from a required
// conjunct. Missing bounds remain undefined; no synthetic ABI is imposed.
const min=(a,b)=>a===undefined||b<a?b:a;
const max=(a,b)=>a===undefined||b>a?b:a;
function literal(e){
  if(e.type!=="int")return;
  if(e.op==="literal")return BigInt(e.value);
  if(e.op==="neg"&&e.args[0].op==="literal")return -BigInt(e.args[0].value);
}
export function nativeIntegerBox(fn,initial=[undefined,undefined]){
  const box=new Map(fn.parameters.filter(p=>p.type==="int").map(p=>[p.name,[...initial]]));
  const seen=new Set(),pending=[...fn.requires];let extracted=0,complete=true;
  while(pending.length){
    const e=pending.pop();
    if(seen.has(e))continue;seen.add(e);
    if(e.op==="and"){pending.push(...e.args);continue;}
    if(e.op==="literal"&&e.type==="bool"&&e.value===true)continue;
    if(!["lt","lte","gt","gte","eq"].includes(e.op)){complete=false;continue;}
    let [a,b]=e.args,op=e.op,k=literal(b);
    if(a.op!=="var"||k===undefined){
      [a,b]=[b,a];k=literal(b);op=({lt:"gt",lte:"gte",gt:"lt",gte:"lte",eq:"eq"})[op];
    }
    if(a.op!=="var"||k===undefined||!box.has(a.name)){complete=false;continue;}
    const [lo,hi]=box.get(a.name);
    box.set(a.name,[op==="gt"?max(lo,k+1n):op==="gte"||op==="eq"?max(lo,k):lo,
      op==="lt"?min(hi,k-1n):op==="lte"||op==="eq"?min(hi,k):hi]);extracted++;
  }
  return {box,extracted,complete,empty:[...box.values()].some(([lo,hi])=>lo!==undefined&&hi!==undefined&&lo>hi)};
}
