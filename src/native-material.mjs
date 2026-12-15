// Canonical scene-space material semantics, shared by all framebuffer targets.
import {nativeFunctions as k,semanticHash} from "./generated/native-material.mjs";
import {nativeFunctions as blend} from "./generated/native-raster.mjs";
import {boundedVectorCoordinate} from "./native-vector.mjs";
export const materialKernelHash=semanticHash;
export const gradientSlots=Object.freeze(["gx1","gy1","gx2","gy2"]);
export const materialSlots=Object.freeze([...gradientSlots,"opacity"]);
export const hasNativeMaterial=spec=>spec.gradient!==undefined||spec.opacity!==undefined;
export const hasNativeMaterialScene=scene=>scene.children.some(hasNativeMaterial);
export const rgbColor=value=>typeof value==="string"&&/^#[0-9a-fA-F]{6}$/.test(value);
const readComponent=(v,read)=>v.binding===undefined?v.literal:read(v.binding);
export function createNativeMaterial(scene,spec,read){
  let opacity=spec.opacity===undefined?255:Number(boundedVectorCoordinate(readComponent(spec.opacity,read),255n));
  const coords=spec.gradient?gradientSlots.map((key,i)=>Number(boundedVectorCoordinate(readComponent(spec.gradient[key],read),BigInt(i%2?scene.height:scene.width)))):null;
  let current;
  return Object.freeze({
    set(slot,value){
      if(slot==="opacity"){
        const next=Number(boundedVectorCoordinate(value,255n));
        if(next===opacity)return false;
        opacity=next;current=undefined;return true;
      }
      const i=gradientSlots.indexOf(slot);
      if(i<0||!coords)throw new Error("Unknown material slot "+slot);
      const next=Number(boundedVectorCoordinate(value,BigInt(i%2?scene.height:scene.width)));
      if(next===coords[i])return false;
      coords[i]=next;current=undefined;return true;
    },
    current(){
      return current??=Object.freeze({opacity,...(coords?{gradient:Object.freeze({coords:Object.freeze([...coords]),from:spec.gradient.from,to:spec.gradient.to})}:{color:spec.color})});
    }
  });
}
// A palette is independent of the axis, visibility, geometry and opacity.
export function createNativeGradientRamp(from,to){
  if(!rgbColor(from)||!rgbColor(to))throw new Error("Invalid gradient color");
  const a=[1,3,5].map(i=>BigInt(parseInt(from.slice(i,i+2),16))),b=[1,3,5].map(i=>BigInt(parseInt(to.slice(i,i+2),16)));
  const ramp=new Uint8Array(256*3);
  for(let t=0;t<256;t++)for(let c=0;c<3;c++)ramp[t*3+c]=Number((blend.raster_over(b[c],a[c],BigInt(t))+127n)/255n);
  return ramp;
}
// Packed exact source-over. Two byte channels are widened into
// separate 16-bit lanes. Their numerators (including rounding bias)
// never exceed 65152, so the arithmetic cannot carry across lanes.
// The biased division identity holds for every n in this domain:
// floor(n/255) = (n+1+floor(n/256))/256 rounded down.
const byteLanes=0x00ff00ff,laneOnes=0x00010001;
function divideLanes255(n){
  return ((n+laneOnes+((n>>>8)&byteLanes))>>>8)&byteLanes;
}
export function createNativePackedGradient(ramp,a){
  // Use native byte order so the result can be written directly to
  // the same Uint32 view as the RGBA scratch buffer.
  const words=new Uint32Array(256),bytes=new Uint8Array(words.buffer);
  for(let i=0;i<256;i++){
    const offset=i*4;
    bytes[offset]=ramp[i*3];bytes[offset+1]=ramp[i*3+1];
    bytes[offset+2]=ramp[i*3+2];bytes[offset+3]=255;
  }
  if(a===255)return {a,words,bytes:words.byteLength+96};
  const terms=new Uint32Array(512),bias=127*laneOnes;
  for(let i=0;i<256;i++){
    const src=words[i];
    terms[i*2]=(src&byteLanes)*a+bias;
    terms[i*2+1]=((src>>>8)&byteLanes)*a+bias;
  }
  return {a,remaining:255-a,terms,bytes:terms.byteLength+96};
}
export function applyNativePackedGradient(operator,phase,dst){
  if(operator.a===255)return operator.words[phase];
  const i=phase*2,k=operator.remaining,
    even=(dst&byteLanes)*k+operator.terms[i],
    odd=((dst>>>8)&byteLanes)*k+operator.terms[i+1];
  return (divideLanes255(even)|(divideLanes255(odd)<<8))>>>0;
}

// Every rounded source-over channel is monotone and advances by at
// most one when its input advances by one. Composition preserves both
// properties. The bound is independent of source colors and phases.
export function nativeTransferRange(opacities){
  let range=255;
  for(const a of opacities)range=Math.ceil(range*(255-a)/255);
  return range;
}

// A narrow monotone byte transfer is represented by its value at zero
// and the least inputs attaining each successive output. Threshold 256
// pads unused entries. There is no sampling approximation: each reverse
// step solves floor((s*a+d*(255-a)+127)/255) >= threshold exactly.
export function createNativePhaseTransfer(materials,range){
  const stride=range+1,table=new Uint16Array(256*4*stride);
  const sources=new Uint8Array(materials.length);
  table.fill(256);
  for(let t=0;t<256;t++)for(let c=0;c<4;c++){
    let lo=0,hi=255;
    for(let i=0;i<materials.length;i++){
      const p=materials[i],a=p.a,src=c===3?255:p.ramp?p.ramp[t*3+c]:p.rgb[c];
      sources[i]=src;
      lo=Math.floor((src*a+lo*(255-a)+127)/255);
      hi=Math.floor((src*a+hi*(255-a)+127)/255);
    }
    if(hi-lo>range)throw new Error("Invalid native transfer range");
    const offset=(t*4+c)*stride;
    table[offset]=lo;
    for(let v=lo+1;v<=hi;v++){
      let threshold=v;
      for(let i=materials.length-1;i>=0;i--){
        const a=materials[i].a;
        // A nonconstant threshold always lies between the two endpoint
        // images, so an opaque step cannot occur on this inverse path.
        threshold=Math.ceil((threshold*255-sources[i]*a-127)/(255-a));
      }
      table[offset+v-lo]=threshold;
    }
  }
  return {stride,table};
}
export function createNativeGradientAxis(coords,fit){
  const [x0,y0,x1,y1]=coords.map((v,i)=>BigInt(Math.round((v*fit.scale+(i%2?fit.y:fit.x))*256)));
  const dx=x1-x0,dy=y1-y0,den=dx*dx+dy*dy;
  // Exact phase on the same 2x2 sample lattice as the rasterizer.
  // Horizontal/vertical axes need only one phase per column/row.
  const phase=n=>den===0n?0:Number((k.gradient_phase(n,den)+den/2n)/den);
  const step=128n*dx,safe=BigInt(Number.MAX_SAFE_INTEGER),
    numeric=den>0n&&den*256n<=safe&&step>=-safe&&step<=safe;
  // This is an exact bounded projection, not floating-point gradient
  // interpolation. All integer products fit in the safe integer range.
  // Correct the candidate quotient by comparing exact integer products.
  const d=Number(den),half=Number(den/2n),delta=Number(step);
  function numericPhase(n){
    if(n<=0)return 0;
    if(n>=d)return 255;
    const numerator=n*255+half;
    let q=Math.floor(numerator/d);
    if(q*d>numerator)q--;
    else if((q+1)*d<=numerator)q++;
    return q;
  }
  return Object.freeze({
    key:[x0,y0,x1,y1].join(","),
    phaseKey:den===0n?"0":[dx,dy,den,x0*dx+y0*dy].join(","),
    localPhaseKey(sx,sy){
      return den===0n?"0":[dx,dy,den,k.gradient_project(BigInt(sx)*128n+64n,BigInt(sy)*128n+64n,x0,y0,dx,dy)].join(",");
    },
    horizontal:dy===0n,vertical:dx===0n,
    row(sx,sy){
      let n=k.gradient_project(BigInt(sx)*128n+64n,BigInt(sy)*128n+64n,x0,y0,dx,dy);
      if(dx===0n){const fixed=phase(n);return ()=>fixed;}
      if(numeric&&n>=-safe&&n<=safe){
        let projected=Number(n),wide;
        return ()=>{
          if(wide!==undefined){const value=phase(wide);wide+=step;return value;}
          const value=numericPhase(projected),next=projected+delta;
          if(Number.isSafeInteger(next))projected=next;
          else wide=BigInt(projected)+step;
          return value;
        };
      }
      return ()=>{const value=phase(n);n+=step;return value;};
    }
  });
}
