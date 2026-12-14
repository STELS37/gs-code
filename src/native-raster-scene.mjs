// Shared headless/application scene target. The same retained scene consumes
// canonical sparse renderer slots in Node or a browser; no painting toolkit.
import {createNativeRasterSurface,rasterKernelHash} from "./native-raster.mjs";
import {createNativeVectorShape,vectorKernelHash} from "./native-vector.mjs";
import {createNativeMotion,createNativeMotionIndex,motionKernelHash} from "./native-motion.mjs";
import {createNativeAffineShape,affineSlots,affineKernelHash} from "./native-affine.mjs";
export {rasterKernelHash};
export function createNativeRasterScene(scene,read,{width=scene.width,height=scene.height,background="#00000000",memoryBudget,reduceMotion=false}={}){
  const surface=createNativeRasterSurface({width,height,logicalWidth:scene.width,logicalHeight:scene.height,background,memoryBudget});
  const shapes=new Map(),active=createNativeMotionIndex();
  function paint(item,command){
    if(command)item.local=command;
    if(item.affine){
      const next=item.affine.resolve(item.local);
      if(!next)return;
      command=next;
    }
    if(!command)return;
    const spec=item.spec;
    surface.set(spec.id,{...command,kind:spec.transform&&spec.kind!=="line"?"polygon":spec.kind,color:spec.color,
      ...(spec.kind==="line"?{stroke:spec.stroke}:{}),opacity:spec.opacity??255});
  }
  for(const spec of scene.children){
    const vector=createNativeVectorShape(scene,spec,read),initial=vector.resolve();
    const item={spec,vector,local:initial,
      ...(spec.transform?{affine:createNativeAffineShape(scene,spec,read)}:{}),
      ...(spec.motion?{motion:createNativeMotion(spec,initial,vector.enabled())}:{})};
    shapes.set(spec.id,item);paint(item,initial);
  }
  function update(updates,now=0){
    const changed=new Set();
    for(const {id,slot,value} of updates){
      const item=shapes.get(id);
      if(!item)continue;
      const model=affineSlots.includes(slot)?item.affine:item.vector;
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
  return Object.freeze({surface,update,tick,
    active:active.size,
    setReducedMotion(value,now){reduceMotion=Boolean(value);if(reduceMotion)tick(now);}
  });
}
export function createNativeRasterPresentation(presentation,sceneId,read,options){
  if(presentation.vectorKernel!==vectorKernelHash||
    presentation.motionKernel!==undefined&&presentation.motionKernel!==motionKernelHash||
    presentation.affineKernel!==undefined&&presentation.affineKernel!==affineKernelHash)throw new Error("Incompatible raster presentation geometry");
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
