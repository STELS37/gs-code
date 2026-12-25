// Exact dyadic subdivision on a 1/256-device-pixel lattice. Cubics
// retain a common denominator; rational quadratics use positive homogeneous
// weights. Only emitted endpoints are rounded, never intermediate controls.
import {nativeFunctions as k,semanticHash} from "../scripts/legacy-archive/generated/native-curve.mjs";
import {nativeFunctions as affine} from "../scripts/legacy-archive/generated/native-affine.mjs";
import {nativePathTopology} from "./native-path.mjs";
export const curveKernelHash=semanticHash;
// Scene curves use the coordinate ordering exported by native-vector.mjs.
const abs=n=>n<0n?-n:n;
const round=(n,d)=>n<0n?-((-n+d/2n)/d):(n+d/2n)/d;
const EPS=31n; // 31 lattice units, leaving one unit for two rounding boundaries.
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
function viewportOutside(points,width,height,weighted){
  const w=p=>weighted?p[2]:1n;
  return points.every(p=>p[0]<0n)||points.every(p=>p[1]<0n)||
    points.every(p=>p[0]>width*w(p))||points.every(p=>p[1]>height*w(p));
}
function emit(out,p,den){
  const v=[round(p[0],den),round(p[1],den)];
  if(!out.length||!same(out.at(-1),v))out.push(v);
}
// If the two control defects are <=4*eps*den, the pointwise chord
// deviation is <=eps: 3t(1-t)<=3/4 and the two Bernstein weights sum
// to that value. Equivalently, the exact difference is t*u times
// a convex combination of the defects, as proved by curve_chord_difference.
function cubicFlat(p,den){
  // An exactly collinear control hull inside the endpoint segment has
  // the same geometric image as that segment, even with nonuniform speed.
  const a=p[0],d=p[3],dx=d[0]-a[0],dy=d[1]-a[1],len=dx*dx+dy*dy;
  if(p.every(q=>{
    const x=q[0]-a[0],y=q[1]-a[1],dot=x*dx+y*dy;
    return dx===0n&&dy===0n?x===0n&&y===0n:dx*y===dy*x&&dot>=0n&&dot<=len;
  }))return true;
  return [0,1].every(i=>abs(k.curve_defect(p[0][i],p[1][i],p[3][i]))<=4n*EPS*den&&
    abs(k.curve_defect(p[3][i],p[2][i],p[0][i]))<=4n*EPS*den);
}
function cubicSplit([a,b,c,d]){
  const p=(fn)=>[0,1].map(fn);
  const m=p(i=>k.curve_mid(a[i],b[i],c[i],d[i]));
  return [[p(i=>8n*a[i]),p(i=>4n*(a[i]+b[i])),p(i=>2n*k.curve_quad_mid(a[i],b[i],c[i])),m],
    [m,p(i=>2n*k.curve_quad_mid(b[i],c[i],d[i])),p(i=>4n*(c[i]+d[i])),p(i=>8n*d[i])]];
}
export function flattenNativeCubic(points,width,height){
  const stack=[{points,den:1n}],out=[],metrics={leaves:0,subdivisions:0,culled:0};
  emit(out,points[0],1n);
  while(stack.length){
    const {points:p,den}=stack.pop();
    const outside=viewportOutside(p,width*den,height*den,false);
    if(outside||cubicFlat(p,den)){
      emit(out,p[3],den);metrics.leaves++;if(outside)metrics.culled++;
    }else{
      const [left,right]=cubicSplit(p),next=den*8n;
      stack.push({points:right,den:next},{points:left,den:next});metrics.subdivisions++;
    }
  }
  return {points:out,metrics};
}
function rationalFlat([a,b,c]){
  const den=a[2]*b[2]*c[2];
  // Distance of the Cartesian middle control to the chord midpoint.
  // Positive rational Bernstein weights keep the entire curve within
  // that L-infinity bound of a continuous parametrization of the chord.
  return [0,1].every(i=>abs(2n*b[i]*a[2]*c[2]-a[i]*b[2]*c[2]-c[i]*a[2]*b[2])<=2n*EPS*den);
}
function rationalSplit([a,b,c]){
  const p=fn=>[0,1,2].map(fn);
  const m=p(i=>k.curve_quad_mid(a[i],b[i],c[i]));
  return [[p(i=>4n*a[i]),p(i=>2n*(a[i]+b[i])),m],[m,p(i=>2n*(b[i]+c[i])),p(i=>4n*c[i])]];
}
export function flattenNativeRationalQuadratic(points,width,height){
  const stack=[points],out=[],metrics={leaves:0,subdivisions:0,culled:0};
  emit(out,points[0],points[0][2]);
  while(stack.length){
    const p=stack.pop(),outside=viewportOutside(p,width,height,true);
    if(outside||rationalFlat(p)){
      emit(out,p[2],p[2][2]);metrics.leaves++;if(outside)metrics.culled++;
    }else{
      const [left,right]=rationalSplit(p);
      stack.push(right,left);metrics.subdivisions++;
    }
  }
  return {points:out,metrics};
}
const unit=2048n,affineDen=unit*1024n;
function deviceProjector(command,fit,width,height){
  const lw=BigInt(fit.logicalWidth),lh=BigInt(fit.logicalHeight),w=BigInt(width),h=BigInt(height);
  const [n,d]=w*lh<=h*lw?[w,lw]:[h,lh];
  const m=(command.transform??["1024","0","0","1024","0","0"]).map(BigInt);
  const [a,b,c,e,tx,ty]=m;
  const den=2n*d*affineDen,ox=(w*d-lw*n)*affineDen,oy=(h*d-lh*n)*affineDen;
  const map=(x,y)=>{
    const fx=affine.affine_component(a,b,x,y,tx*2n),fy=affine.affine_component(c,e,x,y,ty*2n);
    return [round((fx*2n*n+ox)*256n,den),round((fy*2n*n+oy)*256n,den)];
  };
  const clip=[round(ox*256n,den),round(oy*256n,den),round((2n*lw*n*affineDen+ox)*256n,den),round((2n*lh*n*affineDen+oy)*256n,den)];
  return {map,clip,singular:affine.affine_det(a,b,c,e)===0n};
}
export function projectNativeCurve(command,fit,width,height){
  const p=command.coords.map(v=>BigInt(v*Number(unit))),{map,clip,singular}=deviceProjector(command,fit,width,height);
  const w=BigInt(width)*256n,h=BigInt(height)*256n;
  if(singular||command.kind==="ellipse"&&(p[0]>=p[2]||p[1]>=p[3]))return {points:[],clip,metrics:{leaves:0,subdivisions:0,culled:0}};
  if(command.kind==="bezier")return {...flattenNativeCubic([0,2,4,6].map(i=>map(p[i],p[i+1])),w,h),clip};
  // Exact rational quarter ellipse: weights 1,1,2. The homogeneous
  // parameterization is ((1-t^2),2t,1+t^2) before axis scaling.
  const [a,b,c,d]=p,x=(a+c)/2n,y=(b+d)/2n;
  const arcs=[[[c,y],[c,d],[x,d]],[[x,d],[a,d],[a,y]],[[a,y],[a,b],[x,b]],[[x,b],[c,b],[c,y]]];
  const points=[],metrics={leaves:0,subdivisions:0,culled:0};
  for(const arc of arcs){
    const result=flattenNativeRationalQuadratic(arc.map(([u,v],i)=>{
      const q=map(u,v),weight=i===2?2n:1n;return [q[0]*weight,q[1]*weight,weight];
    }),w,h);
    for(const point of result.points)if(!points.length||!same(points.at(-1),point))points.push(point);
    for(const key of Object.keys(metrics))metrics[key]+=result.metrics[key];
  }
  if(points.length>1&&same(points[0],points.at(-1)))points.pop();
  return {points,metrics,clip};
}

export function projectNativePath(command,fit,width,height,previous){
  const topology=nativePathTopology(command.segments),p=command.coords.map(v=>BigInt(v*Number(unit)));
  const {map,clip,singular}=deviceProjector(command,fit,width,height);
  const w=BigInt(width)*256n,h=BigInt(height)*256n;
  const parts=[],contours=[],metrics={leaves:0,subdivisions:0,culled:0,builtSegments:0,reusedSegments:0};
  if(singular)return {contours,parts,metrics,clip};
  let end,vertices=[],dependencies=[];
  function part(index,kind,controls){
    const old=previous?.parts[index];
    let next;
    if(old?.kind===kind&&old.controls.length===controls.length&&old.controls.every((v,i)=>same(v,controls[i]))){
      next=old;metrics.reusedSegments++;
    }else{
      const result=kind==="cubic"?flattenNativeCubic(controls,w,h):{points:controls,metrics:{leaves:0,subdivisions:0,culled:0}};
      next={kind,controls,...result};metrics.builtSegments++;
    }
    parts[index]=next;
    for(const key of ["leaves","subdivisions","culled"])metrics[key]+=next.metrics[key];
    dependencies.push(next);
    for(const point of next.points)if(!vertices.length||!same(vertices.at(-1),point))vertices.push(point);
  }
  for(let i=0;i<topology.steps.length;i++){
    const {kind,offset,count}=topology.steps[i];
    const controls=[];
    for(let j=0;j<count;j+=2)controls.push(map(p[offset+j],p[offset+j+1]));
    if(kind==="move"){
      end=controls[0];part(i,kind,controls);
    }else if(kind==="close"){
      if(vertices.length>1&&same(vertices[0],vertices.at(-1)))vertices.pop();
      const old=previous?.contours[contours.length];
      const unchanged=old&&old.dependencies.length===dependencies.length&&old.dependencies.every((v,j)=>v===dependencies[j]);
      contours.push(unchanged?old:{points:vertices.flat(),dependencies});
      vertices=[];dependencies=[];end=undefined;
    }else{
      part(i,kind,[end,...controls]);end=controls.at(-1);
    }
  }
  return {contours,parts,metrics,clip};
}
