// Transitional host binding. Sample operations and ordered span
// execution run in the same GS program on WebAssembly and Linux.
// The host transports material and geometry facts; it does not blend.
import {kernelHex,semanticHash} from "../scripts/legacy-archive/generated/native-raster-pixels.mjs";
export const rasterPixelKernelHash=semanticHash;
export const rasterPixelWorkspaceBytes=65536;
const sampleCount=4096,programBase=16384,commandCapacity=256,commandWords=7,
  tableStart=commandCapacity*commandWords,phaseStart=tableStart+5120,
  tempStart=12288-64;
let module,idle;
function createWorkspace(){
  module??=new WebAssembly.Module(Uint8Array.from(kernelHex.match(/../g),s=>parseInt(s,16)));
  const memory=new WebAssembly.Memory({initial:1,maximum:1}),
    run=new WebAssembly.Instance(module,{env:{memory}}).exports,
    samples=new Uint32Array(memory.buffer,0,sampleCount),
    program=new Uint32Array(memory.buffer,programBase),
    table=program.subarray(tableStart,phaseStart),
    paletteBytes=new Uint8Array(memory.buffer,programBase+tableStart*4,1024),
    temporary=program.subarray(tempStart);
  let current,mode,source,opacity,stride,n=0,phaseEnd=phaseStart,batches=0;
  function checked(value){if(!value)throw new Error("GS raster pixel kernel rejected its region");}
  function flush(){
    if(!n)return;
    checked(run["rp_program$word"](sampleCount,0,phaseEnd,programBase,n));
    n=0;phaseEnd=phaseStart;batches++;
  }
  function prepare(p){
    if(current===p)return;
    flush();
    source=tableStart;opacity=0;stride=0;
    if(p.phaseTransfer){
      mode=3;stride=p.phaseTransfer.stride;table.set(p.phaseTransfer.table);
    }else if(p.wordRamp){
      mode=2;opacity=255;table.set(p.wordRamp);
    }else if(p.axis){
      mode=2;opacity=p.a;
      for(let t=0;t<256;t++){
        paletteBytes.set(p.ramp.subarray(t*3,t*3+3),t*4);
        paletteBytes[t*4+3]=255;
      }
    }else if(p.a===255){mode=0;source=p.word;}
    else{
      mode=1;for(let c=0;c<4;c++)table.set(p.tables[c],c*256);
    }
    current=p;
  }
  function project(axis,sx,sy,count,at){
    const row=axis.rowProjection(sx,sy);
    if(row){
      checked(run.rp_phase_row(program.length,programBase,BigInt(at),BigInt(count),row.projection,row.delta,row.d));
      return true;
    }
    // Preserve arbitrary-precision coordinates until the physical
    // GS compiler has an equally exact wide-integer region target.
    const phase=axis.row(sx,sy);
    for(let i=0;i<count;i++)program[at+i]=phase();
    return false;
  }
  function queue(p,start,count,data,offset,sx,sy){
    prepare(p);
    const varying=mode>=2;
    if(n===commandCapacity||varying&&phaseEnd+count>tempStart)flush();
    const phase=phaseEnd;
    let native=false;
    if(varying){
      if(data)program.set(data.subarray(offset,offset+count),phase);
      else native=project(p.axis,sx,sy,count,phase);
      phaseEnd+=count;
    }
    const at=n++*commandWords;
    program[at]=mode;program[at+1]=start;program[at+2]=count;
    program[at+3]=source;program[at+4]=varying?phase:0;
    program[at+5]=opacity;program[at+6]=stride;
    return native;
  }
  return {
    samples,
    reset(){current=undefined;n=0;phaseEnd=phaseStart;batches=0;},
    flush,
    get batches(){return batches;},
    solid(p,start,count){queue(p,start,count);},
    gradient(p,start,count,data,offset,sx,sy){return queue(p,start,count,data,offset,sx,sy);},
    projectRow(axis,sx,sy,count,data,offset){
      const native=project(axis,sx,sy,count,tempStart);
      data.set(temporary.subarray(0,count),offset);
      return native;
    },
    ramp(from,to){
      checked(run["rp_ramp$word"](sampleCount,0,from,to));
      const bytes=new Uint8Array(memory.buffer,0,1024),ramp=new Uint8Array(768);
      for(let t=0;t<256;t++)ramp.set(bytes.subarray(t*4,t*4+3),t*3);
      return ramp;
    },
    resolve(w,h){flush();checked(run["rp_resolve$word"](sampleCount,0,w,h));}
  };
}
// One shared page for sequential surfaces. Nested borrows use another
// page, released afterwards; no persistent per-surface sample arena.
export function withRasterPixelWorkspace(fn){
  const workspace=idle??createWorkspace();
  idle=undefined;
  workspace.reset();
  try{return fn(workspace);}
  finally{workspace.reset();idle??=workspace;}
}
export function buildRasterGradientRamp(from,to){
  return withRasterPixelWorkspace(workspace=>workspace.ramp(from,to));
}
