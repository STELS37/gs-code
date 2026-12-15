// Calibrated physical costs are estimates, not semantic proofs or device
// capabilities. The same nonnegative law represents launch, computation
// and data movement without assuming a particular processor or ISA.
const fail=m=>{throw Error("GS physical cost: "+m);};
const finite=n=>typeof n==="number"&&Number.isFinite(n)&&n>=0;
const extent=n=>Number.isSafeInteger(n)&&n>=0;
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function solve(a,b){
  const n=b.length,m=a.map((row,i)=>[...row,b[i]]),
    scale=Math.max(...a.flat().map(Math.abs));
  if(!scale||!Number.isFinite(scale))return;
  for(let i=0;i<n;i++){
    let pivot=i;
    for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[pivot][i]))pivot=j;
    if(Math.abs(m[pivot][i])<=scale*1e-12)return;
    [m[i],m[pivot]]=[m[pivot],m[i]];
    const div=m[i][i];for(let j=i;j<=n;j++)m[i][j]/=div;
    for(let j=0;j<n;j++)if(j!==i){
      const x=m[j][i];for(let k=i;k<=n;k++)m[j][k]-=x*m[i][k];
    }
  }
  return m.map(row=>row[n]);
}
// Enumerate the seven nonempty active sets of a three-variable NNLS
// problem. Relative-error weighting keeps the largest tensors from
// drowning out launch costs. Normalization and pivot checks handle
// constant axes and collinear arithmetic/byte features.
function fit(rows){
  const scales=[1,Math.max(1,median(rows.map(r=>r.work))),Math.max(1,median(rows.map(r=>r.bytes)))],
    unit=median(rows.map(r=>r.ns)),xs=rows.map(r=>[1,r.work/scales[1],r.bytes/scales[2]]),
    ys=rows.map(r=>r.ns/unit);
  let best;
  for(let mask=1;mask<8;mask++){
    const ids=[0,1,2].filter(i=>mask&(1<<i)),n=ids.length,
      a=Array.from({length:n},()=>Array(n).fill(0)),b=Array(n).fill(0);
    for(let r=0;r<rows.length;r++){
      const x=ids.map(i=>xs[r][i]/ys[r]);
      for(let i=0;i<n;i++){b[i]+=x[i];for(let j=0;j<n;j++)a[i][j]+=x[i]*x[j];}
    }
    const v=solve(a,b);
    if(!v||v.some(x=>!finite(x)))continue;
    const coeff=[0,0,0];ids.forEach((i,j)=>coeff[i]=v[j]);
    const error=xs.reduce((s,x,i)=>s+(dot(x,coeff)/ys[i]-1)**2,0)/rows.length;
    if(!Number.isFinite(error))continue;
    if(!best||error<best.error-1e-12)best={error,coeff,scales,unit};
  }
  if(!best)return;
  const weights=best.coeff.map((x,i)=>x*best.unit/best.scales[i]);
  if(weights.some(x=>!finite(x)))return;
  return weights;
}
const predict=(weights,row)=>dot(weights,[1,row.work,row.bytes]);
function comparable(row){
  return row&&extent(row.work)&&extent(row.bytes)&&Array.isArray(row.shape)&&row.shape.length>0&&
    row.shape.every(n=>Number.isSafeInteger(n)&&n>0);
}
// Inputs are distinct calibrated physical shapes with positive measured
// costs. Leave-one-shape-out errors are empirical uncertainty, not a
// distribution-free or worst-case timing guarantee. No model is emitted
// for insufficient, unstable, or unsupported observations.
export function fitNativePhysicalCost(observations,{minShapes=6,maxShapes=48,maxErrorFactor=3}={}){
  if(!Array.isArray(observations)||!Number.isSafeInteger(minShapes)||minShapes<4||
    !Number.isSafeInteger(maxShapes)||maxShapes<minShapes||maxShapes>128||
    !finite(maxErrorFactor)||maxErrorFactor<1)fail("invalid fit configuration");
  if(!observations.length)return;
  const dims=observations[0]?.shape?.length,seen=new Set(),rows=[];
  for(const r of observations){
    if(!comparable(r)||r.shape.length!==dims||!finite(r.ns)||r.ns<=0)fail("invalid observation");
    const key=JSON.stringify(r.shape);
    if(seen.has(key))fail("duplicate observation shape");
    seen.add(key);rows.push({shape:[...r.shape],work:r.work,bytes:r.bytes,ns:r.ns});
  }
  if(rows.length<minShapes)return;
  rows.sort((a,b)=>a.work-b.work||a.bytes-b.bytes||JSON.stringify(a.shape).localeCompare(JSON.stringify(b.shape)));
  const selected=rows.length<=maxShapes?rows:Array.from({length:maxShapes},(_,i)=>rows[Math.floor(i*(rows.length-1)/(maxShapes-1))]),
    weights=fit(selected);
  if(!weights)return;
  const residuals=[];
  for(const row of selected){
    const local=fit(selected.filter(r=>r!==row));
    if(!local)return;
    const ns=predict(local,row);
    if(!Number.isFinite(ns)||ns<=0)return;
    residuals.push(Math.max(ns/row.ns,row.ns/ns));
  }
  const training=new Set(selected);
  for(const row of rows)if(!training.has(row)){
    const ns=predict(weights,row);
    if(!Number.isFinite(ns)||ns<=0)return;
    residuals.push(Math.max(ns/row.ns,row.ns/ns));
  }
  // Also include residuals of the final fit. LOO may use a different
  // active set; a full-data fit is not necessarily uniformly better.
  for(const row of selected){
    const ns=predict(weights,row);
    if(!Number.isFinite(ns)||ns<=0)return;
    residuals.push(Math.max(ns/row.ns,row.ns/ns));
  }
  const errorFactor=residuals.reduce((n,r)=>Math.max(n,r),1.05);
  if(errorFactor>maxErrorFactor)return;
  const axes=Array.from({length:dims},(_,i)=>[
    Math.min(...selected.map(r=>r.shape[i])),Math.max(...selected.map(r=>r.shape[i]))]),
    physical=[[Math.min(...selected.map(r=>r.work)),Math.max(...selected.map(r=>r.work))],
      [Math.min(...selected.map(r=>r.bytes)),Math.max(...selected.map(r=>r.bytes))]],
    intensity=selected.every(r=>r.bytes>0)?[Math.min(...selected.map(r=>r.work/r.bytes)),Math.max(...selected.map(r=>r.work/r.bytes))]:undefined;
  const description={schema:"gs-code/native-physical-cost-v1",
    coefficients:{launchNs:weights[0],nsPerWork:weights[1],nsPerByte:weights[2]},
    observations:rows.length,fittedShapes:selected.length,errorFactor,axes,physical,...(intensity?{intensity}:{}),
    medianErrorFactor:median(residuals)};
  function estimate(row){
    if(!comparable(row)||row.shape.length!==dims)fail("invalid forecast footprint");
    if(row.shape.some((x,i)=>x<axes[i][0]||x>axes[i][1])||
      [row.work,row.bytes].some((x,i)=>x<physical[i][0]||x>physical[i][1])||
      intensity&&(!row.bytes||row.work/row.bytes<intensity[0]*(1-1e-12)||row.work/row.bytes>intensity[1]*(1+1e-12)))return;
    // An axis-aligned extent alone can cover large unobserved corners.
    // Require a nearby measured geometry as well (factor two per axis).
    if(!selected.some(r=>r.shape.every((x,i)=>Math.max(x/row.shape[i],row.shape[i]/x)<=2)))return;
    const ns=predict(weights,row);
    if(!Number.isFinite(ns)||ns<=0||!Number.isFinite(ns*errorFactor))return;
    return {ns,lowerNs:ns/errorFactor,upperNs:ns*errorFactor,errorFactor};
  }
  return Object.freeze({describe:()=>structuredClone(description),estimate});
}

// Passive evidence from real completed executions. Keep only recent
// measurements of bounded geometry, never programs, values or payloads.
// The fitted law is the same physical cost model used by device placement.
// A rejected or unsupported forecast has no effect on semantic execution.
const passiveCostModels=new WeakMap(),passiveShapes=12,passiveRepeats=3;
const passiveKey=r=>JSON.stringify([r.shape,r.work,r.bytes]);
export function recordNativePhysicalCostFeedback(prior,footprint,ns,retainedBytes){
  if(!comparable(footprint)||footprint.shape.length>8||!finite(ns)||ns<=0||
    retainedBytes!==undefined&&!extent(retainedBytes))return prior;
  const key=passiveKey(footprint),rows=(prior?.rows??[]).filter(r=>r.key!==key),
    previous=prior?.rows.find(r=>r.key===key),
    measurements=Object.freeze([...(previous?.measurements??[]),Object.freeze({ns,retainedBytes})].slice(-passiveRepeats)),
    row=Object.freeze({key,shape:Object.freeze(footprint.shape.slice()),work:footprint.work,bytes:footprint.bytes,measurements});
  rows.push(row);
  const retired=rows.length>passiveShapes;
  if(retired)rows.shift();
  const observations=(prior?.observations??0)+1,
    profile=Object.freeze({rows:Object.freeze(rows),observations});
  let model=prior&&passiveCostModels.get(prior);
  const prediction=model?.estimate(footprint),
    stable=r=>Math.max(...r.measurements.map(m=>m.ns))<=3*Math.min(...r.measurements.map(m=>m.ns)),
    stableWindow=rows.every(stable);
  if(retired||!stableWindow||prediction&&(ns<prediction.lowerNs*.8||ns>prediction.upperNs*1.25))model=undefined;
  // Refitting is bounded and amortized. Do not repeatedly fit an
  // unstable regime between scheduled observations.
  if(stableWindow&&rows.length>=6&&(prior?.rows.length<6||observations%4===0)){
    const unique=new Set(rows.map(r=>JSON.stringify(r.shape)));
    model=unique.size===rows.length?fitNativePhysicalCost(rows.map(r=>({
      shape:r.shape,work:r.work,bytes:r.bytes,ns:median(r.measurements.map(m=>m.ns))
    })),{maxShapes:passiveShapes}):undefined;
  }
  if(model)passiveCostModels.set(profile,model);
  return profile;
}
export function forecastNativePhysicalCostFeedback(profile,footprint){
  if(!profile||!comparable(footprint))return;
  const row=profile.rows.find(r=>r.key===passiveKey(footprint));
  if(row?.measurements.length===passiveRepeats){
    const times=row.measurements.map(m=>m.ns),lo=Math.min(...times),hi=Math.max(...times);
    if(hi>lo*3)return;
    const memory=row.measurements.map(m=>m.retainedBytes);
    return {ns:median(times),lowerNs:lo*.85,upperNs:hi*1.15,measured:true,
      ...(memory.every(extent)?{retainedBytes:median(memory)}:{})};
  }
  const estimated=passiveCostModels.get(profile)?.estimate(footprint);
  return estimated?{...estimated,measured:false}:undefined;
}
// This is a conservative accounting estimate for the small numeric
// profile and its optional fitted model, including duplicate fit rows.
export function nativePhysicalCostFeedbackBytes(profile){
  if(!profile)return 0;
  return 512+profile.rows.reduce((n,r)=>n+384+2*r.key.length+32*r.shape.length+64*r.measurements.length,0)+
    (passiveCostModels.has(profile)?4096+profile.rows.length*256:0);
}
// Cost feedback can overturn a structural choice only with separated
// empirical intervals on both alternatives. Missing measurements are
// not treated as zero cost. No alternative is run to obtain evidence.
export function chooseNativePhysicalCostFeedback(baseline,alternatives){
  if(!baseline.forecast)return baseline;
  let best=baseline;
  for(const candidate of alternatives){
    if(candidate===baseline||!candidate.forecast)continue;
    if(candidate.forecast.upperNs<baseline.forecast.lowerNs*.9&&
      candidate.forecast.upperNs<best.forecast.upperNs)best=candidate;
  }
  return best;
}

// Logical operand extent, not a claim of physical cache traffic. Fit
// coefficients absorb local vector width, memory hierarchy and thread
// overhead. Keep kernel/format and alignment regimes separate.
export function nativeTensorCostFootprint(shape){
  if(!Array.isArray(shape)||!["packed","matmul","accumulate"].includes(shape[0]))return;
  const [op,m,k,n,format,group,payload]=shape;
  const work=m*k*n,bytes=4*(m*k+m*n)+(op==="packed"?payload:4*k*n)+(op==="accumulate"?4*m*n:0);
  if(![m,k,n].every(x=>extent(x)&&x>0)||!extent(work)||!extent(bytes)||!work||!bytes)return;
  const regime=JSON.stringify([op,format??null,group??0,m===1?"decode":m<=16?"short":"wide",
    k%32===0,k%256===0,n%8===0,n%32===0]);
  return {regime,shape:[m,k,n],work,bytes};
}
