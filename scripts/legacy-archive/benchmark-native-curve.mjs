// Compare the old fixed rational contour to adaptive rational tessellation
// at several physical resolutions. The oracle samples the analytic ellipse,
// not either approximation. No raster framebuffer is allocated.
import assert from "node:assert/strict";
import {createNativeAffineShape,affineSlots} from "../src/native-affine.mjs";
import {projectNativeCurve} from "../src/native-curve.mjs";
const scene={width:240,height:160},coords=[30,25,130,105],matrix=["1024","256","-128","1024","0","20"];
const spec={id:"ellipse",kind:"ellipse",transform:Object.fromEntries(affineSlots.map((k,i)=>[k,{literal:matrix[i]}]))};
const legacy=createNativeAffineShape(scene,spec,()=>{}).resolve({coords,visible:true});
const command={kind:"ellipse",coords,transform:matrix};
function distance(point,poly){
  let best=Infinity;
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dy=b[1]-a[1],d=dx*dx+dy*dy;
    const t=d?Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dy)/d)):0;
    best=Math.min(best,Math.hypot(point[0]-a[0]-t*dx,point[1]-a[1]-t*dy));
  }
  return best;
}
const rows=[];
for(const scale of [.125,.25,1,4,16,32]){
  const width=scene.width*scale,height=scene.height*scale;
  const result=projectNativeCurve(command,{logicalWidth:scene.width,logicalHeight:scene.height},width,height);
  const adaptive=result.points.map(p=>p.map(x=>Number(x)/256));
  const fixed=[];
  for(let i=0;i<legacy.coords.length;i+=2)fixed.push([legacy.coords[i]*scale,legacy.coords[i+1]*scale]);
  let fixedError=0,adaptiveError=0;
  for(let i=0;i<4096;i++){
    const t=2*Math.PI*i/4096,x=80+50*Math.cos(t),y=65+40*Math.sin(t),p=[(x+y/4)*scale,(-x/8+y+20)*scale];
    fixedError=Math.max(fixedError,distance(p,fixed));adaptiveError=Math.max(adaptiveError,distance(p,adaptive));
  }
  assert.ok(adaptiveError<=Math.SQRT2/8);
  rows.push({width,height,scale,fixedVertices:fixed.length,adaptiveVertices:adaptive.length,maxSampledEuclideanErrorPx:{fixed:fixedError,adaptive:adaptiveError}});
}
assert.ok(rows[0].adaptiveVertices<rows[0].fixedVertices);
assert.ok(rows.at(-1).adaptiveVertices>rows.at(-1).fixedVertices);
assert.ok(rows.at(-1).maxSampledEuclideanErrorPx.adaptive<rows.at(-1).maxSampledEuclideanErrorPx.fixed);
console.log(JSON.stringify({samplesPerResolution:4096,rows,scope:"Geometry only; sampled analytic-ellipse-to-polyline Euclidean distances, not raster image error or timing. Adaptive construction targets a 1/8 pixel L-infinity geometric bound including quantization."},null,2));
