// Host-owned raster scenes for native window adapters. Only changed PNG
// tiles cross the renderer boundary; all coverage and paint remain canonical.
import {createNativeRasterScene} from "./native-raster-scene.mjs";
import {hasNativeMaterialScene} from "./native-material.mjs";
import {encodeNativeRasterPNG} from "./native-raster-png.mjs";

export function createNativeRasterBridge(presentation,read,{reduced=false}={}){
  const scenes=new Map(),owners=new Map(),active=new Set();
  function visit(node){
    if(node.kind==="scene"&&hasNativeMaterialScene(node)){
      const renderer=createNativeRasterScene(node,read,{reduceMotion:reduced});
      const item={id:node.id,renderer};scenes.set(node.id,item);
      for(const shape of node.children)owners.set(shape.id,item);
      return;
    }
    for(const child of node.children??[])visit(child);
  }
  for(const child of presentation.children)visit(child);
  function flush(item,initial=false){
    const {renderer}=item,{surface}=renderer;
    if(initial)surface.invalidateAll();
    const {tiles}=surface.flush();
    if(renderer.active())active.add(item);else active.delete(item);
    return {id:item.id,width:surface.width,height:surface.height,active:!!renderer.active(),
      tiles:tiles.map(tile=>({...tile,png:encodeNativeRasterPNG(tile.width,tile.height,surface.readTile(tile)).toString("base64")}))};
  }
  return Object.freeze({
    size:scenes.size,
    initialize(){return [...scenes.values()].map(item=>flush(item,true));},
    update(updates,now){
      const batches=new Map();
      for(const update of updates){
        const item=owners.get(update.id);if(!item)continue;
        let batch=batches.get(item);if(!batch)batches.set(item,batch=[]);batch.push(update);
      }
      const frames=[];
      for(const [item,batch] of batches){item.renderer.update(batch,now);frames.push(flush(item));}
      return frames;
    },
    tick(now,nextReduced){
      // Store a preference change even when no timeline is currently active.
      if(reduced!==nextReduced){
        reduced=nextReduced;
        for(const item of scenes.values())item.renderer.setReducedMotion(reduced,now);
      }
      const frames=[];
      for(const item of [...active]){item.renderer.tick(now,reduced);frames.push(flush(item));}
      return frames;
    }
  });
}
