// Host-owned raster scenes for native window adapters. Only changed PNG
// tiles cross the renderer boundary; all coverage and paint remain canonical.
import {createNativeRasterScene,needsNativeRasterScene} from "./native-raster-scene.mjs";
import {encodeNativeRasterPNG} from "./native-raster-png.mjs";
import {planNativeRasterResolution,interactiveRasterMemoryBudget} from "./native-raster-resolution.mjs";
const pngTileText=(width,height,rgba)=>encodeNativeRasterPNG(width,height,rgba).toString("base64");

export function createNativeRasterBridge(presentation,read,{reduced=false,adaptive=false,collections=[]}={}){
  const scenes=new Map(),owners=new Map(),active=new Set(),instances=new Map();
  function visit(node,added){
    if(node.kind==="repeat")return;
    if(node.kind==="scene"&&needsNativeRasterScene(node)){
      const size=adaptive?{width:1,height:1}:planNativeRasterResolution({width:node.width,height:node.height});
      const renderer=createNativeRasterScene(node,read,{...size,memoryBudget:interactiveRasterMemoryBudget,reduceMotion:reduced});
      const item={id:node.id,renderer};scenes.set(node.id,item);if(added)added.push(item);
      for(const shape of node.children)owners.set(shape.id,item);
      return;
    }
    for(const child of node.children??[])visit(child,added);
  }
  for(const child of presentation.children)visit(child);
  for(const group of collections){
    const map=new Map(group.instances.map(i=>[i.key,i]));instances.set(group.id,map);
    for(const i of map.values())for(const child of i.children)visit(child);
  }
  function remove(node){
    const item=scenes.get(node.id);
    if(item){
      scenes.delete(node.id);active.delete(item);
      for(const shape of node.children)owners.delete(shape.id);
    }else for(const child of node.children??[])remove(child);
  }
  function flush(item,initial=false){
    const {renderer}=item,{surface}=renderer;
    if(initial)surface.invalidateAll();
    const {tiles}=surface.flush();
    if(renderer.active())active.add(item);else active.delete(item);
    return {id:item.id,width:surface.width,height:surface.height,active:!!renderer.active(),
      tiles:tiles.map(tile=>({...tile,png:surface.tileText(tile,pngTileText)}))};
  }
  return Object.freeze({
    get size(){return scenes.size;},
    collections(changes){
      const added=[];
      for(const change of changes){
        const map=instances.get(change.id);
        for(const key of change.removed){
          const i=map.get(key);for(const child of i.children)remove(child);
          map.delete(key);
        }
        for(const i of change.added){
          map.set(i.key,i);for(const child of i.children)visit(child,added);
        }
      }
      return added.map(item=>flush(item,true));
    },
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
    tick(now,nextReduced,sizes=[]){
      // Validate and plan the complete batch before changing any scene.
      const planned=new Map();
      if(!Array.isArray(sizes))throw new Error("Invalid raster size batch");
      for(const size of sizes){
        const item=scenes.get(size?.id);
        if(!item||planned.has(item)||Object.keys(size).length!==3)throw new Error("Invalid raster scene identity or size");
        planned.set(item,planNativeRasterResolution({width:size.width,height:size.height}));
      }
      const work=new Set([...active,...planned.keys()]);
      // Store the preference even on idle scenes; work still contains
      // timelines which have just snapped to their endpoint.
      if(reduced!==nextReduced){
        reduced=nextReduced;
        for(const item of scenes.values())item.renderer.setReducedMotion(reduced,now);
      }
      const frames=[];
      for(const item of work){
        item.renderer.tick(now,reduced);
        const size=planned.get(item);
        if(size){
          if(!item.renderer.resize(size.width,size.height)&&!active.has(item))continue;
        }
        frames.push(flush(item));
      }
      return frames;
    }
  });
}
