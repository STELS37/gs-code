// Retained affine path projection. Arithmetic stays exact until the clipped
// command enters a toolkit. Matrix coefficients are in 1/1024 units; tx/ty
// are logical pixels. Coordinates use a 1/1048576 grid after mapping.
import {nativeFunctions as k,semanticHash} from "../scripts/legacy-archive/generated/native-affine.mjs";
export const affineKernelHash=semanticHash;
export const affineSlots=Object.freeze(["m11","m12","m21","m22","tx","ty"]);
const U=1024n,D=U*U;
const valid=x=>typeof x==="string"&&/^(0|-?[1-9][0-9]*)$/.test(x);
const parse=x=>{if(!valid(x))throw new Error("Invalid exact affine component");return BigInt(x);};
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const round=(n,d)=>{
  if(d===0n)throw new Error("Zero geometry denominator");
  if(d<0n){n=-n;d=-d;}
  return n<0n?-((-n+d/2n)/d):(n+d/2n)/d;
};
const circle=[];
for(let q=0;q<4;q++)for(let i=0n;i<32n;i++){
  const x=k.circle_x(i,32n),y=k.circle_y(i,32n),d=k.circle_den(i,32n);
  circle.push(q===0?[x,y,d]:q===1?[-y,x,d]:q===2?[-x,-y,d]:[y,-x,d]);
}
function localPoints(kind,coords){
  // Motion already uses 1/1024; static geometry has integral coordinates.
  const [a,b,c,d]=coords.map(x=>BigInt(x*1024));
  if(kind==="line")return [[a,b],[c,d]];
  if(kind==="rect")return [[a,b],[c,b],[c,d],[a,d]];
  return circle.map(([x,y,den])=>[
    round((a+c)*den+(c-a)*x,2n*den),
    round((b+d)*den+(d-b)*y,2n*den)
  ]);
}
function intersection(a,b,axis,bound){
  const other=1-axis,result=[0n,0n];
  result[axis]=bound;
  // Exact line/plane intersection, rounded once on the output grid.
  result[other]=round(a[other]*(b[axis]-a[axis])+(b[other]-a[other])*(bound-a[axis]),b[axis]-a[axis]);
  return result;
}
function clip(points,width,height,line){
  for(const [axis,bound,sign] of [[0,0n,1n],[0,width,-1n],[1,0n,1n],[1,height,-1n]]){
    if(!points.length)return points;
    const inside=p=>(p[axis]-bound)*sign>=0n;
    if(line){
      const [a,b]=points,ai=inside(a),bi=inside(b);
      if(!ai&&!bi)return [];
      if(!ai)points=[intersection(a,b,axis,bound),b];
      else if(!bi)points=[a,intersection(a,b,axis,bound)];
    }else{
      const out=[];let a=points.at(-1),ai=inside(a);
      for(const b of points){
        const bi=inside(b);
        if(ai!==bi)out.push(intersection(a,b,axis,bound));
        if(bi)out.push(b);
        a=b;ai=bi;
      }
      points=out;
    }
  }
  return points;
}
function unique(points){
  const out=[];
  for(const p of points)if(!out.length||!equal(out.at(-1),p))out.push(p);
  if(out.length>1&&equal(out[0],out.at(-1)))out.pop();
  return out;
}
function area(points){
  let sum=0n;
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    sum+=k.affine_det(a[0],a[1],b[0],b[1]);
  }
  return sum;
}
export function createNativeAffineMatrix(spec,read){
  let values=Object.freeze(affineSlots.map(key=>{
    const p=spec.transform[key];return parse(p.binding===undefined?p.literal:read(p.binding));
  }));
  let serialized;
  return Object.freeze({
    values:()=>values,
    current:()=>serialized??=Object.freeze(values.map(String)),
    set(slot,value){
      const i=affineSlots.indexOf(slot);
      if(i<0)throw new Error("Invalid affine slot");
      const next=parse(value);
      if(next===values[i])return false;
      const copy=[...values];copy[i]=next;values=Object.freeze(copy);serialized=undefined;return true;
    }
  });
}
export function createNativeAffineShape(scene,spec,read){
  const matrix=createNativeAffineMatrix(spec,read);
  const width=BigInt(scene.width)*D,height=BigInt(scene.height)*D,line=spec.kind==="line";
  let dirty=true,local,previous,vertices,localBounds;
  return Object.freeze({
    set(slot,value){
      if(!matrix.set(slot,value))return false;
      dirty=true;return true;
    },
    current:()=>previous,
    resolve(command){
      if(!command)command=local;
      if(!command)throw new Error("Missing local geometry");
      if(!dirty&&local&&local.visible===command.visible&&equal(local.coords,command.coords))return null;
      if(!local||!equal(local.coords,command.coords)){vertices=undefined;localBounds=undefined;}
      local=command;dirty=false;
      const [a,b,c,d,tx,ty]=matrix.values();
      let points=[];
      if(command.visible&&(line||k.affine_det(a,b,c,d)!==0n)){
        const map=([x,y])=>[k.affine_component(a,b,x,y,tx),k.affine_component(c,d,x,y,ty)];
        // A transformed enclosing rectangle is a conservative broad phase.
        // Completely offscreen ellipses never generate their 128 vertices.
        const bounds=(localBounds??=localPoints(line?"line":"rect",command.coords)).map(map);
        const outside=bounds.every(p=>p[0]<0n)||bounds.every(p=>p[0]>width)||
          bounds.every(p=>p[1]<0n)||bounds.every(p=>p[1]>height);
        if(!outside){
          const mapped=spec.kind==="ellipse"?(vertices??=localPoints("ellipse",command.coords)).map(map):bounds;
          points=unique(clip(mapped,width,height,line));
          if(line?points.length!==2:points.length<3||area(points)===0n)points=[];
        }
      }
      const coords=points.flat().map(v=>Number(v)/Number(D));
      const visible=coords.length>0;
      if(previous&&previous.visible===visible&&equal(previous.coords,coords))return null;
      return previous=Object.freeze({coords:Object.freeze(coords),visible});
    }
  });
}
