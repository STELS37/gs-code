// Full-frame invalidation versus dirty tiles in the same CPU rasterizer.
// Compare complete RGBA frames after every operation, outside timed sections.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import * as current from "../src/native-raster.mjs";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
const {createNativeRasterSurface}=current;

const median=values=>{const a=[...values].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};

async function sharedEffects(){
  const count=Number(process.argv[3]??20),trials=Number(process.argv[4]??7),baselinePath=process.argv[5];
  if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(trials)||trials<1)
    throw new Error("Expected positive scene and paired trial counts");
  const baseline=baselinePath?await import(pathToFileURL(resolve(baselinePath)).href):current;
  const w=192,h=128,rect=(coords,color)=>({kind:"rect",coords,color,visible:true}),
    collective=process.argv[2]==="--collective-effects";
  function make(module,pool,mode,i){
    const concealed=mode==="opaque"||mode==="joint"||mode==="partition",
      s=module.createNativeRasterSurface({width:w,height:h,background:"#"+(concealed?i+1:1).toString(16).padStart(6,"0"),sharedFacts:pool});
    if(concealed){
      for(let j=0;j<16;j++)s.set("hidden"+j,rect([0,0,w,h],"#"+(i*16+j+1).toString(16).padStart(6,"0")));
      const material={gradient:{coords:[0,0,w,h],from:"#165899",to:"#f1a04b"},visible:true};
      if(mode==="opaque")s.set("cover",{...material,kind:i%2?"ellipse":"rect",coords:i%2?[-w,-h,2*w,2*h]:[0,0,w,h]});
      else if(mode==="joint"){
        for(let y=0;y<h;y+=32){
          s.set("left"+y,{...material,kind:"rect",coords:[0,y,w,y+16]});
          s.set("right"+y,rect([0,y+16,w,y+32],"#496c99"));
        }
      }else if(i%2){
        for(let y=0;y<h;y+=16)s.set("part"+y,{...material,kind:"rect",coords:[0,y,w,y+16]});
      }else{
        for(let x=0;x<w;x+=16)s.set("part"+x,{...material,kind:"rect",coords:[x,0,x+16,h]});
      }
    }else for(let j=0;j<12;j++)s.set("layer"+j,{kind:"ellipse",coords:[j*4-20,j*3-12,w-j*3,h-j*2],
      visible:true,color:mode==="translucent"?"#317f5a88":"#317f5a"});
    s.set("top",rect([5,7,w-5,h-7],"#40503088"));
    return s;
  }
  function measure(module,shared,mode,expected){
    const pool=shared?module.createNativeRasterFactPool({resources:false}):false;
    let setupMs=0,flushMs=0,shapeVisits=0,pixels=0,hits=0;
    try{
      const seed=make(module,pool,mode,0);seed.flush();assert.deepEqual(seed.pixels(),expected);
      for(let i=1;i<=count;i++){
        const start=performance.now(),s=make(module,pool,mode,i),ready=performance.now();
        const r=s.flush();flushMs+=performance.now()-ready;setupMs+=ready-start;
        shapeVisits+=r.shapeVisits;pixels+=r.pixels;hits+=r.sharedFrameHits;
        assert.deepEqual(s.pixels(),expected);
      }
      return {setupMs,flushMs,totalMs:setupMs+flushMs,shapeVisits,pixels,hits,sharedEstimatedBytes:pool?pool.stats().estimatedBytes:0};
    }finally{pool?.close?.();}
  }
  const results=[];
  for(const mode of collective?["joint","partition","opaque","translucent","partialOpaque"]:["opaque","translucent","partialOpaque"]){
    const bare=make(current,false,mode,0);bare.flush();const expected=bare.pixels(),a=[],b=[];
    for(let i=0;i<trials;i++){
      const before=()=>a.push(measure(baseline,Boolean(baselinePath),mode,expected));
      const after=()=>b.push(measure(current,true,mode,expected));
      if(i%2){after();before();}else{before();after();}
    }
    const report=rows=>({...rows[0],setupMs:median(rows.map(r=>r.setupMs)),flushMs:median(rows.map(r=>r.flushMs)),
      totalMs:median(rows.map(r=>r.totalMs))});
    const before=report(a),after=report(b);
    results.push({mode,before,after,flushRatio:before.flushMs/after.flushMs,totalRatio:before.totalMs/after.totalMs});
  }
  if(collective){
    function updates(module){
      const s=make(module,false,"joint",0);s.flush();const expected=s.pixels();
      let ms=0,pixels=0,visits=0;
      for(let i=0;i<count;i++){
        const start=performance.now();
        s.set("hidden15",rect([0,0,w,h],"#"+(i+1000).toString(16).padStart(6,"0")));
        const r=s.flush();ms+=performance.now()-start;pixels+=r.pixels;visits+=r.shapeVisits;
        assert.deepEqual(s.pixels(),expected);
      }
      return {ms,pixels,visits};
    }
    if(baselinePath){
      const a=[],b=[];
      for(let i=0;i<trials;i++)if(i%2){b.push(updates(current));a.push(updates(baseline));}
      else{a.push(updates(baseline));b.push(updates(current));}
      const report=rows=>({...rows[0],ms:median(rows.map(r=>r.ms))}),before=report(a),after=report(b);
      results.push({mode:"hiddenEdits",before,after,ratio:before.ms/after.ms});
    }
  }
  console.log(JSON.stringify({width:w,height:h,independentScenes:count,pairedTrials:trials,
    baseline:baselinePath?"previous shared raster implementation":"current raster without shared facts",results,
    parity:"byte-identical RGBA against uncached reference",
    scope:"Warm shared pool, distinct scene creation and flush timed separately; excludes initial seed, readback, parity comparison, display and PNG encoding."},null,2));
}

async function partialEffects(){
  const count=Number(process.argv[3]??8),trials=Number(process.argv[4]??7),baselinePath=process.argv[5];
  if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(trials)||trials<1)
    throw new Error("Expected positive scene and paired trial counts");
  const baseline=baselinePath?await import(pathToFileURL(resolve(baselinePath)).href):undefined;
  const w=192,h=128,rect=(coords,color,extra={})=>({kind:"rect",coords,color,visible:true,...extra});
  const modes=["partialGradient","translucentGradient","partialSolid","cheapOpaque"];
  function make(module,mode){
    const s=module.createNativeRasterSurface({width:w,height:h});
    for(let j=0;j<6;j++){
      const opacity=mode==="cheapOpaque"?255:150+j*12,
        solid=mode==="partialSolid"||mode==="cheapOpaque";
      s.set("layer"+j,solid?rect([0,0,w,h],"#3e77a8",{opacity}):{
        kind:"rect",coords:[0,0,w,h],visible:true,opacity,
        gradient:{coords:j%3===0?[0,0,w,h]:j%3===1?[w,0,0,h]:[0,0,w,0],
          from:"#165899",to:"#f1a04b"}});
    }
    for(let y=0;y<h;y+=32)for(let x=0;x<w;x+=32)
      s.set("cover"+x+":"+y,rect([x+2,y+2,x+30,y+30],"#396a86",{
        opacity:mode==="translucentGradient"?254:255}));
    return s;
  }
  function measure(module,mode,expected){
    let flushMs=0,sampleWrites=0,pixels=0,partialRanges=0;
    for(let i=0;i<count;i++){
      const s=make(module,mode),start=performance.now(),r=s.flush();
      flushMs+=performance.now()-start;
      sampleWrites+=r.sampleWrites??0;pixels+=r.pixels;partialRanges+=r.partialRanges??0;
      assert.deepEqual(s.pixels(),expected);
    }
    return {flushMs,sampleWrites:module===baseline?null:sampleWrites,pixels,partialRanges};
  }
  function paired(before,after){
    const a=[],b=[];
    for(let i=0;i<trials;i++){
      if(!baseline)b.push(after());
      else if(i%2){b.push(after());a.push(before());}
      else{a.push(before());b.push(after());}
    }
    const report=rows=>rows.length?{...rows[0],flushMs:median(rows.map(r=>r.flushMs))}:null;
    return {before:report(a),after:report(b)};
  }
  const results=[];
  for(const mode of modes){
    const seed=make(baseline??current,mode);seed.flush();const expected=seed.pixels();
    const {before,after}=paired(()=>measure(baseline,mode,expected),()=>measure(current,mode,expected));
    const nominalSamples=count*(w*h*4*(mode==="cheapOpaque"?1:6)+(w/32)*(h/32)*28*28*4);
    results.push({mode,before,after,nominalSamples,ratio:before?before.flushMs/after.flushMs:null});
  }
  function edits(module,expected){
    const s=module.createNativeRasterSurface({width:w,height:h});
    for(let y=0;y<h;y+=32)for(let x=0;x<w;x+=32)
      s.set("hidden"+x+":"+y,rect([x+5,y+5,x+20,y+20],"#c83e14"));
    for(let y=0;y<h;y+=32)for(let x=0;x<w;x+=32)
      s.set("cover"+x+":"+y,rect([x+2,y+2,x+30,y+30],"#396a86"));
    s.flush();
    const initial=s.pixels();if(expected)assert.deepEqual(initial,expected);
    let flushMs=0,pixels=0,sampleWrites=0;
    for(let i=0;i<count*5;i++){
      const x=(i%6)*32,y=(Math.floor(i/6)%4)*32,
        start=performance.now();
      s.set("hidden"+x+":"+y,rect([x+5,y+5,x+20,y+20],"#"+(0x102030+i*13).toString(16).padStart(6,"0")));
      const r=s.flush();flushMs+=performance.now()-start;
      pixels+=r.pixels;sampleWrites+=r.sampleWrites??0;
      assert.deepEqual(s.pixels(),initial);
    }
    return {flushMs,pixels,sampleWrites:module===baseline?null:sampleWrites,partialCoveredUpdates:s.stats().partialCoveredUpdates??0};
  }
  const {before,after}=paired(()=>edits(baseline),()=>edits(current));
  results.push({mode:"hiddenPartialEdits",edits:count*5,before,after,ratio:before?before.flushMs/after.flushMs:null});
  console.log(JSON.stringify({width:w,height:h,independentScenes:count,pairedTrials:trials,
    baseline:baselinePath??null,results,parity:"byte-identical RGBA",
    scope:"Cold independent surfaces without shared facts; scene setup, readback and comparisons excluded. Hidden edits include set and flush. Nominal samples count the visible primitive coverage before partial liveness, after any complete overwrite. Constant tile shortcuts do not write scratch samples."},null,2));
}
async function visibleEffects(){
  const count=Number(process.argv[3]??20),trials=Number(process.argv[4]??7),baselinePath=process.argv[5];
  if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(trials)||trials<1)
    throw new Error("Expected positive scene and paired trial counts");
  const baseline=baselinePath?await import(pathToFileURL(resolve(baselinePath)).href):current;
  const w=192,h=128,rect=(coords,color,extra={})=>({kind:"rect",coords,color,visible:true,...extra});
  const rgb=n=>"#"+(n%0x1000000).toString(16).padStart(6,"0");
  function make(module,pool,mode,index){
    const i=mode==="identical"?0:index,
      s=module.createNativeRasterSurface({width:w,height:h,sharedFacts:pool});
    for(let j=0;j<6;j++)s.set("layer"+j,{kind:"rect",coords:[0,0,w,h],visible:true,opacity:135+j*16,
      gradient:{coords:j%2?[w,0,0,h]:[0,0,w,h],from:"#165899",
        to:mode==="changed"&&j===5?rgb(0x813700+i*619):"#f1a04b"}});
    for(let y=0;y<h;y+=32)for(let x=0;x<w;x+=32){
      const id=x+":"+y;
      s.set("hidden"+id,rect([x+5+i%3,y+5,x+23,y+25],rgb(0x13579b+i*1231+x*7+y),{opacity:130+i%100}));
      if(i%2){
        s.set("left"+id,rect([x+2,y+2,x+16,y+30],"#396a86"));
        s.set("right"+id,rect([x+16,y+2,x+30,y+30],"#396a86"));
      }else s.set("cover"+id,rect([x+2,y+2,x+30,y+30],"#396a86"));
    }
    return s;
  }
  function measure(module,mode,expected){
    const pool=module.createNativeRasterFactPool({resources:false});
    let setupMs=0,flushMs=0,pixels=0,samples=0,visits=0,hits=0,visibleHits=0,visibleRows=0;
    try{
      const seed=make(module,pool,mode,0);seed.flush();assert.deepEqual(seed.pixels(),expected[0]);
      for(let i=1;i<=count;i++){
        const start=performance.now(),s=make(module,pool,mode,i),ready=performance.now(),r=s.flush();
        setupMs+=ready-start;flushMs+=performance.now()-ready;
        pixels+=r.pixels;samples+=r.sampleWrites??0;visits+=r.shapeVisits;hits+=r.sharedFrameHits;
        visibleHits+=r.sharedVisibleFrameHits??0;visibleRows+=r.visibleRowsAnalysed??0;
        assert.deepEqual(s.pixels(),expected[i]);
      }
      return {setupMs,flushMs,totalMs:setupMs+flushMs,pixels,samples,visits,hits,visibleHits,visibleRows,
        sharedEstimatedBytes:pool.stats().estimatedBytes};
    }finally{pool.close();}
  }
  const results=[];
  for(const mode of ["equivalent","identical","changed"]){
    const expected=Array.from({length:count+1},(_,i)=>{
      const s=make(baseline,false,mode,mode==="changed"?i:0);s.flush();return s.pixels();
    }),a=[],b=[];
    for(let i=0;i<trials;i++){
      if(!baselinePath)b.push(measure(current,mode,expected));
      else if(i%2){b.push(measure(current,mode,expected));a.push(measure(baseline,mode,expected));}
      else{a.push(measure(baseline,mode,expected));b.push(measure(current,mode,expected));}
    }
    const report=rows=>rows.length?{...rows[0],setupMs:median(rows.map(r=>r.setupMs)),flushMs:median(rows.map(r=>r.flushMs)),
      totalMs:median(rows.map(r=>r.totalMs))}:null;
    const before=report(a),after=report(b);
    results.push({mode,before,after,flushRatio:before?before.flushMs/after.flushMs:null,totalRatio:before?before.totalMs/after.totalMs:null});
  }
  console.log(JSON.stringify({width:w,height:h,independentScenes:count,pairedTrials:trials,baseline:baselinePath??null,results,
    parity:"byte-identical RGBA against independently rendered reference scenes",
    scope:"Shared fact pool seeded once; separately timed surface setup and flush. Reference generation, readback, comparisons, display and encoding excluded."},null,2));
}
async function transferEffects(){
  const count=Number(process.argv[3]??20),trials=Number(process.argv[4]??7),baselinePath=process.argv[5];
  if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(trials)||trials<1)
    throw new Error("Expected positive scene and paired trial counts");
  const baseline=baselinePath?await import(pathToFileURL(resolve(baselinePath)).href):current;
  const w=192,h=128,rect=(coords,color,extra={})=>({kind:"rect",coords,color,visible:true,...extra}),
    rgb=n=>"#"+(n%0x1000000).toString(16).padStart(6,"0");
  function make(module,pool,mode,i){
    const s=module.createNativeRasterSurface({width:w,height:h,sharedFacts:pool});
    if(mode==="constant")s.set("base",rect([0,0,w,h],rgb(0x145821+i*173)));
    else s.set("base",{kind:"rect",coords:[0,0,w,h],visible:true,opacity:197,
      gradient:{coords:[0,0,w,h],from:rgb(0x145821+i*173),to:"#e8a332"}});
    for(let j=0;j<10;j++){
      const opacity=41+j*13,color=rgb(0x2368a1+j*123019+(mode==="unique"?i*731:0));
      if(mode==="control")
        s.set("paint"+j,rect([j*3,j,w-j*2,h-j],color,{opacity}));
      else if(mode==="moving")
        s.set("paint"+j,{kind:"ellipse",coords:[i%8+1,3,w-i%8-2,h-3],color,opacity,visible:true});
      else s.set("paint"+j,rect([0,0,w,h],color,{opacity}));
    }
    s.set("top",rect([0,0,w,h],"#4275aa",{opacity:70}));
    return s;
  }
  function measure(module,mode,expected){
    const pool=module.createNativeRasterFactPool({resources:false});
    let setupMs=0,flushMs=0,pixels=0,sampleWrites=0,frameHits=0,transferHits=0,transferBuilds=0,constantBuilds=0,tableEvaluations=0,elided=0;
    try{
      const seed=make(module,pool,mode,0);seed.flush();assert.deepEqual(seed.pixels(),expected[0]);
      for(let i=1;i<=count;i++){
        const t=performance.now(),s=make(module,pool,mode,i),ready=performance.now(),r=s.flush();
        setupMs+=ready-t;flushMs+=performance.now()-ready;
        pixels+=r.pixels;sampleWrites+=r.sampleWrites??0;frameHits+=r.sharedFrameHits;
        transferHits+=r.sharedTransferHits??0;transferBuilds+=r.transferBuilds??0;
        constantBuilds+=r.constantTransferBuilds??0;tableEvaluations+=r.transferTableEvaluations??0;
        elided+=r.composedSampleElisions??0;
        assert.deepEqual(s.pixels(),expected[i]);
      }
      const memory=pool.stats();
      return {setupMs,flushMs,totalMs:setupMs+flushMs,pixels,sampleWrites,frameHits,transferHits,transferBuilds,
        constantBuilds,tableEvaluations,elided,sharedEstimatedBytes:memory.estimatedBytes,
        transferEstimatedBytes:memory.kinds.transfer?.estimatedBytes??0};
    }finally{pool.close();}
  }
  const results=[];
  for(const mode of ["shared","moving","constant","unique","control"]){
    const expected=Array.from({length:count+1},(_,i)=>{
      const s=make(baseline,false,mode,i);s.flush();return s.pixels();
    }),a=[],b=[];
    for(let i=0;i<trials;i++){
      if(!baselinePath)b.push(measure(current,mode,expected));
      else if(i%2){b.push(measure(current,mode,expected));a.push(measure(baseline,mode,expected));}
      else{a.push(measure(baseline,mode,expected));b.push(measure(current,mode,expected));}
    }
    const report=rows=>rows.length?{...rows[0],setupMs:median(rows.map(r=>r.setupMs)),flushMs:median(rows.map(r=>r.flushMs)),
      totalMs:median(rows.map(r=>r.totalMs))}:null;
    const before=report(a),after=report(b);
    results.push({mode,before,after,flushRatio:before?before.flushMs/after.flushMs:null,totalRatio:before?before.totalMs/after.totalMs:null});
  }
  console.log(JSON.stringify({width:w,height:h,independentScenes:count,pairedTrials:trials,baseline:baselinePath??null,results,
    parity:"byte-identical RGBA against independently rendered reference scenes",
    scope:"Changing visible scenes; shared pool seeded once. Setup and flush timed separately; reference generation, readback and display excluded. Sample writes count applied source-over contributions, table evaluations count byte-level transfer construction."},null,2));
}
async function gradientEffects(){
  const count=Number(process.argv[3]??12),trials=Number(process.argv[4]??7),baselinePath=process.argv[5];
  if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(trials)||trials<1)
    throw new Error("Expected positive frame and paired trial counts");
  const baseline=baselinePath?await import(pathToFileURL(resolve(baselinePath)).href):current;
  const w=192,h=128,rgb=n=>"#"+(n%0x1000000).toString(16).padStart(6,"0"),
    incremental=process.argv[2]==="--incremental-effects";
  function update(s,mode,i){
    if(incremental){
      const suffix=mode==="suffix"||mode==="segmented"||mode==="wideSuffix",
        wide=mode==="wideSuffix",moving=mode==="movingAxes";
      if(suffix){
        s.set("base",{kind:"rect",coords:[0,0,w,h],visible:true,opacity:175,
          gradient:{coords:[w,1+i*.5,0,h-i*.25],from:rgb(0x255682+i*761),to:"#b1c324"}});
        const n=mode==="segmented"?12:wide?4:6;
        for(let j=0;j<n;j++){
          const phase=j>=6?[0,h-i*.5,w,1+i*.25]:[i*.5,1,w-i*.75,h-1];
          s.set("g"+j,{kind:"rect",coords:[0,0,w,h],visible:true,opacity:wide?45+j*7:187+(j%6)*4,
            gradient:{coords:phase,from:rgb(0x195b79+j*94157),to:rgb(0xd8a12c-j*7109)}});
        }
      }else{
        for(let j=0;j<6;j++){
          const shift=moving?i*.5:0;
          s.set("g"+j,{kind:"rect",coords:[0,0,w,h],visible:true,
            opacity:mode==="opacityMotion"?40+(j*23+i*11)%190:103+j*23,
            gradient:{coords:[shift+j*4,1+j*7,w-shift-j*3,h-1-j*2],
              from:rgb(0x195b79+j*94157+(j===0&&mode!=="opacityMotion"?i*673:0)),to:rgb(0xd8a12c-j*7109)}});
        }
      }
      s.set("top",{kind:"rect",coords:[0,0,w,h],visible:true,color:"#213b6d",opacity:57});
      return;
    }
    const moving=mode==="motion",single=mode==="single",different=mode==="different",unique=mode==="unique";
    const coords=moving?[1+i*.25,2,w-1-i*.25,h-2]:[0,0,w,h];
    const axis=[i*.5,1,w-i*.75,h-1];
    for(let j=0;j<(single?1:6);j++){
      s.set("g"+j,{kind:moving?"ellipse":"rect",coords,visible:true,opacity:mode==="opaque"&&j===0?255:103+j*23,
        gradient:{coords:different?[i*.5+j*4,1+j*7,w-i*.75-j*3,h-1-j*2]:axis,
          from:rgb(0x195b79+j*94157+(unique?i*673:0)),to:rgb(0xd8a12c-j*7109)}});
    }
    if(!single)s.set("solid",{kind:moving?"ellipse":"rect",coords,visible:true,color:"#4071c0",opacity:111});
    s.set("top",{kind:"rect",coords:[0,0,w,h],visible:true,color:"#213b6d",opacity:57});
  }
  function measure(module,mode,expected){
    const pool=module.createNativeRasterFactPool({resources:false}),
      s=module.createNativeRasterSurface({width:w,height:h,sharedFacts:pool});
    let setupMs=0,flushMs=0,pixels=0,sampleWrites=0,frameHits=0,rampHits=0,rampBuilds=0,rampEvaluations=0,elided=0,
      phaseHits=0,phaseBuilds=0,phaseEntries=0,fieldHits=0,fieldBuilds=0,fieldReads=0,
      operatorBuilds=0,operatorHits=0,operatorPeakBytes=0,packedSamples=0,
      nativePixelSamples=0,nativePixelSpans=0,nativePixelBatches=0,nativePhaseSamples=0,widePhaseSamples=0,nativeResolvedPixels=0;
    try{
      update(s,mode,0);s.flush();assert.deepEqual(s.pixels(),expected[0]);
      for(let i=1;i<=count;i++){
        const t=performance.now();update(s,mode,i);const ready=performance.now(),r=s.flush();
        setupMs+=ready-t;flushMs+=performance.now()-ready;
        pixels+=r.pixels;sampleWrites+=r.sampleWrites??0;frameHits+=r.sharedFrameHits;
        rampHits+=r.sharedRampTransferHits??0;rampBuilds+=r.rampTransferBuilds??0;
        rampEvaluations+=r.rampTransferEvaluations??0;elided+=r.composedSampleElisions??0;
        phaseHits+=r.sharedPhaseTransferHits??0;phaseBuilds+=r.phaseTransferBuilds??0;phaseEntries+=r.phaseTransferEntries??0;
        fieldHits+=r.sharedPhaseFieldHits??0;fieldBuilds+=r.phaseFieldBuilds??0;fieldReads+=r.phaseFieldReads??0;
        operatorBuilds+=r.gradientOperatorBuilds??0;
        operatorHits+=r.gradientOperatorReuses??r.sharedGradientOperatorHits??0;
        operatorPeakBytes=Math.max(operatorPeakBytes,r.gradientOperatorPeakBytes??0);
        packedSamples+=r.packedGradientSamples??0;
        nativePixelSamples+=r.nativePixelSamples??0;nativePixelSpans+=r.nativePixelSpans??0;
        nativePixelBatches+=r.nativePixelBatches??0;nativePhaseSamples+=r.nativePhaseSamples??0;
        widePhaseSamples+=r.widePhaseSamples??0;nativeResolvedPixels+=r.nativeResolvedPixels??0;
        assert.deepEqual(s.pixels(),expected[i],mode+" frame "+i);
      }
      const memory=pool.stats();
      return {setupMs,flushMs,totalMs:setupMs+flushMs,pixels,sampleWrites,frameHits,rampHits,rampBuilds,
        rampEvaluations,elided,sharedEstimatedBytes:memory.estimatedBytes,
        rampEstimatedBytes:memory.kinds["ramp-transfer"]?.estimatedBytes??0,
        phaseHits,phaseBuilds,phaseEntries,fieldHits,fieldBuilds,fieldReads,
        phaseEstimatedBytes:memory.kinds["phase-transfer"]?.estimatedBytes??0,
        fieldEstimatedBytes:memory.kinds["phase-field"]?.estimatedBytes??0,
        operatorBuilds,operatorHits,operatorPeakBytes,packedSamples,
        nativePixelSamples,nativePixelSpans,nativePixelBatches,nativePhaseSamples,widePhaseSamples,nativeResolvedPixels,
        operatorEstimatedBytes:memory.kinds["gradient-operator"]?.estimatedBytes??0};
    }finally{pool.close();}
  }
  const results=[];
  for(const mode of incremental?["suffix","segmented","stableAxes","movingAxes","wideSuffix","opacityMotion"]:["aligned","motion","opaque","unique","different","single"]){
    const expected=Array.from({length:count+1},(_,i)=>{
      const s=baseline.createNativeRasterSurface({width:w,height:h});update(s,mode,i);s.flush();return s.pixels();
    }),a=[],b=[];
    for(let i=0;i<trials;i++){
      if(!baselinePath)b.push(measure(current,mode,expected));
      else if(i%2){b.push(measure(current,mode,expected));a.push(measure(baseline,mode,expected));}
      else{a.push(measure(baseline,mode,expected));b.push(measure(current,mode,expected));}
    }
    const report=rows=>rows.length?{...rows[0],setupMs:median(rows.map(r=>r.setupMs)),flushMs:median(rows.map(r=>r.flushMs)),
      totalMs:median(rows.map(r=>r.totalMs))}:null;
    const before=report(a),after=report(b);
    results.push({mode,before,after,flushRatio:before?before.flushMs/after.flushMs:null,totalRatio:before?before.totalMs/after.totalMs:null});
  }
  console.log(JSON.stringify({width:w,height:h,animationFrames:count,pairedTrials:trials,baseline:baselinePath??null,results,
    parity:"byte-identical RGBA against independently rendered reference frames",
    scope:"Retained surface with animated axes and optionally geometry; initial seed, readback, reference rendering and display excluded. Setup and flush separately timed."},null,2));
}
if(["--gradient-effects","--incremental-effects"].includes(process.argv[2]))await gradientEffects();
else if(process.argv[2]==="--transfer-effects")await transferEffects();
else if(process.argv[2]==="--visible-effects")await visibleEffects();
else if(process.argv[2]==="--partial-effects")await partialEffects();
else if(["--shared-effects","--collective-effects"].includes(process.argv[2]))await sharedEffects();
else{
const rounds=Number(process.argv[2]??100);
if(!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive update count");
const width=512,height=512;
const make=()=>createNativeRasterSurface({width,height,background:"#f3f5f7"});
const full=make(),dirty=make();
const shape=(i,x,y)=>({kind:i%3===0?"ellipse":"rect",coords:[x,y,x+15.5,y+13.5],visible:true,color:i%2?"#176f6780":"#da823c"});
for(let i=0;i<256;i++){
  const command=shape(i,i%16*32+5,Math.floor(i/16)*32+7);
  full.set("s"+i,command);dirty.set("s"+i,command);
}
full.flush();dirty.flush();
const samples=[],timed=fn=>{const start=performance.now(),result=fn();return {result,ms:performance.now()-start};};
for(let i=0;i<rounds;i++){
  const id=i%256,offset=Math.floor(i/256)%4;
  const command=shape(id,id%16*32+7+offset,Math.floor(id/16)*32+8);
  const render=(surface,all)=>{surface.set("s"+id,command);if(all)surface.invalidateAll();return surface.flush();};
  let a,b;
  if(i%2){a=timed(()=>render(full,true));b=timed(()=>render(dirty,false));}
  else{b=timed(()=>render(dirty,false));a=timed(()=>render(full,true));}
  assert.deepEqual(full.pixels(),dirty.pixels());
  samples.push({full:a.ms,dirty:b.ms,fullPixels:a.result.pixels,dirtyPixels:b.result.pixels});
}

const f=median(samples.map(x=>x.full)),d=median(samples.map(x=>x.dirty));
console.log(JSON.stringify({width,height,shapes:256,rounds,medianMs:{full:f,dirty:d},ratio:f/d,
  pixelsProcessed:{full:samples.reduce((a,x)=>a+x.fullPixels,0),dirty:samples.reduce((a,x)=>a+x.dirtyPixels,0)},
  frameBytes:dirty.stats().frameBytes,scratchBytes:dirty.stats().scratchBytes,parity:"byte-identical full RGBA frames",
  scope:"Same software rasterizer, one local shape update per operation; excludes browser blit, state execution, frame copy for comparison and PNG encoding."},null,2));
}
