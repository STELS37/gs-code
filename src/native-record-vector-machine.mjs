import { createLinuxTemplateLinker } from './native-machine-linux.mjs';
import { x86Immediate as imm, machineParallelMoves } from './native-machine.mjs';
import { nativeFunctions as gs } from '../scripts/legacy-archive/generated/native-x86-vector.mjs';
import { additivePolynomialRecurrence, recurrencePolynomialTerms } from './native-recurrence-scaled.mjs';
import { multiplyExactMatrices, identityExactMatrix, affineStateRecurrence } from './native-recurrence-state.mjs';
import { mapNativeExpressionGraph } from './native-expression-graph.mjs';
import { hashObject } from './snapshot.mjs';
import { kernelHex as polynomialHex, initialWords as polynomialWorkspace, semanticHash as polynomialHash } from '../scripts/legacy-archive/generated/native-word-polynomial.mjs';

// Canonical SIMD projection of independent, contiguous word updates.
// The semantic graph is the input, never an algorithm name or handwritten
// numerical replacement. Failure to establish any condition leaves the
// ordinary scalar record body in place.
const U32=0xffffffffn;
const wordBinary=Object.freeze({
  u32_add:[1,0xfe],u32_sub:[1,0xfa],u32_mul:[2,0x40],
  u32_and:[1,0xdb],u32_or:[1,0xeb],u32_xor:[1,0xef]
});
const literal=e=>e?.op==="literal"&&e.type==="int"?BigInt(e.value):undefined;
const variable=(e,name)=>e?.op==="var"&&e.name===name;
const same=(a,b)=>a.key===b.key;
const S32_MIN=-2147483648n,S32_MAX=2147483647n,I64_MIN=-(1n<<63n),I64_MAX=(1n<<63n)-1n;
const inRange=(range,lo,hi)=>range!==undefined&&range[0]>=lo&&range[1]<=hi;
const within=(n,lo,hi)=>n>=lo&&n<=hi;
const min=xs=>xs.reduce((a,b)=>a<b?a:b),max=xs=>xs.reduce((a,b)=>a>b?a:b);
const comparisons=new Set(["eq","ne","lt","lte","gt","gte"]);
const decline=Symbol("not a vector map");
function requireVector(condition){if(!condition)throw decline;}

// Expand the actual closed, total scalar declarations into a shared
// symbolic expression. The private DAG tracks only modular word laws.
// Exact +,-,* can be projected modulo 2^32 beneath a word operation,
// not across a comparison, a high word of an exact integer, or a store
// whose value is not independently a word.
function analyze(program,fn,argumentReps,loopFusion,argumentDomains){
  const body=fn.body,[owner,...params]=fn.parameters;
  requireVector(fn.resultType==="ints"&&!fn.requires.length&&owner?.type==="ints"&&
    params.every(p=>p.type==="int")&&["iterate","call"].includes(body.op));
  const byName=new Map(program.functions.map(f=>[f.name,f]));
  const inputs=new Map(params.map((p,i)=>[p.name,{kind:"parameter",parameter:i,rep:argumentReps[i+1],
    domain:argumentDomains?.[i+1]}]));
  requireVector([...inputs.values()].every(p=>["u32","s32","i64"].includes(p.rep)));
  const index={kind:"index"},region={kind:"region"},nodes=[],pool=new Map(),reads=[],
    versions=new Map(),phases=[],parent=new Map([[owner.name,region],...inputs]);
  let work=0,count,recurrence,forwarded=0,originalStores=0;
  // A composed collection value is a single owned version chain. Scalar
  // captures in a pipeline must be independent of its changing elements.
  // The current single-map path still admits immutable broadcast reads
  // inside the step itself.
  const invariant=e=>["constant","parameter","length","round","boolean"].includes(e.kind)||
    e.kind==="expression"&&e.op!=="ints_get"&&e.args.every(invariant);
  const countKey=c=>c.kind==="constant"?"c:"+c.value:c.kind==="parameter"?"p:"+c.parameter:c.kind==="length"?"length":undefined;
  function establishCount(c){
    const key=countKey(c);requireVector(key!==undefined);
    if(c.kind==="constant")requireVector(c.value>=8n&&c.value<=U32);
    if(count)requireVector(countKey(count)===key);
    else count=c;
  }
  function inline(e,env){
    requireVector(++work<=32768&&e);
    if(e.op==="var"){const v=env.get(e.name);requireVector(v);return v;}
    if(e.op==="literal"){
      if(e.type==="bool")return {kind:"boolean",value:e.value===true};
      const n=literal(e);requireVector(n!==undefined);return {kind:"constant",value:n};
    }
    if(e.op==="ints_len"){requireVector(inline(e.args[0],env)===region);return {kind:"length"};}
    if(e.op==="call"){
      const f=byName.get(e.callee);
      requireVector(f&&!f.requires.length&&["int","bool"].includes(f.resultType)&&f.parameters.length===e.args.length);
      const args=e.args.map(a=>inline(a,env));
      return inline(f.body,new Map(f.parameters.map((p,i)=>[p.name,args[i]])));
    }
    requireVector(e.type==="int"&&["ints_get","add","sub","mul","neg","u32","u32_add","u32_sub","u32_mul",
      "u32_mul_hi","u32_and","u32_or","u32_xor","u32_shl","u32_shr","u32_rotl","u32_rotr","if"].includes(e.op)||
      e.type==="bool"&&(comparisons.has(e.op)||["if","and","or","not"].includes(e.op)));
    return {kind:"expression",op:e.op,type:e.type,args:e.args.map(a=>inline(a,env))};
  }
  // Normalize the exact affine coordinate, not the syntax that produced
  // it. Multiple captures and constant factors are combined once. Only
  // contiguous lanes or stationary reads are eligible for this lowering.
  function affine(e){
    if(e.kind==="index")return {index:1n,terms:new Map(),constant:0n};
    if(e.kind==="constant")return {index:0n,terms:new Map(),constant:e.value};
    if(e.kind==="parameter"||e.kind==="length")return {index:0n,terms:new Map([[e.kind==="length"?-1:e.parameter,1n]]),constant:0n};
    requireVector(e.kind==="expression");
    const scale=(a,n)=>({index:a.index*n,constant:a.constant*n,terms:new Map([...a.terms].map(([k,v])=>[k,v*n]))});
    if(e.op==="neg")return scale(affine(e.args[0]),-1n);
    if(e.op==="mul"){
      const [a,b]=e.args;
      if(a.kind==="constant")return scale(affine(b),a.value);
      requireVector(b.kind==="constant");return scale(affine(a),b.value);
    }
    requireVector(["add","sub"].includes(e.op));
    const a=affine(e.args[0]),b=scale(affine(e.args[1]),e.op==="add"?1n:-1n);
    for(const [k,v] of b.terms)a.terms.set(k,(a.terms.get(k)??0n)+v);
    return {index:a.index+b.index,terms:a.terms,constant:a.constant+b.constant};
  }
  function offset(e,broadcast=false){
    const a=affine(e);
    requireVector((a.index===1n||broadcast&&a.index===0n)&&within(a.constant,I64_MIN,I64_MAX));
    const terms=[...a.terms].filter(([,v])=>v!==0n).sort(([a],[b])=>a-b).map(([p,v])=>{
      requireVector(within(v,S32_MIN,S32_MAX));return [p,Number(v)];
    });
    const constant=String(a.constant),stride=Number(a.index),key=JSON.stringify([terms,constant,stride]);
    return {terms,constant,stride,key};
  }
  // Ranges used for comparisons and exact stores are intentionally
  // distinct from the modular word projection. No narrowing of an
  // unproved signed/unsigned comparison is permitted.
  const ranges=new WeakMap();
  function range(e){
    if(ranges.has(e))return ranges.get(e);
    let r;
    if(e.kind==="constant")r=[e.value,e.value];
    else if(e.kind==="index"||e.kind==="length"||e.kind==="round")r=[0n,U32];
    else if(e.kind==="parameter")r=e.domain??(e.rep==="u32"?[0n,U32]:e.rep==="s32"?[S32_MIN,S32_MAX]:[I64_MIN,I64_MAX]);
    else if(e.kind==="expression"&&e.type==="int"){
      if(e.op==="ints_get"||e.op.startsWith("u32"))r=[0n,U32];
      else if(e.op==="if"){
        const a=range(e.args[1]),b=range(e.args[2]);if(a&&b)r=[min([a[0],b[0]]),max([a[1],b[1]])];
      }else{
        const a=range(e.args[0]),b=e.args[1]?range(e.args[1]):undefined;
        if(a&&e.op==="neg")r=[-a[1],-a[0]];
        else if(a&&b){
          if(e.op==="add")r=[a[0]+b[0],a[1]+b[1]];
          if(e.op==="sub")r=[a[0]-b[1],a[1]-b[0]];
          if(e.op==="mul"){const v=[a[0]*b[0],a[0]*b[1],a[1]*b[0],a[1]*b[1]];r=[min(v),max(v)];}
        }
      }
    }
    if(r&&!inRange(r,I64_MIN,I64_MAX))r=undefined;
    ranges.set(e,r);return r;
  }
  function intern(op,args=[],extra={}){
    const key=JSON.stringify([op,args,...Object.values(extra)]);
    if(pool.has(key))return pool.get(key);
    requireVector(nodes.length<256);
    const id=nodes.length;nodes.push({id,op,args,...extra});pool.set(key,id);return id;
  }
  function constant(n){return intern("constant",[],{value:Number(BigInt.asUintN(32,n))});}
  const bool=e=>e.kind==="boolean"||e.type==="bool";
  function lowerBoolean(e){
    if(e.kind==="boolean")return constant(e.value?U32:0n);
    requireVector(e.kind==="expression"&&e.type==="bool");
    const invert=x=>intern("u32_xor",[x,constant(U32)]);
    if(e.op==="not")return invert(lowerBoolean(e.args[0]));
    if(e.op==="and"||e.op==="or")return intern("u32_"+e.op,e.args.map(lowerBoolean));
    if(e.op==="if")return select(lowerBoolean(e.args[0]),lowerBoolean(e.args[1]),lowerBoolean(e.args[2]));
    requireVector(comparisons.has(e.op));
    const [a,b]=e.args,op=e.op;
    let x,y;
    if(bool(a)&&bool(b)){
      requireVector(op==="eq"||op==="ne");x=lowerBoolean(a);y=lowerBoolean(b);
    }else{
      const ar=range(a),br=range(b),signed=inRange(ar,S32_MIN,S32_MAX)&&inRange(br,S32_MIN,S32_MAX),
        unsigned=inRange(ar,0n,U32)&&inRange(br,0n,U32);
      requireVector(signed||unsigned);
      x=lower(a);y=lower(b);
      if(unsigned&&!signed&&op!=="eq"&&op!=="ne"){
        const bias=constant(2147483648n);x=intern("u32_xor",[x,bias]);y=intern("u32_xor",[y,bias]);
      }
    }
    if(op==="eq"||op==="ne"){
      const eq=intern("cmp_eq",[x,y]);return op==="eq"?eq:invert(eq);
    }
    const gt=intern("cmp_gt",op==="lt"||op==="gte"?[y,x]:[x,y]);
    return op==="lt"||op==="gt"?gt:invert(gt);
  }
  function select(mask,yes,no){
    // XOR-select works for a word or an all-bits Boolean mask.
    return intern("u32_xor",[no,intern("u32_and",[mask,intern("u32_xor",[yes,no])])]);
  }
  function lower(e){
    if(e.kind==="constant")return constant(e.value);
    if(e.kind==="parameter")return intern("parameter",[],{parameter:e.parameter});
    if(e.kind==="length")return intern("length");
    if(e.kind==="index")return intern("index");
    if(e.kind==="round")return intern("round");
    requireVector(e.kind==="expression"&&e.type==="int");
    if(e.op==="if")return select(lowerBoolean(e.args[0]),lower(e.args[1]),lower(e.args[2]));
    if(e.op==="ints_get"){
      requireVector(e.args[0]===region&&e.args[2]?.kind==="constant");
      const a=offset(e.args[1],true);
      // Exact affine identity is the only basis for forwarding a
      // previous stage's value. Dynamic aliases between different
      // identities are rejected before any fused write.
      if(versions.has(a.key)){forwarded++;return versions.get(a.key).value;}
      if(!reads.some(r=>same(r,a)))reads.push(a);
      return intern("load",[],a);
    }
    if(e.op==="u32")return lower(e.args[0]);
    if(e.op==="neg")return intern("u32_sub",[constant(0n),lower(e.args[0])]);
    if(["add","sub","mul"].includes(e.op))return intern("u32_"+e.op,e.args.map(lower));
    if(Object.hasOwn(wordBinary,e.op)||e.op==="u32_mul_hi")return intern(e.op,e.args.map(lower));
    requireVector(["u32_shl","u32_shr","u32_rotl","u32_rotr"].includes(e.op));
    const a=lower(e.args[0]),b=e.args[1];
    if(b.kind==="constant"){
      const n=Number(b.value&31n);
      if(!n)return a;
      if(e.op==="u32_shl"||e.op==="u32_shr")return intern(e.op,[a],{shift:n});
      const left=e.op==="u32_rotl"?n:32-n;
      return intern("u32_or",[intern("u32_shl",[a],{shift:left}),intern("u32_shr",[a],{shift:32-left})]);
    }
    const n=intern("u32_and",[lower(b),constant(31n)]);
    if(e.op==="u32_shl"||e.op==="u32_shr")return intern(e.op,[a,n]);
    const inverse=intern("u32_and",[intern("u32_sub",[constant(0n),n]),constant(31n)]);
    return intern("u32_or",[intern("u32_shl",[a,e.op==="u32_rotl"?n:inverse]),
      intern("u32_shr",[a,e.op==="u32_rotl"?inverse:n])]);
  }
  function phase(step,bindings,c){
    establishCount(c);
    const writes=[];let base=step.body;
    while(base.op==="ints_set"){
      const a=offset(inline(base.args[1],bindings)),v=inline(base.args[2],bindings);
      requireVector(inRange(range(v),0n,U32));
      writes.unshift({offset:a,value:lower(v)});base=base.args[0];
      requireVector(writes.length<=4);
    }
    requireVector(variable(base,step.parameters[0].name)&&writes.length>0);
    // All RHS values observe this phase's old version, even for nested
    // ints_set. Advance versions only after the entire phase is lowered.
    for(let i=0;i<writes.length;i++)for(let j=0;j<i;j++)requireVector(!same(writes[i].offset,writes[j].offset));
    for(const w of writes)versions.set(w.offset.key,w);
    phases.push(step.name);originalStores+=writes.length;
    requireVector(versions.size<=16);
  }
  function collection(e,env,top=false){
    requireVector(++work<=32768&&e);
    if(e.op==="var"){requireVector(env.get(e.name)===region);return;}
    if(e.op==="call"){
      requireVector(loopFusion);
      const f=byName.get(e.callee);
      requireVector(f&&!f.requires.length&&f.resultType==="ints"&&f.parameters[0]?.type==="ints"&&
        f.parameters.length===e.args.length&&f.parameters.slice(1).every(p=>p.type==="int"));
      collection(e.args[0],env);
      const captures=e.args.slice(1).map(a=>inline(a,env));
      requireVector(captures.every(invariant));
      return collection(f.body,new Map([[f.parameters[0].name,region],
        ...f.parameters.slice(1).map((p,i)=>[p.name,captures[i]])]),top);
    }
    requireVector(e.op==="iterate");
    const step=byName.get(e.callee);
    requireVector(step&&!step.requires.length&&step.resultType==="ints"&&step.parameters.length===e.args.length&&
      step.parameters[0].type==="ints"&&step.parameters[1].type==="int"&&step.parameters.slice(2).every(p=>p.type==="int"));
    collection(e.args[1],env);
    const c=inline(e.args[0],env),captures=e.args.slice(2).map(a=>inline(a,env));
    const bindings=i=>new Map([[step.parameters[0].name,region],[step.parameters[1].name,i],
      ...step.parameters.slice(2).map((p,j)=>[p.name,captures[j]])]);
    if(step.body.op==="ints_set"){
      // Captured element reads in a single original map are stationary
      // and guarded against writes; for composition use only invariants.
      requireVector((loopFusion||e===body&&variable(e.args[1],owner.name))&&
        (captures.every(invariant)||e===body&&variable(e.args[1],owner.name)));
      phase(step,bindings(index),c);return;
    }
    // Interchange a closed outer recurrence with the lane loop. Only
    // the round clock may vary; all coordinates and inner extents must
    // normalize independently of it. This derives a cyclic register
    // graph, not a compile-time expansion of a large round count.
    requireVector(loopFusion&&captures.every(invariant));
    if(top&&!phases.length&&!recurrence&&countKey(c)!==undefined&&
      (c.kind!=="constant"||c.value>1n&&c.value<=U32)){
      recurrence={rounds:c};
      collection(step.body,bindings({kind:"round"}));
      return;
    }
    // A small fixed nested recurrence can still become an ordinary
    // version chain without adding an extra physical loop.
    requireVector(c.kind==="constant"&&c.value>0n&&c.value<=64n);
    for(let i=0n;i<c.value;i++)collection(step.body,bindings({kind:"constant",value:i}));
  }
  collection(body,parent,true);
  const outputs=[...versions.values()];
  requireVector(count&&phases.length&&outputs.length);
  // A single forwarding wrapper does not remove a memory traversal.
  // Keep its already compiled inner map instead of duplicating SIMD.
  requireVector(phases.length>1||recurrence||
    body.op==="iterate"&&variable(body.args[1],owner.name));
  if(recurrence){
    const live=new Set();
    function visit(id){if(live.has(id))return;live.add(id);nodes[id].args.forEach(visit);}
    outputs.forEach(o=>visit(o.value));
    // A read before the first write of this stage graph is an incoming
    // loop-carried value exactly when the final graph writes that span.
    // Other reads remain immutable over all rounds by the same interval
    // admission. A graph with no carriers needs only its final round.
    recurrence.carriers=nodes.filter(n=>live.has(n.id)&&n.op==="load"&&versions.has(n.key))
      .map(n=>{n.op="state";return {id:n.id,value:versions.get(n.key).value};});
    // Independent modular translations have an exact closed form.
    // Repetition by r adds/subtracts r*delta in Z/(2^32), or XORs
    // delta only for odd r. The delta may depend on the lane and
    // immutable inputs, but never on the state or round clock.
    const carriers=recurrence.carriers,stateIds=new Set(carriers.map(c=>c.id)),stateUse=new Map(),roundUse=new Map();
    function depends(id,predicate,memo){
      if(memo.has(id))return memo.get(id);
      const value=predicate(nodes[id])||nodes[id].args.some(a=>depends(a,predicate,memo));
      memo.set(id,value);return value;
    }
    const usesState=id=>depends(id,n=>stateIds.has(n.id),stateUse),
      usesRound=id=>depends(id,n=>n.op==="round",roundUse);
    function translation(c){
      if(c.value===c.id)return {carrier:c,op:"identity"};
      const n=nodes[c.value];
      if(!["u32_add","u32_sub","u32_xor"].includes(n.op))return;
      let delta;
      if(n.args[0]===c.id)delta=n.args[1];
      else if(n.op!=="u32_sub"&&n.args[1]===c.id)delta=n.args[0];
      if(delta===undefined||usesState(delta)||usesRound(delta))return;
      return {carrier:c,op:n.op,delta};
    }
    const laws=carriers.map(translation),carrierKeys=new Set(carriers.map(c=>nodes[c.id].key));
    if(carriers.length&&laws.every(Boolean)&&nodes.length+5*carriers.length+4<256&&
      outputs.every(o=>carrierKeys.has(o.offset.key)||!usesState(o.value))){
      const rounds=intern("rounds"),byKey=new Map(outputs.map(o=>[o.offset.key,o]));
      for(const {carrier,op,delta} of laws){
        const c=nodes[carrier.id];c.op="load";
        if(op==="identity")continue;
        const change=op==="u32_xor"?
          intern("u32_and",[delta,intern("u32_sub",[constant(0n),intern("u32_and",[rounds,constant(1n)])])]):
          intern("u32_mul",[delta,rounds]);
        byKey.get(c.key).value=intern(op,[carrier.id,change]);
      }
      recurrence.foldedCarriers=carriers.length;recurrence.closedForm="independent-modular-translations";
      recurrence.carriers=[];
    }else if(carriers.length&&outputs.every(o=>carrierKeys.has(o.offset.key)||!usesState(o.value))){
      const affine=wordAffineRecurrence(nodes,carriers,usesState,usesRound);
      const coupled=affine?.some(l=>l.coupled),matrix=coupled?wordConstantAffineMatrix(affine):undefined;
      // A larger coupled operator stays on the normal register-carried
      // route if its unrolled preparation would exceed this target's
      // economical code budget. This is not an input-domain constraint.
      if(affine&&(!coupled||matrix&&(recurrence.rounds.kind==="constant"||matrix.width<=4))){
        const moments=new Map();
        for(const law of affine)for(const [degree] of law.bias)if(degree>0)moments.set(degree,wordClockMoment(degree));
        if([...moments.values()].every(Boolean)){
          // Lower exact coefficients using the ordinary shared word DAG.
          const val=id=>nodes[id].op==="constant"?BigInt(nodes[id].value):undefined;
          const add=(a,b)=>val(a)===0n?b:val(b)===0n?a:val(a)!==undefined&&val(b)!==undefined?
            constant(val(a)+val(b)):intern("u32_add",[a,b]);
          const mul=(a,b)=>val(a)===0n||val(b)===0n?constant(0n):val(a)===1n?b:val(b)===1n?a:
            val(a)!==undefined&&val(b)!==undefined?constant(val(a)*val(b)):intern("u32_mul",[a,b]);
          function power(a,n){
            if(n===1)return a;const half=power(a,Math.floor(n/2)),square=mul(half,half);
            return n%2?mul(square,a):square;
          }
          const sum=terms=>terms.reduce((acc,t)=>add(acc,t.factors.reduce((p,[id,n])=>mul(p,power(id,n)),constant(t.coefficient))),constant(0n));
          const rounds=intern("rounds"),byKey=new Map(outputs.map(o=>[o.offset.key,o]));let powering=0,additive=0,constantPower=0;
          if(coupled){
            const width=matrix.width,inputs=[...carriers.map(c=>c.id),
              ...affine.map(l=>sum(l.bias.find(([d])=>d===0)?.[1]??[]))],
              fixed=recurrence.rounds.kind==="constant"?wordAffineMatrixPower(matrix,recurrence.rounds.value):undefined;
            if(!fixed)recurrence.matrix=matrix;
            for(let i=0;i<width;i++){
              const c=nodes[carriers[i].id];c.op="load";
              byKey.get(c.key).value=inputs.reduce((acc,x,j)=>add(acc,mul(x,fixed?
                constant(BigInt(fixed[i][j])):intern("matrix_coefficient",[],{slot:2*width*i+j}))),constant(0n));
            }
            recurrence.foldedCarriers=width;recurrence.closedForm=fixed?"constant-coupled-affine-power":"shared-coupled-affine-power";
            recurrence.matrixWidth=width;recurrence.carriers=[];
          }else{
          for(const law of affine){
            const c=nodes[law.carrier.id],a=sum(law.linear),x=c.id;let value;
            if(law.unit){
              value=law.bias.reduce((acc,[degree,terms])=>add(acc,mul(sum(terms),
                degree===0?rounds:intern("round_moment",[],moments.get(degree)))),x);
              additive++;
            }else{
              const b=sum(law.bias.find(([d])=>d===0)?.[1]??[]);
              if(val(a)===0n)value=b;
              else if(val(a)!==undefined&&recurrence.rounds.kind==="constant"){
                const p=wordAffinePowerConstants(val(a),recurrence.rounds.value);
                value=add(mul(x,constant(p.scale)),mul(b,constant(p.shift)));constantPower++;
              }else{value=intern("affine_power",[x,a,b]);powering++;}
            }
            c.op="load";byKey.get(c.key).value=value;
          }
          recurrence.foldedCarriers=carriers.length;recurrence.closedForm=powering?
            "independent-modular-affine-power":moments.size?"certified-clock-polynomial-sum":
            constantPower?"constant-modular-affine-power":"independent-modular-affine";
          recurrence.powering=powering;recurrence.additive=additive;recurrence.constantPower=constantPower;
          recurrence.moments=[...moments.values()].map(m=>({degree:m.degree,certificate:m.certificate,denominatorShift:m.shift}));
          recurrence.carriers=[];
          }
        }
      }
    }
    if(recurrence.carriers.length&&outputs.every(o=>carrierKeys.has(o.offset.key)||!usesState(o.value))){
      // Speculative algebraic reductions never discard the ordered
      // graph merely because an expanded expression exceeds its budget.
      function attempt(build){
        const size=nodes.length,oldPool=new Map(pool);
        try{const candidate=build();if(candidate)return candidate;}
        catch(error){if(error!==decline)throw error;}
        nodes.length=size;pool.clear();for(const [k,v] of oldPool)pool.set(k,v);
      }
      const val=id=>nodes[id].op==="constant"?BigInt(nodes[id].value):undefined;
      function binary(op,a,b){
        const x=val(a),y=val(b);
        if(x!==undefined&&y!==undefined)return constant(op==="u32_add"?x+y:op==="u32_sub"?x-y:
          op==="u32_mul"?x*y:op==="u32_xor"?x^y:op==="u32_and"?x&y:x|y);
        if(op==="u32_add"||op==="u32_xor"||op==="u32_or"){
          if(x===0n)return b;if(y===0n)return a;
        }
        if(op==="u32_mul"){
          if(x===0n||y===0n)return constant(0n);if(x===1n)return b;if(y===1n)return a;
        }
        if(op==="u32_and"){
          if(x===0n||y===0n)return constant(0n);if(x===U32)return b;if(y===U32)return a;
        }
        if(a===b&&(op==="u32_sub"||op==="u32_xor"))return constant(0n);
        if(a===b&&(op==="u32_or"||op==="u32_and"))return a;
        return intern(op,[a,b]);
      }
      const add=(a,b)=>binary("u32_add",a,b),mul=(a,b)=>binary("u32_mul",a,b),
        xor=(a,b)=>binary("u32_xor",a,b),and=(a,b)=>binary("u32_and",a,b),or=(a,b)=>binary("u32_or",a,b);
      function bitwise(){
        const zero=constant(0n),one=constant(1n),ones=constant(U32),
          rounds=recurrence.rounds.kind==="constant"?constant(recurrence.rounds.value):intern("rounds"),
          replacements=[];
        for(const c of carriers){
          const memo=new Map();
          function endpoints(id){
            if(memo.has(id))return memo.get(id);
            let v;
            if(id===c.id)v=[zero,ones];
            else if(!usesState(id)&&!usesRound(id))v=[id,id];
            else{
              const n=nodes[id];
              if(!["u32_and","u32_or","u32_xor"].includes(n.op))throw decline;
              const [a,b]=n.args.map(endpoints);
              v=[binary(n.op,a[0],b[0]),binary(n.op,a[1],b[1])];
            }
            memo.set(id,v);return v;
          }
          const [a,b]=endpoints(c.value),keep=xor(a,b),odd=binary("u32_sub",zero,and(rounds,one));
          // A per-bit truth table is constant, identity or negation.
          replacements.push(xor(and(c.id,keep),and(a,or(xor(keep,ones),odd))));
        }
        return {values:replacements,closedForm:"independent-bitwise-truth-tables"};
      }
      function polynomialFunctions(){
        const plans=carriers.map(c=>wordPolynomialPowerPlan(nodes,c,usesState,usesRound,recurrence.rounds));
        if(!plans.every(Boolean))return;
        return {values:plans.map((p,i)=>intern("polynomial_function",[carriers[i].id],{plan:p})),
          closedForm:"finite-word-polynomial-functions",
          functions:plans.map(({kind,certificate,transient,period,coefficients,table})=>({
            kind,certificate,...(kind==="period"?{transient,period}:{}),
            degree:coefficients?coefficients.length-1:Math.max(...table.map(p=>p.length-1)),
            ...(table?{powers:table.length}:{})}))};
      }
      function lifted(){
        const result=wordLiftedRecurrence(nodes,carriers,usesState,usesRound);
        if(!result)return;
        const {plan,atoms}=result,width=carriers.length,initialMemo=new Map(),deltaMemo=new Map(),
          coefficients=new Map(),moments=new Map(),zero=constant(0n),one=constant(1n),
          rounds=recurrence.rounds.kind==="constant"?constant(recurrence.rounds.value):intern("rounds");
        function power(a,n){
          if(n===0)return one;if(n===1)return a;
          const h=power(a,Math.floor(n/2)),square=mul(h,h);return n%2?mul(square,a):square;
        }
        function initial(i){
          if(initialMemo.has(i))return initialMemo.get(i);
          let v;
          if(plan.observables){
            v=one;const p=plan.observables[i];
            for(let j=0;j<p.length;j+=2){
              if(p[j]>=width){v=zero;break;}v=mul(v,power(carriers[p[j]].id,p[j+1]));
            }
          }else v=i<width?carriers[i].id:i===width?one:zero;
          initialMemo.set(i,v);return v;
        }
        function coefficient(terms){
          if(coefficients.has(terms))return coefficients.get(terms);
          const value=terms.reduce((sum,[c,p])=>{
            let term=constant(BigInt(c));
            for(let j=0;j<p.length;j+=2)term=mul(term,power(atoms[p[j]],p[j+1]));
            return add(sum,term);
          },zero);
          coefficients.set(terms,value);return value;
        }
        function delta(i,k){
          if(!k)return initial(i);
          const key=i+":"+k;if(deltaMemo.has(key))return deltaMemo.get(key);
          const v=plan.rows[i].reduce((sum,[j,terms])=>i===j?sum:add(sum,mul(coefficient(terms),delta(j,k-1))),zero);
          deltaMemo.set(key,v);return v;
        }
        function choose(k){
          if(recurrence.rounds.kind==="constant"){
            let n=recurrence.rounds.value,c=1n;for(let i=1n;i<=BigInt(k);i++)c=c*(n-i+1n)/i;
            return constant(c);
          }
          if(k===1)return rounds;
          const m=wordBinomialMoment(k);requireVector(m);moments.set(k,m);
          return intern("round_moment",[],m);
        }
        const values=carriers.map((_,i)=>{
          let v=initial(i);
          for(let k=1;k<=plan.nilpotentDepth;k++){
            const d=delta(i,k);if(val(d)===0n)continue;
            v=add(v,mul(d,choose(k)));
          }
          return v;
        });
        return {values,closedForm:"certified-lifted-binomial",
          lift:{certificate:plan.key,coordinates:plan.rows.length,depth:plan.nilpotentDepth,
            moments:[...moments.values()].map(m=>({degree:m.degree,certificate:m.certificate,denominatorShift:m.shift}))}};
      }
      const candidate=attempt(bitwise)??attempt(polynomialFunctions)??attempt(lifted);
      if(candidate){
        const byKey=new Map(outputs.map(o=>[o.offset.key,o]));
        carriers.forEach((c,i)=>{const n=nodes[c.id];n.op="load";byKey.get(n.key).value=candidate.values[i];});
        recurrence.foldedCarriers=carriers.length;recurrence.carriers=[];
        recurrence.closedForm=candidate.closedForm;
        if(candidate.functions)recurrence.functions=candidate.functions;
        if(candidate.lift)recurrence.lift=candidate.lift;
      }
    }
  }
  return {count,nodes,reads,outputs,phases,forwarded,originalStores,recurrence,
    parameterReps:params.map((p,i)=>argumentReps[i+1]),parameterDomains:[...inputs.values()].map(range)};
}

// VEX3 register encoding. The encoder describes ordinary lane operations;
// all numerical dataflow comes from the analyzed GS expression DAG.
const gsInts=(f,...args)=>Array.from(f(...args.map(v=>typeof v==="number"?BigInt(v):v)),Number);
function encoding(lanes){
  const prefix=(map,pp,l,w,reg,v,index,base,k=0,zero=false)=>l===2?
    gsInts(gs.xv_evex512_mask,map,pp,w,reg,v,index,base,k,zero):gsInts(gs.xv_vex3,map,pp,l,w,reg,v,index,base);
  const l=lanes===16?2:1;
  function instruction(map,pp,w,reg,v,rm,{index=0,base=rm,mem=false,opcode,imm8,length=l,k=0,zero=false}={}){
    const modrm=Number(gs.xv_modrm(BigInt(reg),BigInt(rm),mem));
    return [...prefix(map,pp,length,w,reg,v,index,base,k,zero),opcode,modrm,
      ...(mem?[Number(gs.xv_sib(BigInt(index),BigInt(base)))]:[]),...(imm8===undefined?[]:[imm8])];
  }
  return {vec:(map,op,d,a,b,imm8,w=0)=>instruction(map,1,w,d,a,b,{opcode:op,imm8}),
    shift:(d,a,n,right,wide=false)=>instruction(1,1,wide&&lanes===16?1:0,right?2:6,d,a,{opcode:wide?0x73:0x72,imm8:n}),
    broadcast:d=>[...instruction(1,1,0,d,0,0,{opcode:0x6e,length:0}),...instruction(2,1,0,d,0,d,{opcode:0x58})],
    loadVec:(d,masked=false)=>masked&&lanes===8?
      instruction(2,1,0,d,15,0,{opcode:0x8c,mem:true,base:8,index:0}):
      instruction(1,2,0,d,0,0,{opcode:0x6f,mem:true,base:8,index:0,k:masked?1:0,zero:masked}),
    storeVec:(d,masked=false)=>masked&&lanes===8?
      instruction(2,1,0,d,15,0,{opcode:0x8e,mem:true,base:8,index:0}):
      instruction(1,2,0,d,0,0,{opcode:0x7f,mem:true,base:8,index:0,k:masked?1:0}),
    ramp:(d,op=0xfe)=>[...prefix(1,1,l,0,d,d,0,0),op,((d&7)<<3)|5],
    compare:(d,a,b,op)=>lanes===8?instruction(1,1,0,d,a,b,{opcode:op}):
      [...instruction(1,1,0,2,a,b,{opcode:op}),0xb8,255,255,255,255,
        ...instruction(2,1,0,d,0,0,{opcode:0x7c,k:2,zero:true})]};
}

// One capability discovery per exported computation, not per inner
// loop. R15 is reserved in the corresponding machine storage plan.
export function nativeVectorContextProbe(){
  const link=createLinuxTemplateLinker(),none=Symbol(),eight=Symbol(),done=Symbol();
  link.emit(gs.xv_probe_avx(),none,none,none,none);
  link.emit(gs.xv_probe_avx512(),eight,eight);
  link.emit(gs.xv_context_avx512());link.emit([233n,-2n],done);
  link.mark(eight);link.emit(gs.xv_context_avx2());link.emit([233n,-2n],done);
  link.mark(none);link.emit(gs.xv_context_none());
  link.mark(done);link.emit(gs.xv_probe_restore());
  return link.finish();
}
// Reorder only pure, immutable lane computations. Compare the actual
// live-register pressure of several dependency-respecting schedules,
// rather than treating source traversal order as a physical contract.
const vectorTemporaries=n=>n.op==="u32_mul_hi"||n.op==="polynomial_function"?2:n.op==="affine_power"?3:0;
function vectorSchedule(nodes,outputs,count,lanes,recurrence){
  const masked=count.kind!=="constant"||count.value%BigInt(lanes)!==0n,
    registers=masked&&lanes===8?15:16,
    scratch=recurrence?.carriers.length>1?registers-1:undefined,
    budget=registers-(scratch===undefined?0:1),roots=outputs.map(o=>o.value),live=new Set();
  function visit(id){if(live.has(id))return;live.add(id);for(const a of nodes[id].args)visit(a);}
  roots.forEach(visit);
  const uses=nodes.map(()=>0),weight=[];
  for(const n of nodes){
    const args=[...new Set(n.args)].map(id=>weight[id]).sort((a,b)=>b-a);
    weight[n.id]=Math.max(1+vectorTemporaries(n),...args.map((w,i)=>w+i),
      args.length+vectorTemporaries(n));
    if(live.has(n.id))for(const a of n.args)uses[a]++;
  }
  roots.forEach(id=>uses[id]++);
  const orders=[nodes.filter(n=>live.has(n.id))];
  for(const rootOrder of [roots,[...roots].reverse(),[...roots].sort((a,b)=>weight[b]-weight[a]||a-b)]){
    for(const byWeight of [false,true]){
      const seen=new Set(),order=[];
      function emit(id){
        if(seen.has(id))return;seen.add(id);
        const n=nodes[id],args=[...new Set(n.args)];
        if(byWeight)args.sort((a,b)=>weight[b]-weight[a]||a-b);
        args.forEach(emit);order.push(n);
      }
      rootOrder.forEach(emit);orders.push(order);
    }
  }
  function cost(order,pinned){
    const remaining=uses.slice();
    let active=pinned.size,peak=active,reused=0;
    for(const n of order){
      if(pinned.has(n.id))continue;
      const dying=n.args.find(id=>!pinned.has(id)&&remaining[id]===n.args.filter(j=>j===id).length);
      if(dying===undefined)active++;else reused++;
      peak=Math.max(peak,active+vectorTemporaries(n));
      for(const a of n.args)if(--remaining[a]===0&&a!==dying&&!pinned.has(a))active--;
      if(!remaining[n.id])active--;
    }
    return {order,pinned,peak,reused,uses,masked,budget,scratch};
  }
  function best(pinned){
    let found;
    for(const order of orders){
      const candidate=cost(order,pinned);
      if(candidate.peak<=budget&&(!found||candidate.peak<found.peak||
        candidate.peak===found.peak&&candidate.reused>found.reused))found=candidate;
    }
    return found;
  }
  let selected=best(new Set(recurrence?.carriers.map(c=>c.id)??[]));
  if(!selected)return;
  // Public parameters, constants and disjoint stationary reads do not
  // change across the iteration. Retain as many profitable broadcasts
  // as the actual liveness plan can accommodate without a spill.
  if(recurrence||count.kind!=="constant"||count.value>BigInt(lanes)){
    const candidates=nodes.filter(n=>live.has(n.id)&&n.args.length===0&&
      (["constant","parameter","length","rounds","round_moment","matrix_coefficient"].includes(n.op)||n.op==="load"&&(n.stride===0||recurrence)||recurrence&&n.op==="index"))
      .sort((a,b)=>(b.op==="load"?4:b.op==="parameter"?3:2)-(a.op==="load"?4:a.op==="parameter"?3:2)||
        uses[b.id]-uses[a.id]||a.id-b.id);
    for(const n of candidates){
      const next=best(new Set([...selected.pinned,n.id]));if(next)selected=next;
    }
  }
  return selected;
}

// Affine separation is proved after subtracting common coordinates,
// including the actual extent variable. Independent interval boxes
// alone cannot establish e.g. [0,n) and [n,2*n).
function affineAdmission(plan){
  const {count,parameterDomains}=plan;
  const length={constant:"0",terms:[[-1,1]]},width=count.kind==="constant"?{constant:String(count.value),terms:[]}:
    count.kind==="length"?length:{constant:"0",terms:[[count.parameter,1]]},
    unit={constant:"1",terms:[]};
  function lower(terms){
    let constant=0n;const coefficients=new Map();
    for(const [form,sign] of terms){
      constant+=BigInt(form.constant)*BigInt(sign);
      for(const [p,c] of form.terms)coefficients.set(p,(coefficients.get(p)??0n)+BigInt(c)*BigInt(sign));
    }
    for(const [p,c] of coefficients){
      if(!c)continue;
      const interval=p===-1?[0n,U32]:parameterDomains[p];
      if(!interval)return;
      constant+=c*(c<0n?interval[1]:interval[0]);
    }
    return constant;
  }
  const nonnegative=terms=>{const n=lower(terms);return n!==undefined&&n>=0n;};
  return {
    extent:a=>nonnegative([[a,1]])&&nonnegative([[length,1],[a,-1],[a.stride===0?unit:width,-1]]),
    disjoint:(a,b)=>nonnegative([[a,1],[b,-1],[width,-1]])||
      nonnegative([[b,1],[a,-1],[a.stride===0?unit:width,-1]])
  };
}
function machine(plan,fn,selection){
  const {nodes,outputs,reads,count,phases,forwarded,originalStores,recurrence,parameterReps:reps}=plan,link=createLinuxTemplateLinker(),
    proofs=affineAdmission(plan),admission={staticSpans:0,dynamicSpans:0,staticDependences:0,dynamicDependences:0},
    fallback=Symbol(),avx2=Symbol();
  const raw=(...xs)=>link.append(xs),u32=n=>imm(n,4),
    branch=(cc,label)=>link.emit([15n,BigInt(cc),-2n],label),
    spans=[],functionTables=new Map();
  for(const a of [...reads,...outputs.map(o=>o.offset)])if(!spans.some(s=>same(s,a)))spans.push(a);
  const slots=new Map(spans.filter(a=>a.terms.length).map((a,i)=>[a.key,8*i])),
    matrixBase=8*slots.size,matrixSize=recurrence?.matrix?8*recurrence.matrix.width**2:0,
    // Three upper blocks of the augmented affine matrix and one saved
    // public region pointer. No lane values enter this scalar scratch.
    stackBytes=matrixBase+(matrixSize?3*matrixSize+8:0);
  // Normalized captured coordinates are materialized once, in a
  // private stack frame. Every fallback restores the caller's ABI.
  const stackAdjust=(release=false)=>{if(stackBytes)raw(0x48,0x81,release?0xc4:0xec,...u32(stackBytes));};
  stackAdjust();
  function stackWord(write,offset){raw(0x48,write?0x89:0x8b,0x84,0x24,...u32(offset));}
  function matrixPower(){
    const w=recurrence.matrix.width,columns=2*w,result=matrixBase,power=result+matrixSize,
      temp=power+matrixSize,saved=temp+matrixSize,bit=Symbol(),skip=Symbol(),done=Symbol(),
      cell=(base,i,j)=>base+4*(i*columns+j),
      set=(at,value)=>raw(0xc7,0x84,0x24,...u32(at),...u32(value));
    // [A S; 0 I] composition has the same upper block law as the
    // common exact sparse matrix product: A2*A1, A2*S1+S2.
    function compose(left,right,dst){
      for(let i=0;i<w;i++)for(let j=0;j<columns;j++){
        raw(0x31,0xc9); // ecx = sum modulo 2^32
        for(let k=0;k<w;k++){
          raw(0x8b,0x84,0x24,...u32(cell(left,i,k)),
            0x0f,0xaf,0x84,0x24,...u32(cell(right,k,j)),0x01,0xc1);
        }
        if(j>=w)raw(0x03,0x8c,0x24,...u32(cell(left,i,j)));
        raw(0x89,0x8c,0x24,...u32(cell(temp,i,j)));
      }
      for(let i=0;i<w;i++)for(let j=0;j<columns;j++)raw(0x8b,0x84,0x24,...u32(cell(temp,i,j)),
        0x89,0x84,0x24,...u32(cell(dst,i,j)));
    }
    raw(0x48,0x89,0xbc,0x24,...u32(saved)); // preserve public region base
    for(let i=0;i<w;i++)for(let j=0;j<columns;j++){
      set(cell(result,i,j),i===j?1:0);
      set(cell(power,i,j),j<w?recurrence.matrix.rows[i][j]:i===j-w?1:0);
    }
    scalar(recurrence.rounds);raw(0x89,0xc7);
    link.mark(bit);raw(0xf7,0xc7,1,0,0,0);branch(0x84,skip);
    compose(power,result,result);
    link.mark(skip);raw(0xd1,0xef);branch(0x84,done);
    compose(power,power,power);
    link.emit([233n,-2n],bit);link.mark(done);
    raw(0x48,0x8b,0xbc,0x24,...u32(saved));
  }
  // The caller's vector pointer stays in RDX on every fallback. RDI
  // and RSI are the immutable physical region base/length. Use only
  // volatile GPRs and vector registers; CPUID's RBX is saved explicitly.
  function parameter(i,word=false,reg=0){
    if(i===-1){raw(0x44,0x89,0xd0|reg);return;}
    const off=16+8*i,rep=reps[i],mem=0x82|(reg<<3);
    if(word||rep==="u32")raw(0x8b,mem,...u32(off));
    else if(rep==="s32")raw(0x48,0x63,mem,...u32(off));
    else raw(0x48,0x8b,mem,...u32(off));
  }
  function scalar(a,word=false){
    if(a.kind==="constant")raw(0x48,0xb8,...imm(a.value,8));
    else if(a.kind==="length")raw(0x44,0x89,0xd0);
    else parameter(a.parameter,word);
  }
  function coordinate(a){
    const slot=slots.get(a.key);
    if(slot!==undefined)stackWord(false,slot);
    else raw(0x48,0xb8,...imm(BigInt(a.constant),8));
  }
  function establishCoordinate(a){
    raw(0x48,0xb8,...imm(BigInt(a.constant),8));
    for(const [p,coefficient] of a.terms){
      parameter(p,false,1);
      if(coefficient!==1){
        raw(0x48,0x69,0xc9,...u32(coefficient));branch(0x80,fallback);
      }
      raw(0x48,0x01,0xc8);branch(0x80,fallback);
    }
    if(slots.has(a.key))stackWord(true,slots.get(a.key));
  }
  // Full region extent and every affine interval are established before
  // any load or store. Offset+count is expressed by subtraction so that
  // a large or negative captured coordinate cannot wrap into admission.
  raw(0x44,0x8b,0x12,0x44,0x8b,0x42,8); // r10=count, r8=base
  raw(0x4b,0x8d,0x04,0x90,0x48,0x39,0xf0);branch(0x87,fallback);
  raw(0x48,0xb9,...imm(4294967296n,8),0x48,0x39,0xc8);branch(0x87,fallback);
  scalar(count);raw(0x49,0x89,0xc3,0x49,0x83,0xfb,8);branch(0x82,fallback);
  raw(0x4d,0x39,0xd3);branch(0x87,fallback);
  if(recurrence){
    scalar(recurrence.rounds);raw(0x48,0x83,0xf8,1);branch(0x82,fallback);
    raw(0x48,0xb9,...imm(U32,8),0x48,0x39,0xc8);branch(0x87,fallback);
  }
  for(const a of spans){
    establishCoordinate(a);
    if(proofs.extent(a)){admission.staticSpans++;continue;}
    admission.dynamicSpans++;raw(0x4c,0x89,0xd1);
    if(a.stride===0)raw(0x48,0x83,0xe9,1);
    else raw(0x4c,0x29,0xd9);
    raw(0x48,0x39,0xc8);branch(0x87,fallback);
  }
  function independent(a,b,equal){
    if(same(a,b)){requireVector(equal);admission.staticDependences++;return;}
    if(proofs.disjoint(a,b)){admission.staticDependences++;return;}
    admission.dynamicDependences++;
    const positive=Symbol(),done=Symbol();
    coordinate(a);raw(0x48,0x89,0xc1);coordinate(b);raw(0x48,0x29,0xc1);
    // A stationary read must be outside every write span; a lane read
    // may instead coincide exactly with the corresponding output span.
    if(a.stride===0){
      branch(0x88,done);raw(0x4c,0x39,0xd9);branch(0x82,fallback);link.mark(done);return;
    }
    if(equal&&phases.length===1&&!recurrence)branch(0x84,done);
    branch(0x89,positive);raw(0x48,0xf7,0xd9);link.mark(positive);
    raw(0x4c,0x39,0xd9);branch(0x82,fallback);link.mark(done);
  }
  for(let i=0;i<outputs.length;i++){
    for(const r of reads)independent(r,outputs[i].offset,true);
    for(let j=0;j<i;j++)independent(outputs[j].offset,outputs[i].offset,false);
  }
  // A reserved, callee-preserved capability register was initialized
  // at the public machine boundary. It cannot depend on GS data.
  const narrow=vectorSchedule(nodes,outputs,count,8,recurrence),
    wide=selection==="auto"&&(count.kind!=="constant"||count.value>=16n)?vectorSchedule(nodes,outputs,count,16,recurrence):undefined;
  requireVector(narrow||wide);
  raw(0x41,0x83,0xff,8);branch(0x82,fallback);
  if(recurrence?.matrix)matrixPower();
  if(wide){
    raw(0x41,0x83,0xff,16);branch(0x82,narrow?avx2:fallback);
    raw(0x49,0x83,0xfb,16);branch(0x82,narrow?avx2:fallback);
    emitLoop(16,wide);
  }
  if(narrow){link.mark(avx2);emitLoop(8,narrow);}
  link.mark(fallback);stackAdjust(true);raw(0xc3);
  // Both SIMD widths and repeated identical function powers share a
  // single immutable coefficient table in the executable image.
  for(const {label,stride,rows} of functionTables.values()){
    link.mark(label);for(const row of rows)for(let k=0;k<stride/4;k++)raw(...u32(row[k]??0));
  }
  const bytes=link.finish();
  return {bytes,stackBytes,context:"vector-lanes-v1",parameterTypes:[0x7f,0x7f,...reps.map(r=>r==="i64"?0x7e:0x7f)],resultType:0x7f,
    identity:{function:fn.name,algorithm:recurrence?"register-carried-word-recurrence":phases.length>1?"fused-independent-word-maps":"independent-word-map",
      ...(recurrence?{recurrence:{roundCount:recurrence.rounds.kind,
        ...(recurrence.rounds.kind==="constant"?{rounds:String(recurrence.rounds.value)}:{}),
        carriers:recurrence.carriers.length,execution:recurrence.closedForm??(recurrence.carriers.length?"register-clock":"last-round-only"),
        ...(recurrence.foldedCarriers?{foldedCarriers:recurrence.foldedCarriers}:{}),
        ...(recurrence.functions?{functions:recurrence.functions}:{}),
        ...(recurrence.lift?{lift:recurrence.lift}:{}),
        ...(recurrence.matrixWidth?{matrixWidth:recurrence.matrixWidth,
          matrixPreparation:recurrence.matrix?"once-per-entry-binary-power":"compile-time-binary-power"}:{}),
        ...(recurrence.moments?{moments:recurrence.moments,powering:recurrence.powering,additive:recurrence.additive,
          constantPower:recurrence.constantPower}:{}),
        storesPerLane:outputs.length,originalStoresPerRound:originalStores}}:{}),
      ...(phases.length>1?{fusion:{stages:phases.length,stageFunctions:phases,forwardedReads:forwarded,
        eliminatedStores:originalStores-outputs.length,originalStores,finalStores:outputs.length}}:{}),features:wide?["avx2","avx512f","osxsave","xcr0"]:["avx2","osxsave","xcr0"],
      argumentReps:reps,lanes:[...(narrow?[8]:[]),...(wide?[16]:[])],operations:nodes.length,readSpans:reads.length,
      schedules:[[8,narrow],[16,wide]].filter(([,p])=>p).map(([lanes,p])=>({lanes,peakRegisters:p.peak+(p.masked&&lanes===8?1:0),
        invariantRegisters:p.pinned.size,destructiveReuse:p.reused,operations:p.order.length,masked:p.masked})),
      broadcastReads:reads.filter(r=>r.stride===0).length,writeSpans:outputs.length,
      tail:"masked-final-quantum",count:count.kind,coordinateSlots:slots.size,admission,
      ...(functionTables.size?{polynomialTables:{unique:functionTables.size,bytes:[...functionTables.values()].reduce((n,t)=>n+t.stride*t.rows.length,0)}}:{}),
      comparisons:nodes.filter(n=>n.op==="cmp_eq"||n.op==="cmp_gt").length,
      dispatch:"affine-disjoint-or-identical-spans-and-entry-capability-with-scalar-fallback",
      verification:"closed-modular-expression-and-exact-interval-admission",bytes:bytes.length}};

  function emitLoop(lanes,schedule){
    const loop=Symbol(),ramp=Symbol(),body=Symbol(),roundLoop=Symbol(),roundDone=Symbol(),
      {vec,shift,broadcast,loadVec,storeVec,compare,ramp:rampEncoding}=encoding(lanes),
      {masked,budget,pinned,order,uses,scratch}=schedule,
      globalPinned=id=>{const n=nodes[id];return n.op!=="state"&&n.op!=="index"&&(n.op!=="load"||n.stride===0);},
      remaining=uses.slice(),locations=new Map(),free=Array.from({length:budget},(_,i)=>i);
    function allocate(){requireVector(free.length);return free.shift();}
    function release(r){free.push(r);free.sort((a,b)=>a-b);}
    function consume(id,keep){
      if(--remaining[id]===0&&!pinned.has(id)){
        const r=locations.get(id);if(r!==keep)release(r);locations.delete(id);
      }
    }
    function emitNode(n,d,args){
      if(n.op==="constant"){raw(0xb8,...u32(n.value));raw(...broadcast(d));}
      else if(n.op==="parameter"){parameter(n.parameter,true);raw(...broadcast(d));}
      else if(n.op==="length"){raw(0x44,0x89,0xd0,...broadcast(d));}
      else if(n.op==="round"){raw(0x89,0xf8,...broadcast(d));}
      else if(n.op==="rounds"){raw(0x89,0xf0,...broadcast(d));}
      else if(n.op==="matrix_coefficient"){
        raw(0x8b,0x84,0x24,...u32(matrixBase+4*n.slot),...broadcast(d));
      }
      else if(n.op==="round_moment"){
        // Exact rational antiderivative modulo 2^64, followed by the
        // certified power-of-two cancellation and odd inverse in Z/2^32.
        const c=n.coefficients;
        raw(0x48,0xb8,...imm(BigInt(c.at(-1)),8));
        for(let i=c.length-2;i>=0;i--){
          raw(0x48,0x0f,0xaf,0xc6); // imul rax,rsi
          if(c[i]!=="0")raw(0x48,0xb9,...imm(BigInt(c[i]),8),0x48,0x01,0xc8);
        }
        if(n.shift)raw(0x48,0xc1,0xe8,n.shift);
        if(n.inverse!==1)raw(0x69,0xc0,...u32(n.inverse));
        raw(...broadcast(d));
      }
      else if(n.op==="index"){
        raw(0x44,0x89,0xc8,...broadcast(d));
        link.emit([...rampEncoding(d).map(BigInt),-2n],ramp);
      }else if(n.op==="load"||n.op==="state"){
        coordinate(n);
        if(n.stride===0)raw(0x41,0x8b,0x04,0x80,...broadcast(d));
        else raw(0x4c,0x01,0xc8,...loadVec(d,masked));
      }else if(Object.hasOwn(wordBinary,n.op)){
        const [map,opcode]=wordBinary[n.op];raw(...vec(map,opcode,d,args[0],args[1]));
      }else if(n.op==="cmp_eq"||n.op==="cmp_gt"){
        raw(...compare(d,args[0],args[1],n.op==="cmp_eq"?0x76:0x66));
      }else if(n.op==="u32_shl"||n.op==="u32_shr"){
        if(n.shift!==undefined)raw(...shift(d,args[0],n.shift,n.op==="u32_shr"));
        else raw(...vec(2,n.op==="u32_shl"?0x47:0x45,d,args[0],args[1]));
      }else if(n.op==="polynomial_function"){
        const a=allocate(),t=allocate(),p=n.plan,
          copy=(dst,src)=>{if(dst!==src)raw(...vec(1,0xeb,dst,src,src));},
          multiply=(dst,x,y)=>raw(...vec(2,0x40,dst,x,y)),plus=(dst,x,y)=>raw(...vec(1,0xfe,dst,x,y));
        copy(d,args[0]);
        function evaluate(degree,coefficient){
          coefficient(degree,a);
          for(let k=degree-1;k>=0;k--){
            if(k){raw(0xb8,...u32(k),...broadcast(t),...vec(1,0xfa,t,d,t));multiply(a,a,t);}
            else multiply(a,a,d);
            coefficient(k,t);plus(a,a,t);
          }
          copy(d,a);
        }
        if(p.kind==="static")evaluate(p.coefficients.length-1,(k,r)=>raw(0xb8,...u32(p.coefficients[k]),...broadcast(r)));
        else{
          const key=p.certificate+":"+p.kind,degree=Math.max(...p.table.map(row=>row.length-1)),stride=4*(degree+1);
          if(!functionTables.has(key))functionTables.set(key,{label:Symbol(),stride,rows:p.table});
          const table=functionTables.get(key).label,
            coefficient=(k,r)=>raw(0x8b,0x87,...u32(4*k),...broadcast(r)),
            address=()=>link.emit([72n,141n,61n,-2n],table);
          if(p.kind==="period"){
            const ready=Symbol();
            raw(0x89,0xf0,0x3d,...u32(p.transient));branch(0x82,ready);
            if(p.period===1)raw(0xb8,...u32(p.transient));
            else{
              raw(0x2d,...u32(p.transient),0x48,0x89,0xd7,0x31,0xd2,0xb9,...u32(p.period),
                0xf7,0xf1,0x89,0xd0,0x48,0x89,0xfa,0x05,...u32(p.transient));
            }
            link.mark(ready);raw(0x69,0xc0,...u32(stride));address();raw(0x48,0x01,0xc7);
            evaluate(degree,coefficient);
          }else{
            const bit=Symbol(),skip=Symbol(),done=Symbol();
            raw(0x89,0xf1);address();link.mark(bit);
            raw(0xf7,0xc1,1,0,0,0);branch(0x84,skip);
            evaluate(degree,coefficient);
            link.mark(skip);raw(0xd1,0xe9);branch(0x84,done);
            raw(0x48,0x81,0xc7,...u32(stride));link.emit([233n,-2n],bit);link.mark(done);
          }
        }
        release(t);release(a);
      }else if(n.op==="affine_power"){
        const a=allocate(),b=allocate(),t=allocate(),bit=Symbol(),skip=Symbol(),done=Symbol(),
          copy=(dst,src)=>{if(dst!==src)raw(...vec(1,0xeb,dst,src,src));},
          multiply=(dst,x,y)=>raw(...vec(2,0x40,dst,x,y)),plus=(dst,x,y)=>raw(...vec(1,0xfe,dst,x,y));
        // Save both coefficients before recycling any dying operand.
        copy(a,args[1]);copy(b,args[2]);copy(d,args[0]);
        raw(0x89,0xf1); // ecx = admitted public round count
        link.mark(bit);raw(0xf7,0xc1,1,0,0,0);branch(0x84,skip);
        multiply(d,a,d);plus(d,d,b);
        link.mark(skip);raw(0xd1,0xe9);branch(0x84,done);
        multiply(t,a,b);plus(b,t,b);multiply(a,a,a);
        link.emit([233n,-2n],bit);link.mark(done);
        release(t);release(b);release(a);
      }else if(n.op==="u32_mul_hi"){
        const a=allocate(),b=allocate();
        // Copy the odd operands before the even product can overwrite a
        // dying input register.
        raw(...shift(a,args[0],32,true,true),...shift(b,args[1],32,true,true),
          ...vec(1,0xf4,d,args[0],args[1],undefined,lanes===16?1:0),
          ...vec(1,0xf4,a,a,b,undefined,lanes===16?1:0),...shift(d,d,32,true,true));
        if(lanes===16)raw(...shift(a,a,32,true,true),...shift(a,a,32,false,true),...vec(1,0xeb,d,d,a));
        else raw(...vec(3,0x02,d,d,a,0xaa));
        release(a);release(b);
      }else requireVector(false);
    }
    link.emit(gs.xv_vector_start());
    if(recurrence){scalar(recurrence.rounds);raw(0x48,0x89,0xc6);}
    for(const id of pinned)if(globalPinned(id)){
      const d=allocate();locations.set(id,d);emitNode(nodes[id],d,[]);
    }
    if(masked){
      if(lanes===8)raw(...vec(1,0x76,15,15,15));
      else link.emit(gs.xv_mask16_full());
    }
    link.mark(loop);
    if(masked){
      link.emit(gs.xv_remaining(BigInt(lanes)));branch(0x83,body);
      if(lanes===8){
        raw(...broadcast(15));link.emit([...rampEncoding(15,0x66).map(BigInt),-2n],ramp);
      }else link.emit(gs.xv_mask16_tail());
    }
    link.mark(body);
    for(const id of pinned)if(!globalPinned(id)){
      const d=allocate();locations.set(id,d);emitNode(nodes[id],d,[]);
    }
    if(recurrence){
      if(recurrence.carriers.length)raw(0x31,0xff);
      else raw(0x48,0x8d,0x7e,0xff); // last round is rounds-1
      link.mark(roundLoop);
    }
    for(const n of order){
      if(pinned.has(n.id))continue;
      const args=n.args.map(i=>locations.get(i)),
        dying=n.args.find(i=>!pinned.has(i)&&remaining[i]===n.args.filter(j=>j===i).length),
        d=dying===undefined?allocate():locations.get(dying);
      locations.set(n.id,d);emitNode(n,d,args);
      for(const i of n.args)consume(i,d);
      if(!remaining[n.id]){release(d);locations.delete(n.id);}
    }
    if(recurrence?.carriers.length){
      // Advance the mathematical round clock. Only a non-final round
      // transfers the new values back to the carrier registers. The
      // ordinary parallel-move law handles simultaneous swaps/cycles.
      raw(0x48,0xff,0xc7,0x48,0x39,0xf7);branch(0x83,roundDone);
      const transfers=recurrence.carriers.map(c=>({dst:locations.get(c.id),src:{register:locations.get(c.value)}}));
      const copy=(dst,src)=>raw(...vec(1,0xeb,dst,src.register,src.register));
      if(transfers.length===1){const t=transfers[0];if(t.dst!==t.src.register)copy(t.dst,t.src);}
      else machineParallelMoves(transfers,scratch,copy);
      link.emit([233n,-2n],roundLoop);link.mark(roundDone);
    }
    // Publish only the last complete quantum, irrespective of the
    // number of preceding passes or carried rounds.
    for(const o of outputs){
      coordinate(o.offset);raw(0x4c,0x01,0xc8,...storeVec(locations.get(o.value),masked));consume(o.value);
    }
    raw(0x49,0x83,0xc1,lanes,0x4d,0x39,0xd9);branch(0x82,loop);
    if(lanes===16){
      if(masked)link.emit(gs.xv_mask16_clear());
      if(order.some(n=>n.op==="cmp_eq"||n.op==="cmp_gt"))raw(0x31,0xc0,0xc5,0xf8,0x92,0xd0);
      for(let r=0;r<16;r++)raw(...vec(1,0xef,r,r,r));
    }
    stackAdjust(true);link.emit(gs.xv_return_success());
    if(order.some(n=>n.op==="index")||masked&&lanes===8){link.mark(ramp);for(let i=0;i<lanes;i++)raw(...u32(i));}
  }
}
export function projectNativeRecordInternalVector(program,fn,argumentReps,selection,loopFusion=true,argumentDomains){
  try{return machine(analyze(program,fn,argumentReps,loopFusion,argumentDomains),fn,selection);}
  catch(error){if(error===decline)return undefined;throw error;}
}

// --- Merged from src/native-record-vector-machine.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Finite-word recurrence certificates. Reuse the exact integer polynomial
// basis: the quotient map Z -> Z/(2^32) preserves +, -, and *. All other
// round-independent word expressions are opaque coefficients, never
// polynomialized across a comparison, high product, shift or bitwise law.
const word=n=>BigInt.asUintN(32,n),lit=n=>({op:"literal",type:"int",value:String(n)}),
  _r13_variable=name=>({op:"var",type:"int",name}),_r13_op=(name,...args)=>({op:name,type:"int",args});
const arithmetic=Object.freeze({u32_add:"add",u32_sub:"sub",u32_mul:"mul"});
const unavailable=Symbol("not a polynomial word recurrence");

// A single exact source projection feeds affine, lifted and finite
// polynomial-function reduction. Opaque atoms are shared by identity.
function wordPolynomialTransition(nodes,carriers,usesState,usesRound){
  const stateSlots=new Map(carriers.map((c,i)=>[c.id,i])),width=carriers.length,
    atoms=[],slots=new Map(),memo=new Map();
  const names=Array.from({length:width},(_,i)=>"state"+i),clock=width;
  names.push("clock");
  function expression(id){
    if(memo.has(id))return memo.get(id);
    const n=nodes[id];let result;
    if(stateSlots.has(id))result=_r13_variable(names[stateSlots.get(id)]);
    else if(n._r13_op==="round")result=_r13_variable("clock");
    else if(n._r13_op==="constant")result=lit(n.value);
    else if(!usesState(id)&&!usesRound(id)){
      if(!slots.has(id)){
        slots.set(id,names.length);names.push("coefficient"+atoms.length);atoms.push(id);
      }
      result=_r13_variable(names[slots.get(id)]);
    }else if(Object.hasOwn(arithmetic,n.op))result=_r13_op(arithmetic[n.op],...n.args.map(expression));
    else throw unavailable;
    memo.set(id,result);return result;
  }
  try{
    const roots=carriers.map(c=>expression(c.value)),parameters=names.map(name=>({name,type:"int"}));
    return {roots,parameters,atoms,width,clock};
  }catch(error){if(error===unavailable)return;throw error;}
}
export function wordAffineRecurrence(nodes,carriers,usesState,usesRound){
  const projection=wordPolynomialTransition(nodes,carriers,usesState,usesRound);
  if(!projection)return;
  const {roots,parameters,atoms,width,clock}=projection,laws=[];
    for(let row=0;row<width;row++){
      const terms=recurrencePolynomialTerms(roots[row],parameters);
      if(!terms)return;
      const byState=new Map(),bias=new Map();
      for(const t of terms){
        const coefficient=word(t.coefficient);if(!coefficient)continue;
        let state=-1,degree=0;const factors=[];
        for(let i=0;i<t.powers.length;i+=2){
          const slot=t.powers[i],power=t.powers[i+1];
          if(slot<width){
            if(state!==-1||power!==1)return;
            state=slot;
          }else if(slot===clock)degree=power;
          else factors.push([atoms[slot-width-1],power]);
        }
        const term={coefficient,factors};
        if(state>=0){
          if(degree)return;
          if(!byState.has(state))byState.set(state,[]);
          byState.get(state).push(term);
        }
        else{
          if(degree>32)return;
          if(!bias.has(degree))bias.set(degree,[]);
          bias.get(degree).push(term);
        }
      }
      const linear=byState.get(row)??[],coupled=[...byState.keys()].some(i=>i!==row),
        unit=!coupled&&linear.length===1&&linear[0].coefficient===1n&&!linear[0].factors.length;
      if(!unit&&[...bias.keys()].some(d=>d!==0))return;
      laws.push({carrier:carriers[row],linear,byState:[...byState].sort((a,b)=>a[0]-b[0]),
        coupled,bias:[...bias].sort((a,b)=>a[0]-b[0]),unit});
    }
    return laws;
}

// Division in the word ring is valid only after keeping enough
// numerator bits for its even denominator factor.
function rationalWordMoment(degree,coefficients,denominator,certificate,kind){
  let odd=denominator,shift=0;
  while((odd&1n)===0n){odd>>=1n;shift++;}
  if(shift>32)return;
  let inverse=1n;
  for(let k=0;k<5;k++)inverse=word(inverse*(2n-odd*inverse));
  if(word(odd*inverse)!==1n)throw Error("Invalid word moment denominator");
  return Object.freeze({degree,coefficients:Object.freeze(coefficients.map(c=>String(BigInt.asUintN(64,c)))),
    shift,inverse:Number(inverse),certificate,kind});
}
const moments=new Map();
// S_k(n)=sum_{i=0}^{n-1} i^k. The existing exact antiderivative
// certifies its rational polynomial. To evaluate in a word ring, retain
// the low 32+v2(D) numerator bits, divide by that power of two, and
// invert the odd denominator. A 64-bit Horner evaluation suffices for
// all admitted moments (degree <=32).
export function wordClockMoment(degree){
  if(!Number.isInteger(degree)||degree<0||degree>32)return;
  if(moments.has(degree))return moments.get(degree);
  const a=_r13_variable("acc"),i=_r13_variable("clock"),
    parameters=[{name:"acc",type:"int"},{name:"clock",type:"int"}];
  let power=lit(1);
  for(let k=0;k<degree;k++)power=_r13_op("mul",power,i);
  const plan=additivePolynomialRecurrence({parameters,resultType:"int",requires:[],body:_r13_op("add",a,power)});
  if(!plan)return;
  const terms=recurrencePolynomialTerms(plan.numerator,parameters);
  if(!terms)return;
  const coefficients=Array(degree+2).fill(0n);
  for(const t of terms){
    if(t.powers.length&&!(t.powers.length===2&&t.powers[0]===1))throw Error("Non-clock moment term");
    coefficients[t.powers[1]??0]=t.coefficient;
  }
  const result=rationalWordMoment(degree,coefficients,plan.denominator,plan.key,"sum-powers");
  moments.set(degree,result);return result;
}

// A constant operator may be powered at compile time, without expanding
// the round count or computing any unbounded intermediate integer.
export function wordAffinePowerConstants(a,n){
  const [[scale,shift]]=wordAffineMatrixPower({width:1,rows:[[Number(word(a))]]},n);
  return {scale:BigInt(scale),shift:BigInt(shift)};
}

// Constant coupled operators act on [state,bias]. Bias expressions
// are arbitrary immutable lane values; the lower half is an identity.
// This representation works in any residue ring, including singular
// matrices and even coefficients. No inverse or field assumption.
export function wordConstantAffineMatrix(laws){
  if(!laws.length||laws.some(l=>l.bias.some(([degree])=>degree!==0)))return;
  const width=laws.length,rows=[];
  for(const law of laws){
    const row=Array(width).fill(0n);
    for(const [slot,terms] of law.byState){
      if(terms.some(t=>t.factors.length))return;
      row[slot]=word(terms.reduce((n,t)=>n+t.coefficient,0n));
    }
    rows.push(row.map(Number));
  }
  return {width,rows};
}
export function wordAffineMatrixPower(matrix,count){
  const {width,rows}=matrix,d=2*width,
    reduced=m=>m.map(row=>row.map(([j,c])=>[j,word(c)]).filter(([,c])=>c)),
    multiply=(a,b)=>reduced(multiplyExactMatrices(a,b));
  let power=rows.map((row,i)=>[...row.map((c,j)=>[j,BigInt(c)]).filter(([,c])=>c),[width+i,1n]]);
  power.push(...Array.from({length:width},(_,i)=>[[width+i,1n]]));
  let result=identityExactMatrix(d);
  while(count>0n){
    if(count&1n)result=multiply(power,result);
    count>>=1n;
    if(count)power=multiply(power,power);
  }
  return result.slice(0,width).map(row=>{
    const out=Array(d).fill(0);for(const [j,c] of row)out[j]=Number(c);return out;
  });
}

// Reuse the exact state's polynomial pullback closure. A nilpotent
// difference M-I proves that finitely many binomial terms suffice even
// if the original state transition is nonlinear in other coordinates.
export function wordLiftedRecurrence(nodes,carriers,usesState,usesRound){
  const p=wordPolynomialTransition(nodes,carriers,usesState,usesRound);
  if(!p)return;
  const {roots,parameters,atoms,width}=p,state={op:"var",type:"ints",name:"state"},
    slots=new Map(parameters.slice(0,width).map((v,i)=>[v.name,i])),
    values=mapNativeExpressionGraph(roots,(e,args)=>e._r13_op==="var"&&slots.has(e.name)?
      {op:"ints_get",type:"int",args:[state,lit(slots.get(e.name)),lit(0)]}:args===undefined?e:{...e,args});
  const plan=affineStateRecurrence({parameters:[{name:"state",type:"ints"},...parameters.slice(width)],
    requires:[],resultType:"ints",body:{op:"ints",type:"ints",args:values}});
  if(!plan||plan.nilpotentDepth===undefined||plan.nilpotentDepth>32)return;
  return {plan,atoms};
}

const binomials=new Map();
// Falling factorial (n)_k / k!. Pascal's identity follows from
// (n+1)_k-(n)_k=k*(n)_(k-1), which is checked in the common exact
// polynomial basis, including the zero base.
export function wordBinomialMoment(k){
  if(!Number.isInteger(k)||k<0||k>32)return;
  if(binomials.has(k))return binomials.get(k);
  const n=_r13_variable("n"),parameters=[{name:"n",type:"int"}];
  let numerator=lit(1),previous=lit(1),next=lit(1),denominator=1n;
  for(let j=0;j<k;j++){
    previous=numerator;
    numerator=_r13_op("mul",numerator,_r13_op("sub",n,lit(j)));
    next=_r13_op("mul",next,_r13_op("sub",_r13_op("add",n,lit(1)),lit(j)));
    denominator*=BigInt(j+1);
  }
  const terms=recurrencePolynomialTerms(numerator,parameters);
  if(!terms)return;
  if(k){
    const difference=recurrencePolynomialTerms(_r13_op("sub",_r13_op("sub",next,numerator),_r13_op("mul",lit(k),previous)),parameters);
    if(!difference||difference.length||terms.some(t=>!t.powers.length))throw Error("Invalid binomial identity");
  }
  const coefficients=Array(k+1).fill(0n);
  for(const t of terms)coefficients[t.powers[1]??0]=t.coefficient;
  const result=rationalWordMoment(k,coefficients,denominator,
    hashObject(["gs-code/word-binomial-v1",k,coefficients.map(String),String(denominator)]),"binomial");
  binomials.set(k,result);return result;
}

// Integer polynomial FUNCTIONS over Z/(2^32), not formal polynomial
// expressions. Every integer polynomial has integral coefficients in
// the falling factorial basis. The k-th basis polynomial is divisible
// by k! at every word input. Once v2(k!)>=32 it is the zero function.
// This finite quotient admits exact composition of even nonlinear maps.
export const wordPolynomialDimension=34;
export const wordPolynomialSemanticHash=polynomialHash;
const trim=a=>{while(a.length>1&&a.at(-1)===0)a.pop();return a;};
let polynomialKernel;
function getPolynomialKernel(){
  if(polynomialKernel)return polynomialKernel;
  const memory=new WebAssembly.Memory({initial:1,maximum:1}),
    run=new WebAssembly.Instance(new WebAssembly.Module(Buffer.from(polynomialHex,"hex")),{env:{memory}}).exports,
    words=new DataView(memory.buffer),raw=new Uint8Array(memory.buffer),
    dimension=Number(run.wp_dimension()),workspace=Number(run.wp_workspace_words()),status=Number(run.wp_status_word());
  if(dimension!==wordPolynomialDimension||workspace!==polynomialWorkspace.length||status<0||status>=workspace)
    throw Error("Invalid GS word polynomial workspace");
  return polynomialKernel={run,words,raw,dimension,workspace,status};
}
// Stage mathematical words before borrowing the reusable physical arena.
// In particular, an input iterator or proxy cannot reenter its owner
// while a computation is in progress. All arithmetic belongs to GS.
function polynomialInput(values,limit=wordPolynomialDimension){
  const a=Array.from(values,v=>Number(word(BigInt(v))));
  return a.length>limit?a.slice(0,limit):a;
}
function polynomialScope(run,dataWords=0){
  const k=getPolynomialKernel(),end=4*(k.workspace+dataWords);
  if(end>k.raw.length)throw Error("GS word polynomial arena extent");
  const put=(offset,values)=>{for(let i=0;i<values.length;i++)k.words.setUint32(4*(offset+i),values[i],true);},
    get=(offset,count)=>Array.from({length:count},(_,i)=>k.words.getUint32(4*(offset+i),true));
  k.raw.fill(0,0,end);put(0,polynomialWorkspace);
  try{return run(k,put,get);}
  finally{k.raw.fill(0,0,end);}
}
function polynomialResult(k,get,entry,...args){
  if(k.run[entry](k.workspace,0,...args)!==1||get(k.status,1)[0]!==1)
    throw Error("Invalid GS word polynomial function");
  return trim(get(0,k.dimension));
}
export function evaluateWordPolynomialFunction(coefficients,x){
  const a=polynomialInput(coefficients),v=word(BigInt(x));
  return polynomialScope((k,put)=>{
    put(0,a);return k.run.wp_value(k.workspace,0,v);
  });
}
function canonicalFunction(values){
  const a=polynomialInput(values);
  if(a.length!==wordPolynomialDimension)throw Error("Invalid polynomial determining grid");
  return polynomialScope((k,put,get)=>{
    put(0,a);return polynomialResult(k,get,"wp_canonical");
  });
}
const sampleFunction=f=>canonicalFunction(Array.from({length:wordPolynomialDimension},(_,i)=>f(BigInt(i))));
export function composeWordPolynomialFunctions(outer,inner){
  const a=polynomialInput(outer),b=polynomialInput(inner);
  return polynomialScope((k,put,get)=>{
    put(0,a);put(k.dimension,b);return polynomialResult(k,get,"wp_compose");
  });
}
export function powerWordPolynomialFunction(f,n){
  n=BigInt(n);if(n<=0n)return [0,1];
  if(n<=4294967295n){
    const a=polynomialInput(f);
    return polynomialScope((k,put,get)=>{
      put(0,a);return polynomialResult(k,get,"wp_power",n);
    });
  }
  // The native record clock is a word. Preserve the unbounded host
  // API by composing the very same GS functions for wider counts.
  let result=[0,1],power=polynomialInput(f);
  while(n>0n){
    if(n&1n)result=composeWordPolynomialFunctions(power,result);
    n>>=1n;
    if(n)power=composeWordPolynomialFunctions(power,power);
  }
  return result;
}
// Portable bulk execution prepares a single powered function for the
// whole collection. Only fixed-size physical staging is host-owned;
// lane evaluation, composition, normalization and power are GS code.
export function applyWordPolynomialFunction(coefficients,values,rounds=1n){
  const a=polynomialInput(coefficients),data=Uint32Array.from(values,v=>Number(word(BigInt(v)))),n=BigInt(rounds);
  if(!data.length||n<=0n)return data;
  const k=getPolynomialKernel(),capacity=k.raw.length/4-k.workspace;
  if(n!==1n&&n<=4294967295n&&data.length<=capacity){
    return polynomialScope((kernel,put,get)=>{
      put(0,a);put(kernel.workspace,data);
      if(kernel.run.wp_transform(kernel.workspace+data.length,0,n)!==1||get(kernel.status,1)[0]!==1)
        throw Error("GS word polynomial transformation failed");
      data.set(get(kernel.workspace,data.length));
      return data;
    },data.length);
  }
  const power=n===1n?a:powerWordPolynomialFunction(a,n);
  for(let at=0;at<data.length;at+=capacity){
    const count=Math.min(capacity,data.length-at);
    polynomialScope((kernel,put,get)=>{
      put(0,power);put(kernel.workspace,data.subarray(at,at+count));
      if(kernel.run.wp_apply(kernel.workspace+count,0)!==1)
        throw Error("GS word polynomial application failed");
      data.set(get(kernel.workspace,count),at);
    },count);
  }
  return data;
}
function constantPolynomialFunction(nodes,carrier,usesState,usesRound){
  const p=wordPolynomialTransition(nodes,[carrier],usesState,usesRound);
  if(!p||p.atoms.length)return;
  const terms=recurrencePolynomialTerms(p.roots[0],p.parameters);
  if(!terms||terms.some(t=>t.powers.length&&(t.powers.length!==2||t.powers[0]!==0)))return;
  function power(x,n){
    let r=1n;while(n>0n){if(n&1n)r=word(r*x);n>>=1n;if(n)x=word(x*x);}return r;
  }
  const f=sampleFunction(x=>terms.reduce((v,t)=>word(v+word(t.coefficient)*
    power(x,BigInt(t.powers[1]??0))),0n));
  if(f.length<3)return; // the ordinary affine reduction is cheaper
  return f;
}
export function wordPolynomialPowerPlan(nodes,carrier,usesState,usesRound,rounds){
  const f=constantPolynomialFunction(nodes,carrier,usesState,usesRound);
  if(!f)return;
  const certificate=hashObject(["gs-code/word-polynomial-function-v1",32,wordPolynomialDimension,f]);
  if(rounds.kind==="constant")return {kind:"static",coefficients:powerWordPolynomialFunction(f,rounds.value),certificate};
  // Exact equality in the finite function quotient proves eventual
  // periodicity for EVERY initial word, not just a sampled trajectory.
  const seen=new Map(),table=[];let p=[0,1];
  for(let i=0;i<=64;i++){
    const key=p.join(",");
    if(seen.has(key))return {kind:"period",transient:seen.get(key),period:i-seen.get(key),table,certificate};
    seen.set(key,i);table.push(p);p=composeWordPolynomialFunctions(f,p);
  }
  const powers=[f];
  for(let k=1;k<32;k++)powers.push(composeWordPolynomialFunctions(powers.at(-1),powers.at(-1)));
  return {kind:"binary",table:powers,certificate};
}

