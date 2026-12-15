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
