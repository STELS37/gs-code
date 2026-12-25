// Shared headless/application scene target. The same retained scene consumes
// canonical sparse renderer slots in Node or a browser; no painting toolkit.
import {createNativeRasterSurface,rasterKernelHash,nativeRasterFacts} from "./native-raster.mjs";
import {createNativeVectorShape,vectorKernelHash} from "./native-vector.mjs";
import {createNativeMotion,createNativeMotionIndex,motionKernelHash} from "./native-motion.mjs";
import {createNativeAffineShape,createNativeAffineMatrix,affineSlots,affineKernelHash} from "./native-affine.mjs";
import {curveKernelHash} from "./native-curve.mjs";
import {semanticHash as pathKernelHash} from "../scripts/legacy-archive/generated/native-path.mjs";
import {createNativeMaterial,materialSlots,materialKernelHash,hasNativeMaterialScene} from "./native-material.mjs";
export {rasterKernelHash,curveKernelHash,pathKernelHash};
export const needsNativeRasterScene=scene=>hasNativeMaterialScene(scene)||scene.children.some(shape=>shape.kind==="bezier"||shape.kind==="path");
export function createNativeRasterScene(scene,read,{width=scene.width,height=scene.height,background="#00000000",memoryBudget,reduceMotion=false,sharedFacts=nativeRasterFacts}={}){
  const makeSurface=(width,height)=>createNativeRasterSurface({width,height,logicalWidth:scene.width,logicalHeight:scene.height,background,memoryBudget,sharedFacts});
  let surface=makeSurface(width,height);
  const shapes=new Map(),active=createNativeMotionIndex();
  function rasterCommand(item,command,material){
    const spec=item.spec;
    return {...command,kind:item.matrix?spec.kind:spec.transform&&spec.kind!=="line"?"polygon":spec.kind,...material,
      ...(item.matrix?{transform:item.matrix.current()}:{}),
      ...(spec.kind==="path"?{segments:spec.segments,fill:spec.fill}:{}),
      ...(spec.kind==="line"?{stroke:spec.stroke}:{})};
  }
  function paint(item,command){
    if(command)item.local=command;
    if(item.affine){item.affine.resolve(item.local);command=item.affine.current();}
    else command=item.local;
    const spec=item.spec,material=item.material.current();
    const matrix=item.matrix?.current();
    if(item.paintedCommand===command&&item.paintedMaterial===material&&item.paintedMatrix===matrix)return;
    surface.set(spec.id,rasterCommand(item,command,material));
    item.paintedCommand=command;item.paintedMaterial=material;item.paintedMatrix=matrix;
  }
  for(const spec of scene.children){
    const vector=createNativeVectorShape(scene,spec,read),initial=vector.resolve();
    const item={spec,vector,local:initial,material:createNativeMaterial(scene,spec,read),
      ...(spec.transform?(["bezier","ellipse","path"].includes(spec.kind)?{matrix:createNativeAffineMatrix(spec,read)}:{affine:createNativeAffineShape(scene,spec,read)}):{}),
      ...(spec.motion?{motion:createNativeMotion(spec,initial,vector.enabled())}:{})};
    shapes.set(spec.id,item);paint(item,initial);
  }
  function update(updates,now=0){
    const changed=new Set();
    for(const {id,slot,value} of updates){
      const item=shapes.get(id);
      if(!item)continue;
      const model=materialSlots.includes(slot)?item.material:affineSlots.includes(slot)?item.matrix??item.affine:item.vector;
      if(!model)throw new Error("Unknown raster scene slot "+slot);
      if(model.set(slot,value))changed.add(item);
    }
    for(const item of changed){
      let command=item.vector.resolve();
      if(item.motion){
        command=item.motion.retarget(item.vector.current(),item.vector.enabled(),now,reduceMotion);
        active.track(item.spec.id,item.motion);
      }
      paint(item,command);
    }
    return changed.size;
  }
  function tick(now,reduced=reduceMotion){
    reduceMotion=Boolean(reduced);
    for(const {id,command} of active.tick(now,reduceMotion))paint(shapes.get(id),command);
  }
  function resize(width,height){
    if(width===surface.width&&height===surface.height)return false;
    // Construct and populate the new device projection before publishing it.
    // Logical geometry, material identities and timeline clocks are retained.
    const next=makeSurface(width,height);
    for(const item of shapes.values()){
      const spec=item.spec;
      next.set(spec.id,rasterCommand(item,item.paintedCommand,item.paintedMaterial));
    }
    surface=next;return true;
  }
  return Object.freeze({get surface(){return surface;},resize,update,tick,
    active:active.size,
    setReducedMotion(value,now){reduceMotion=Boolean(value);if(reduceMotion)tick(now);}
  });
}
export function createNativeRasterPresentation(presentation,sceneId,read,options){
  if(presentation.vectorKernel!==vectorKernelHash||
    presentation.motionKernel!==undefined&&presentation.motionKernel!==motionKernelHash||
    presentation.affineKernel!==undefined&&presentation.affineKernel!==affineKernelHash||
    presentation.materialKernel!==undefined&&presentation.materialKernel!==materialKernelHash||
    presentation.curveKernel!==undefined&&presentation.curveKernel!==curveKernelHash||
    presentation.pathKernel!==undefined&&presentation.pathKernel!==pathKernelHash)throw new Error("Incompatible raster presentation geometry");
  let found,conditions=[];
  function visit(node,parents){
    const path=node.when===undefined?parents:[...parents,node.when];
    if(node.kind==="scene"&&node.id===sceneId){found=node;conditions=path;return;}
    for(const child of node.children??[])visit(child,path);
  }
  for(const node of presentation.children)visit(node,[]);
  if(!found)throw new Error("Unknown raster scene "+sceneId);
  return {scene:found,visible:conditions.every(b=>read(b)===true),
    renderer:createNativeRasterScene({...found,children:conditions.every(b=>read(b)===true)?found.children:[]},read,options)};
}
