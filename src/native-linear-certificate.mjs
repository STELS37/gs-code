// Small certificate kernel for integer affine inequalities.
// Trusted rules: Boolean decomposition, positive integer linear combination,
// exact division of integer left-hand coefficients with floor of the bound,
// and contradiction 0 <= negative. No search heuristic or model solver.
export const linearRefutationSchema="gs-code/linear-refutation-v2";

// Saturate deterministic facts before branching. A signed DAG node is
// expanded once on a branch. Disjunctions already satisfied by those facts
// disappear, contradictory alternatives close without arithmetic, and unit
// alternatives propagate without copying a branch.
export function* linearBranches(formula,tick){
  const stack=[{pending:[[formula,true]],choices:[],facts:new Map(),rows:[],booleans:new Map()}];
  function signed(f,positive){
    while(f.kind==="not"){tick();f=f.arg;positive=!positive;}
    return [f,positive];
  }
  function known(branch,f,positive){
    [f,positive]=signed(f,positive);
    const value=f.kind==="bool"?f.value:branch.facts.get(f);
    return value===undefined?undefined:value===positive;
  }
  while(stack.length){
    tick();
    const branch=stack.pop();let dead=false,split=false;
    for(;;){
      while(branch.pending.length){
        tick();
        const [f,positive]=signed(...branch.pending.pop());
        if(branch.facts.has(f)){
          if(branch.facts.get(f)!==positive){dead=true;break;}
          continue;
        }
        branch.facts.set(f,positive);
        switch(f.kind){
          case "bool":if(f.value!==positive)dead=true;break;
          case "boolean-variable":
            if(branch.booleans.has(f.name)&&branch.booleans.get(f.name)!==positive)dead=true;
            else branch.booleans.set(f.name,positive);
            break;
          case "le":{
            const x=f.expr;
            branch.rows.push(positive?{a:x.coeff,b:-x.constant}:{a:x.coeff.map(v=>-v),b:x.constant-1n});
            break;
          }
          case "and":case "or":
            if((f.kind==="and")===positive){
              for(const arg of f.args)branch.pending.push([arg,positive]);
            }else branch.choices.push({args:f.args,positive});
            break;
          default:throw new Error("Nonboolean linear constraint "+f.kind);
        }
        if(dead)break;
      }
      if(dead||!branch.choices.length)break;
      // Propagate every forced alternative before committing to a split.
      let selected=-1,alternatives,propagated=false;
      for(let i=branch.choices.length-1;i>=0;i--){
        const choice=branch.choices[i],unknown=[];
        let satisfied=false;
        for(const arg of choice.args){
          tick();
          const truth=known(branch,arg,choice.positive);
          if(truth===true){satisfied=true;break;}
          if(truth===undefined)unknown.push(arg);
        }
        if(satisfied){
          branch.choices.splice(i,1);
          if(selected>i)selected--;
          continue;
        }
        if(!unknown.length){dead=true;break;}
        if(unknown.length===1){
          branch.choices.splice(i,1);
          branch.pending.push([unknown[0],choice.positive]);
          propagated=true;break;
        }
        if(selected<0||unknown.length<alternatives.length){selected=i;alternatives=unknown;}
      }
      if(dead)break;
      if(propagated)continue;
      if(selected<0)break;
      const choice=branch.choices.splice(selected,1)[0];
      for(const arg of alternatives){
        tick(branch.choices.length+branch.facts.size+branch.rows.length+branch.booleans.size+1);
        stack.push({pending:[[arg,choice.positive]],choices:branch.choices.slice(),facts:new Map(branch.facts),
          rows:branch.rows.slice(),booleans:new Map(branch.booleans)});
      }
      split=true;break;
    }
    if(!dead&&!split)yield branch;
  }
}

// Trace objects are private solver provenance. Serialize only ancestors of
// the final contradictory inequality, sharing repeated derivations by index.
export function compactLinearTrace(root,inputCount,tick){
  const ids=new Map(),steps=[],stack=[[root,false]];
  const reference=trace=>typeof trace==="number"?trace:ids.get(trace);
  while(stack.length){
    tick();
    const [trace,ready]=stack.pop();
    if(typeof trace==="number"||ids.has(trace))continue;
    if(!ready){
      stack.push([trace,true]);
      for(const child of trace.parents)stack.push([child,false]);
    }else{
      const parents=trace.parents.map(reference);
      if(parents.some(id=>id===undefined))throw new Error("Broken linear proof provenance");
      ids.set(trace,inputCount+steps.length);
      steps.push(trace.kind==="divide"?["d",parents[0]]:["e",...parents,trace.pivot]);
    }
  }
  return {steps,contradiction:reference(root)};
}

const abs=x=>x<0n?-x:x;
function gcd(a,b,tick){
  a=abs(a);b=abs(b);
  while(b){tick();[a,b]=[b,a%b];}
  return a;
}
function floor(a,b){const q=a/b;return a<0n&&a%b!==0n?q-1n:q;}
const isIndex=(x,n)=>Number.isSafeInteger(x)&&x>=0&&x<n;
// Both whole-formula checking and branch reuse execute this one kernel.
// A branch certificate is evidence only for its supplied current rows.
function linearChecker(parameters,{maxWork=200000,timeoutMs=2000,maxBits=65536}={}){
  let work=0,steps=0;const deadline=performance.now()+timeoutMs;
  const reject=message=>{throw new Error(message);};
  const tick=(n=1)=>{
    work+=n;
    if(work>maxWork||performance.now()>deadline)reject("Linear certificate checking budget exhausted");
  };
  const width=parameters.filter(p=>p.type==="int").length;
  const bounded=x=>{
    if(typeof x!=="bigint")reject("Invalid linear coefficient");
    const bits=abs(x).toString(2).length;
    if(bits>maxBits)reject("Linear certificate coefficient budget exhausted");
    tick(1+Math.ceil(bits/64));return x;
  };
  function verify(input,proof){
    if(!proof||!Array.isArray(proof.steps)||proof.steps.length>maxWork-work)
      reject("Missing or invalid linear branch refutation");
    const rows=input.slice();
    for(const r of rows){if(r.a.length!==width)reject("Invalid linear row width");r.a.forEach(bounded);bounded(r.b);}
    for(const step of proof.steps){
      tick(width+1);steps++;
      if(!Array.isArray(step))reject("Invalid linear derivation");
      let row;
      if(step[0]==="d"&&step.length===2&&isIndex(step[1],rows.length)){
        const source=rows[step[1]];
        let divisor=0n;
        for(const v of source.a)divisor=gcd(divisor,v,tick);
        if(divisor<=1n)reject("Invalid integer division rule");
        row={a:source.a.map(v=>v/divisor),b:floor(source.b,divisor)};
      }else if(step[0]==="e"&&step.length===4&&isIndex(step[1],rows.length)&&isIndex(step[2],rows.length)&&isIndex(step[3],width)){
        const p=rows[step[1]],n=rows[step[2]],i=step[3],x=-n.a[i],y=p.a[i];
        if(x<=0n||y<=0n)reject("Invalid elimination signs");
        row={a:p.a.map((v,j)=>bounded(x*v+y*n.a[j])),b:bounded(x*p.b+y*n.b)};
      }else reject("Invalid linear derivation reference");
      rows.push(row);
    }
    if(!isIndex(proof.contradiction,rows.length))reject("Missing contradiction");
    const row=rows[proof.contradiction];
    if(row.b>=0n||row.a.some(v=>v!==0n))reject("Derivation does not establish a contradiction");
  }
  return {tick,verify,stats:()=>({steps,work})};
}
export function checkLinearBranchRefutation(rows,parameters,proof,options){
  const checker=linearChecker(parameters,options);
  try{checker.verify(rows,proof);return {status:"verified",...checker.stats()};}
  catch(error){return {status:"rejected",reason:error.message,...checker.stats()};}
}
export function checkLinearRefutation(formula,parameters,certificate,{maxWork=200000,...options}={}){
  const checker=linearChecker(parameters,{maxWork,...options});
  let branchCount=0;
  try{
    if(!certificate||certificate.schema!==linearRefutationSchema||!Array.isArray(certificate.branches)||
      certificate.branches.length>maxWork)throw new Error("Invalid linear certificate");
    for(const branch of linearBranches(formula,checker.tick))
      checker.verify(branch.rows,certificate.branches[branchCount++]);
    if(branchCount!==certificate.branches.length)throw new Error("Unexpected extra branch refutations");
    return {status:"verified",branches:branchCount,...checker.stats()};
  }catch(error){return {status:"rejected",reason:error.message,branches:branchCount,...checker.stats()};}
}
