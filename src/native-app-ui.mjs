import { createNativeAppReplica } from '/app-client.mjs';
import { createNativeKeyedProjection, nativeBoundArguments } from '/native-keyed-presentation.mjs';
import { createNativeGridLayout, layoutKernelHash } from '/native-layout.mjs';
import { resolveNativeComposition } from '/native-visual-composition.mjs';
import { createNativeVectorShape, vectorKernelHash } from '/native-vector.mjs';
import { createNativeMotion, createNativeMotionIndex, motionKernelHash } from '/native-motion.mjs';
import { createNativeAffineShape, affineSlots, affineKernelHash } from '/native-affine.mjs';
import { createNativeRasterScene, rasterKernelHash, curveKernelHash, pathKernelHash, needsNativeRasterScene } from '/native-raster-scene.mjs';
import { materialKernelHash } from '/native-material.mjs';
import { planNativeRasterResolution, interactiveRasterMemoryBudget } from '/native-raster-resolution.mjs';
import { createNativeAffineMatrix } from './native-affine.mjs';
import { createNativeMaterial, hasNativeMaterial } from './native-material.mjs';
import { createInterface } from 'node:readline';
import { nativeCollectionKeys, validNativeKey, nativePresentationDemandPlan, nativeOccurrenceSlots } from './native-app-client.mjs';
import { nativeSequenceElementType, nativeRecordFields, nativeChoiceCases, nativeCaseType } from './native-values.mjs';
import { immutableNativeWire } from './native-sequence-delta.mjs';

// Browser target for the portable GS presentation graph. Business semantics
// and argument types are supplied by the application contract.
const $=id=>document.getElementById(id);
let contract,replica,busy=false,ready=false,remoteDemand=false,initialWindows;
const targets=new Map(),grids=new Map(),parents=new Map(),byContent=new Map();
const compositions=new Map(),compositionByContent=new Map(),compositionByChild=new Map();
const collections=new Map(),viewportElements=new Map(),viewportRows=new Map(),virtualTemplates=new Set();
const pendingViewports=new Set();let viewportFrame=null;
let resizeObserver;
function reflow(grid){
  const width=grid.content.clientWidth;
  if(!width)return; // Hidden or not mounted: wait for the real measurement.
  const delta=grid.plan.reflow(width);
  if(delta.tracksChanged){
    grid.content.style.gridTemplateColumns="repeat("+delta.columns+",minmax(0,1fr))";
    grid.content.dataset.columns=String(delta.columns);
  }
  for(const p of delta.placements){
    const element=targets.get(p.id).root;
    element.style.gridRow=String(p.row+1);
    element.style.gridColumn=(p.column+1)+" / span "+p.span;
  }
}
// A composition is an arrangement of existing semantic occurrences, not
// another action or view model. Keep the actual widgets mounted on reflow.
function compositionSignature(group){
  return JSON.stringify([group.content.clientWidth,...group.items.map(({root})=>
    [root.hidden,root.offsetWidth,root.offsetHeight])]);
}
function reflowComposition(group){
  const width=group.content.clientWidth;
  if(!width||group.running)return;
  if(group.signature===compositionSignature(group))return;
  group.running=true;
  try{
    const measure=sizes=>{
      group.content.style.display="block";
      for(const s of sizes){
        const item=group.byId.get(s.id);
        item.slot.hidden=!s.visible;
        item.slot.style.position="absolute";
        item.slot.style.width=s.width+"px";
        item.slot.style.height="auto";
        item.slot.style.left=s.left+"px";
        // Descendant layout measurements use the candidate's actual width.
        if(s.visible){
          for(const el of item.root.querySelectorAll(".layout-content,.composition-content")){
            const grid=byContent.get(el),nested=compositionByContent.get(el);
            if(grid)reflow(grid);
            if(nested)reflowComposition(nested);
          }
        }
      }
      return new Map(sizes.filter(s=>s.visible).map(s=>[s.id,Math.ceil(group.byId.get(s.id).root.getBoundingClientRect().height)]));
    };
    const result=resolveNativeComposition(group.spec.composition,group.items.map(i=>i.id),width,measure,id=>!group.byId.get(id).root.hidden);
    if(result.status==="placed"){
      group.content.dataset.arrangement=String(result.minWidth);
      if(result.selection)group.content.dataset.selection=result.selection.id;
      else delete group.content.dataset.selection;
      group.content.style.height=result.height+"px";
      group.notice.hidden=true;
      for(const p of result.placements){
        const item=group.byId.get(p.id);
        item.slot.hidden=!p.visible;
        item.slot.style.left=p.x+"px";item.slot.style.top=p.y+"px";
        item.slot.style.width=p.width+"px";item.slot.style.height=p.height+"px";
      }
    }else{
      // Explicit diagnostic recovery, not a replacement design candidate.
      group.content.dataset.arrangement="unresolved";
      delete group.content.dataset.selection;
      group.content.style.display="grid";group.content.style.height="auto";
      group.content.style.gap=group.spec.composition.gap+"px";
      group.notice.hidden=false;
      group.notice.textContent="Composition unresolved: "+result.diagnostics.map(d=>d.reason).join("; ");
      for(const item of group.items){
        item.slot.hidden=item.root.hidden;
        Object.assign(item.slot.style,{position:"relative",left:"auto",top:"auto",width:"100%",height:"auto"});
      }
    }
    group.signature=compositionSignature(group);
  }finally{group.running=false;}
}
function disposeOccurrence(instance){
  function dispose(spec){
    for(const child of spec.children??[])dispose(child);
    const target=targets.get(spec.id),grid=grids.get(spec.id),group=compositions.get(spec.id);
    if(grid){resizeObserver?.unobserve(grid.content);byContent.delete(grid.content);grids.delete(spec.id);}
    if(group){
      resizeObserver?.unobserve(group.content);compositionByContent.delete(group.content);compositions.delete(spec.id);
      for(const item of group.items){resizeObserver?.unobserve(item.root);compositionByChild.delete(item.root);}
    }
    if(spec.kind==="scene"){
      const canvas=target?.root.querySelector(":scope > canvas"),view=rasterByCanvas.get(canvas);
      if(view){resizeObserver?.unobserve(canvas);rasterByCanvas.delete(canvas);rasterViews.delete(view);rasterActive.delete(view);rasterResizePending.delete(view);}
    }
    if(target?.motion)motionIndex.remove(spec.id);
    targets.delete(spec.id);parents.delete(spec.id);
  }
  for(const child of instance.children)dispose(child);
}
function observeOccurrence(instance){
  if(!resizeObserver)return;
  function observe(spec){
    for(const child of spec.children??[])observe(child);
    const grid=grids.get(spec.id),group=compositions.get(spec.id);
    if(grid){reflow(grid);resizeObserver.observe(grid.content);}
    if(group){reflowComposition(group);resizeObserver.observe(group.content);for(const item of group.items)resizeObserver.observe(item.root);}
    if(spec.kind==="scene"&&!fixedRaster){
      const canvas=targets.get(spec.id).root.querySelector(":scope > canvas"),view=rasterByCanvas.get(canvas);
      if(view){try{resizeObserver.observe(canvas,{box:"device-pixel-content-box"});}catch{resizeObserver.observe(canvas);}queueRasterResize(view);}
    }
  }
  for(const child of instance.children)observe(child);
}
function saveDraft(group,item){
  if(!group.virtual||group.retired.has(item.instance.key))return;
  const values=[];
  for(const input of item.root.querySelectorAll("form[data-node] input")){
    const checkbox=input.type==="checkbox",value=checkbox?input.checked:input.value;
    if(value===(checkbox?input.defaultChecked:input.defaultValue))continue;
    values.push({id:input.form.dataset.node,name:input.name,value,
      selection:input.selectionStart==null?null:[input.selectionStart,input.selectionEnd,input.selectionDirection]});
  }
  if(values.length)group.drafts.set(item.instance.key,values);else group.drafts.delete(item.instance.key);
}
function restoreDraft(group,item){
  const values=group.drafts.get(item.instance.key);if(!values)return;
  const forms=new Map([...item.root.querySelectorAll("form[data-node]")].map(f=>[f.dataset.node,f]));
  for(const v of values){
    const input=forms.get(v.id)?.elements.namedItem(v.name);if(!input)continue;
    if(input.type==="checkbox")input.checked=v.value;else input.value=v.value;
    if(v.selection)input.setSelectionRange(...v.selection);
  }
}
function applyCollectionChange(group,change){
  const active=document.activeElement,selection=active?.selectionStart==null?null:[active.selectionStart,active.selectionEnd,active.selectionDirection];
  let evictedFocus=false;
  for(const key of change.removed){
    const item=group.rows.get(key);saveDraft(group,item);
    if(group.virtual){
      if(item.root.contains(active))evictedFocus=true;
      resizeObserver?.unobserve(item.root);viewportRows.delete(item.root);
    }
    disposeOccurrence(item.instance);item.root.remove();group.rows.delete(key);
  }
  for(const key of change.added){
    const instance=group.projection.get(key),root=node("div",undefined,"collection-item");
    root.dataset.key=key;
    if(group.virtual){root.setAttribute("role","listitem");root.style.position="absolute";root.style.left="0";root.style.right="0";}
    for(const child of instance.children)root.append(group.render(child));
    const item={instance,root};group.rows.set(key,item);
    if(group.virtual){
      viewportRows.set(root,group);restoreDraft(group,item);
      for(const button of root.querySelectorAll("button[data-mode]"))button.disabled=busy||!ready;
    }
  }
  const mount=group.mount??group.content;
  for(const {key,before,kind} of change.placements){
    const root=group.rows.get(key).root,anchor=before===null?null:group.rows.get(before).root;
    if(kind==="move"&&typeof mount.moveBefore==="function"&&root.isConnected&&mount.isConnected)mount.moveBefore(root,anchor);
    else mount.insertBefore(root,anchor);
  }
  if(active?.isConnected&&mount.contains(active)&&document.activeElement!==active){
    active.focus({preventScroll:true});if(selection)active.setSelectionRange(...selection);
  }else if(evictedFocus&&group.content.isConnected)group.content.focus({preventScroll:true});
  for(const key of change.added){
    const item=group.rows.get(key);observeOccurrence(item.instance);
    if(group.virtual)resizeObserver?.observe(item.root);
  }
  if(!group.virtual)group.content.dataset.count=String(change.keys.length);
  scheduleMotion();
  if(change.added.length||change.removed.length)reconcileDensity();
}
function queueViewport(group){
  pendingViewports.add(group);
  if(viewportFrame===null)viewportFrame=requestAnimationFrame(()=>{
    viewportFrame=null;const work=[...pendingViewports];pendingViewports.clear();
    for(const group of work)renderViewport(group);
  });
}
function logicalTop(group){return group.origin+group.content.scrollTop;}
function windowRequest(group,range,track=false){
  const index=group.projection.index,extra=Math.max(4,range.end-range.start);
  const start=Math.max(0,range.start-extra),count=Math.max(1,range.end-start+extra);
  const anchor=index.anchor(logicalTop(group));
  return {id:group.spec.id,start,count,
    ...(track&&anchor?.key!==undefined&&anchor.index>=start&&anchor.index-start<count?
      {anchor:{key:anchor.key,offset:anchor.index-start}}:{}),
    ...(track?{track:[...new Set([...group.drafts.keys(),...group.rows.keys()])]}:{})};
}
function windowRequests(){
  return [...collections.values()].filter(g=>g.remote).map(g=>{
    const extent=Math.max(1,g.content.clientHeight||g.spec.viewport);
    return windowRequest(g,g.projection.index.range(logicalTop(g),extent),true);
  });
}
const postJSON=(path,value)=>fetchJSON(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(value)});
function requestRemoteWindow(group,range){
  if(busy||group.pendingWindow||group.remoteFailed||!contract||!replica)return;
  const base=replica.identity(),pending={base};
  group.pendingWindow=pending;
  void postJSON("/api/demand",{...base,windows:[windowRequest(group,range)]}).then(result=>{
    if(group.pendingWindow!==pending||collections.get(group.spec.id)!==group)return;
    if(replica.identity().expectedRevision!==base.expectedRevision||replica.identity().expectedStateHash!==base.expectedStateHash){group.pendingWindow=null;return;}
    const reply=required(result),w=reply.windows?.[0];
    if(reply.schema!=="gs-code/native-application-demand-v1"||reply.contractHash!==base.contractHash||
      reply.revision!==base.expectedRevision||reply.stateHash!==base.expectedStateHash||
      reply.windows.length!==1||w?.id!==group.spec.id)throw new Error("Collection window revision mismatch");
    group.projection.replaceWindow(w);group.pendingWindow=null;renderViewport(group);
  }).catch(e=>{
    if(collections.get(group.spec.id)!==group||group.pendingWindow!==pending||
      replica.identity().expectedRevision!==base.expectedRevision||replica.identity().expectedStateHash!==base.expectedStateHash)return;
    group.pendingWindow=null;group.remoteFailed=true;ready=false;setBusy(busy);error(e);
  });
}
function applyCollectionWindow(group,window,revision){
  const index=group.projection.index,anchor=index.anchor(logicalTop(group));
  group.pendingWindow=null;group.remoteFailed=false;
  const reset=group.remoteRevision!==revision;
  if(reset)group.seekOrdinal=undefined;
  const change=group.projection.replaceWindow(window,{reset});
  group.remoteRevision=revision;group.retired=new Set(change.retired);
  for(const key of change.retired)group.drafts.delete(key);
  renderViewport(group,{anchor,top:index.anchored(anchor)});
}
function replaceDemandSnapshot(snapshot,windows=checkedNativeDemandWindows(snapshot,contract)){
  const updates=replica.replace(snapshot);
  for(const [id,w] of windows)applyCollectionWindow(collections.get(id),w,snapshot.revision);
  updateSlots(updates);
}
function renderViewport(group,{top,reset=false,anchor}={}){
  const {content,mount,projection}=group,index=projection.index;
  const width=content.clientWidth,extent=Math.max(1,content.clientHeight||group.spec.viewport);
  if(content.isConnected&&!width)return;
  const seeking=group.seekOrdinal!==undefined&&group.seekOrdinal<index.count()?group.seekOrdinal:undefined;
  // An explicit ordinal seek is a logical request, not a transient
  // physical scroll offset. Retain it through asynchronous page arrival
  // and changes to estimated row heights until the target is mounted.
  const current=seeking===undefined?(top??logicalTop(group)):index.offset(seeking);
  const preserved=seeking===undefined?(anchor??index.anchor(current)):{key:index.at(seeking),index:seeking,within:0};
  if(reset||width&&width!==group.width){index.clearMeasurements();group.width=width;}
  if(width)for(const [key,item] of group.rows){
    const h=item.root.getBoundingClientRect().height;
    if(h>0)index.measure(key,Math.max(1,Math.ceil(h)));
  }
  function segmentAtAnchor(){
    const wanted=preserved?index.anchored(preserved):current;
    const segment=planNativeScrollSegment({total:index.total(),extent,top:wanted,origin:group.origin,capacity:Math.max(1048576,extent*4)});
    group.origin=segment.origin;
    const height=segment.height+"px";if(mount.style.height!==height)mount.style.height=height;
    if(Math.abs(content.scrollTop-segment.scrollTop)>=1)content.scrollTop=segment.scrollTop;
    return segment;
  }
  let segment=segmentAtAnchor(),range=index.range(segment.top,extent),loading=false;
  if(!index.covers(range.start,range.end)){
    if(group.remote){
      loading=true;requestRemoteWindow(group,range);
      const available=index.available(),start=Math.max(range.start,available.start),end=Math.min(range.end,available.end);
      range=start<end?{start,end}:{start:0,end:0};
    }else group.projection.replaceWindow(replica.collectionWindow(windowRequest(group,range)));
  }
  const change=projection.demand(range.start,range.end);
  applyCollectionChange(group,change);
  // Measure new natural content before positioning it for paint. The
  // next demand may differ; existing rows use the corrected offsets now.
  let measured=false;
  if(width)for(const key of change.added){
    const h=group.rows.get(key).root.getBoundingClientRect().height;
    if(h>0&&index.measure(key,Math.max(1,Math.ceil(h))))measured=true;
  }
  if(measured){
    segment=segmentAtAnchor();
    const next=index.range(segment.top,extent);
    if(next.start!==range.start||next.end!==range.end)queueViewport(group);
  }
  for(let i=range.start;i<range.end;i++){
    const key=index.at(i),item=group.rows.get(key),y=index.offset(i)-group.origin+"px";
    if(item.root.style.top!==y)item.root.style.top=y;
    item.root.setAttribute("aria-posinset",String(i+1));item.root.setAttribute("aria-setsize",String(index.count()));
  }
  content.dataset.count=String(index.count());content.dataset.start=String(range.start);content.dataset.end=String(range.end);
  content.dataset.residentKeys=String(index.stats().residentKeys);
  if(group.remote){
    content.dataset.loading=String(loading);content.setAttribute("aria-busy",String(loading));
  }
  content.dataset.logicalTop=String(segment.top);content.dataset.origin=String(group.origin);
  const first=index.locate(segment.top);
  const last=index.locate(segment.top+extent-1);
  group.status.textContent=(index.count()?String(first+1)+"–"+String(last+1)+" / "+index.count():"0 items")+(loading?" · Loading":"");
  group.jump.max=String(Math.max(1,index.count()));group.jump.disabled=!index.count();
  group.go.disabled=!index.count();
  if(document.activeElement!==group.jump)group.jump.value=String(Math.max(1,first+1));
  if(seeking!==undefined){
    const target=group.rows.get(index.at(seeking));
    if(target&&range.start<=seeking&&seeking<range.end)group.seekOrdinal=undefined;
    else if(!loading)queueViewport(group);
  }
}
function reconcileCollection(group,values){
  if(!group.virtual){applyCollectionChange(group,group.projection.reconcile(values));return;}
  const index=group.projection.index,extent=Math.max(1,group.content.clientHeight||group.spec.viewport),
    range=index.range(logicalTop(group),extent);
  applyCollectionWindow(group,replica.collectionWindow(windowRequest(group,range,true)),replica.revision());
}
function createViewportGroup(spec,content,render){
  const projection=createNativeDemandProjection(spec,{sparse:true});
  const mount=node("div",undefined,"viewport-surface");mount.setAttribute("role","list");content.append(mount);
  const status=node("span",undefined,"viewport-status"),jump=node("input"),go=node("button","Go to item");
  jump.type="number";jump.min="1";jump.step="1";jump.value="1";jump.setAttribute("aria-label","Item number");
  go.type="button";
  const navigation=node("div",undefined,"viewport-navigation");navigation.append(status,jump,go);
  const group={virtual:true,remote:remoteDemand,spec,projection,content,mount,rows:new Map(),drafts:new Map(),retired:new Set(),render,status,jump,go,origin:0,width:0};
  content.classList.add("virtual-viewport");content.style.height=spec.viewport+"px";
  content.tabIndex=0;content.setAttribute("role","region");content.setAttribute("aria-label",spec.label+" viewport");
  const seek=()=>{
    const i=Number(jump.value)-1;
    if(!Number.isSafeInteger(i)||i<0||i>=projection.index.count())return;
    group.seekOrdinal=i;
    renderViewport(group,{top:projection.index.offset(i)});content.focus({preventScroll:true});
  };
  go.addEventListener("click",seek);
  jump.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();seek();}});
  content.addEventListener("scroll",()=>queueViewport(group),{passive:true});
  for(const event of ["wheel","touchstart","pointerdown"])content.addEventListener(event,()=>{group.seekOrdinal=undefined;},{passive:true});
  viewportElements.set(content,group);
  function visit(node){virtualTemplates.add(node.id);for(const child of node.children??[])visit(child);}
  for(const child of spec.children)visit(child);
  return {group,navigation};
}
function node(tag,text,className){
  const e=document.createElement(tag);
  if(text!==undefined)e.textContent=String(text);
  if(className)e.className=className;
  return e;
}
async function fetchJSON(path,options={}){
  const response=await fetch(path,{cache:"no-store",...options});
  return {httpStatus:response.status,body:await response.json()};
}
function required(result){
  if(result.httpStatus!==200)throw new Error(result.body.message??"Request failed");
  return result.body;
}
function revisionView(){
  $("revision").textContent="Revision "+replica.revision()+" · "+contract.modelHash.slice(0,12);
}
function updateText(element,value){
  const text=Array.isArray(value)?JSON.stringify(value):String(value);
  if(element.textContent!==text)element.textContent=text;
}
const svgNode=tag=>document.createElementNS("http://www.w3.org/2000/svg",tag);
const motionIndex=createNativeMotionIndex(),motionPreference=matchMedia("(prefers-reduced-motion: reduce)");
const rasterOptions=new URLSearchParams(location.hash.slice(1));
const rasterMode=rasterOptions.get("renderer")==="raster",fixedRaster=rasterOptions.get("resolution")==="logical";
const rasterViews=new Set(),rasterActive=new Set(),rasterResizePending=new Set(),rasterByCanvas=new Map();
function queueRasterResize(view){
  if(fixedRaster)return;
  rasterResizePending.add(view);scheduleMotion();
}
function resizeRaster(view){
  const {canvas,renderer}=view,density=window.devicePixelRatio||1;
  const w=Math.round(canvas.clientWidth*density),h=Math.round(canvas.clientHeight*density);
  if(w<1||h<1)return;
  const {width,height}=planNativeRasterResolution({width:w,height:h});
  if(renderer.resize(width,height)){
    canvas.width=width;canvas.height=height;
  }
}
function queueAllRasterResizes(){for(const view of rasterViews)queueRasterResize(view);}
let densityQuery,density=window.devicePixelRatio||1,densityTimer=null;
function watchDensity(){
  densityQuery?.removeEventListener("change",watchDensity);
  density=window.devicePixelRatio||1;
  densityQuery=matchMedia("(resolution: "+density+"dppx)");
  densityQuery.addEventListener("change",watchDensity);
  queueAllRasterResizes();
}
function reconcileDensity(){
  // Some window managers and browser emulation change DPR without
  // delivering a resize or media-query event. One scalar observation
  // per visible document is enough; unchanged density schedules no work.
  const needed=!fixedRaster&&rasterViews.size>0&&!document.hidden;
  if(needed&&densityTimer===null){
    densityTimer=setInterval(()=>{if((window.devicePixelRatio||1)!==density)watchDensity();},500);
  }else if(!needed&&densityTimer!==null){
    clearInterval(densityTimer);densityTimer=null;
  }
  if(needed&&(window.devicePixelRatio||1)!==density)watchDensity();
}
document.addEventListener("visibilitychange",reconcileDensity);
let motionFrame=null;
window.addEventListener("resize",queueAllRasterResizes);
window.visualViewport?.addEventListener("resize",queueAllRasterResizes);
watchDensity();
function flushRaster(view){
  const {surface}=view.renderer,result=surface.flush();
  for(const tile of result.tiles){
    const image=new ImageData(new Uint8ClampedArray(surface.readTile(tile)),tile.width,tile.height);
    view.context.putImageData(image,tile.x,tile.y);
  }
  if(view.renderer.active())rasterActive.add(view);else rasterActive.delete(view);
}
function hasMotion(){return motionIndex.size()||rasterActive.size||rasterResizePending.size;}
function paintVector(target,command){
  if(command)target.local=command;
  let attributes;
  if(target.affine){
    const path=target.affine.resolve(target.local);
    if(!path)return;
    const [a,b,c,d]=path.coords;
    attributes=target.kind==="line"?(path.visible?{x1:a,y1:b,x2:c,y2:d}:{}):
      {points:path.coords.reduce((s,v,i)=>s+(i===0?"":i%2?",":" ")+String(v),"")};
    attributes.display=path.visible?"inline":"none";
  }else{
    if(!command)return;
    const [a,b,c,d]=command.coords;
    attributes=target.kind==="rect"?{x:a,y:b,width:c-a,height:d-b}:
      target.kind==="ellipse"?{cx:a+(c-a)/2,cy:b+(d-b)/2,rx:(c-a)/2,ry:(d-b)/2}:{x1:a,y1:b,x2:c,y2:d};
    attributes.display=command.visible?"inline":"none";
  }
  for(const [key,value] of Object.entries(attributes)){
    if(target.root.getAttribute(key)!==String(value))target.root.setAttribute(key,String(value));
  }
}
function scheduleMotion(){
  if(hasMotion()&&motionFrame===null)
    motionFrame=requestAnimationFrame(time=>{motionFrame=null;tickMotion(Math.floor(time));});
}
function tickMotion(now){
  for(const {id,command} of motionIndex.tick(now,motionPreference.matches))paintVector(targets.get(id),command);
  const resized=new Set(rasterResizePending);rasterResizePending.clear();
  const work=new Set([...rasterActive,...resized]);
  for(const view of work){
    view.renderer.tick(now,motionPreference.matches);
    if(resized.has(view))resizeRaster(view);
    flushRaster(view);
  }
  scheduleMotion();
}
motionPreference.addEventListener("change",()=>{
  const now=Math.floor(performance.now());
  for(const view of rasterViews){view.renderer.setReducedMotion(motionPreference.matches,now);flushRaster(view);}
  if(motionPreference.matches){
    if(motionFrame!==null)cancelAnimationFrame(motionFrame);
    motionFrame=null;tickMotion(Math.floor(performance.now()));
  }
});
function updateVector(target,now){
  const command=target.vector.resolve();
  if(!target.motion){paintVector(target,command);return;}
  paintVector(target,target.motion.retarget(target.vector.current(),target.vector.enabled(),now,motionPreference.matches));
  motionIndex.track(target.id,target.motion);
}
function renderScene(spec){
  const figure=node("figure",undefined,"surface vector-scene");
  figure.append(node("figcaption",spec.label,"value-label"));
  if(rasterMode||needsNativeRasterScene(spec)){
    const size=fixedRaster?planNativeRasterResolution({width:spec.width,height:spec.height}):{width:1,height:1};
    const renderer=createNativeRasterScene(spec,replica.value,{...size,memoryBudget:interactiveRasterMemoryBudget,reduceMotion:motionPreference.matches});
    const canvas=node("canvas");
    canvas.width=renderer.surface.width;canvas.height=renderer.surface.height;
    canvas.style.aspectRatio=spec.width+" / "+spec.height;
    canvas.setAttribute("role","img");canvas.setAttribute("aria-label",spec.label);
    canvas.dataset.rasterKernel=rasterKernelHash;
    const context=canvas.getContext("2d");
    if(!context)throw new Error("Raster framebuffer blit unavailable");
    const view={renderer,context,canvas};
    rasterViews.add(view);rasterByCanvas.set(canvas,view);
    for(const shape of spec.children)targets.set(shape.id,{raster:view});
    flushRaster(view);figure.append(canvas);return figure;
  }
  const svg=svgNode("svg");
  svg.setAttribute("viewBox","0 0 "+spec.width+" "+spec.height);
  svg.setAttribute("role","img");svg.setAttribute("aria-label",spec.label);
  svg.setAttribute("preserveAspectRatio","xMidYMid meet");
  svg.style.aspectRatio=spec.width+" / "+spec.height;
  for(const shape of spec.children){
    const root=svgNode(shape.transform&&shape.kind!=="line"?"polygon":shape.kind);
    root.dataset.shape=shape.id;
    if(shape.kind==="line"){root.setAttribute("stroke",shape.color);root.setAttribute("stroke-width",String(shape.stroke));root.setAttribute("stroke-linecap","butt");}
    else root.setAttribute("fill",shape.color);
    const target={id:shape.id,root,kind:shape.kind,vector:createNativeVectorShape(spec,shape,replica.value)};
    const initial=target.vector.resolve();
    if(shape.transform)target.affine=createNativeAffineShape(spec,shape,replica.value);
    if(shape.motion)target.motion=createNativeMotion(shape,initial,target.vector.enabled());
    targets.set(shape.id,target);paintVector(target,initial);svg.append(root);
  }
  figure.append(svg);return figure;
}
function updateSlots(updates){
  const dirty=new Set(),dirtyCompositions=new Set(),dirtyViewports=new Set(),shapes=new Set(),rasterUpdates=new Map();
  for(const {id,slot,value} of updates)if(slot==="items")reconcileCollection(collections.get(id),value);
  for(const {id,slot,value} of updates){
    if(slot==="items")continue;
    const target=targets.get(id);
    if(!target){
      if(virtualTemplates.has(id.split(":")[0]))continue;
      throw new Error("Missing presentation occurrence "+id);
    }
    if(target.raster){
      let batch=rasterUpdates.get(target.raster);
      if(!batch)rasterUpdates.set(target.raster,batch=[]);
      batch.push({id,slot,value});continue;
    }
    if(target.vector){
      const model=affineSlots.includes(slot)?target.affine:target.vector;
      if(model.set(slot,value))shapes.add(target);
      continue;
    }
    if(slot==="visible"){
      target.root.hidden=!value;
      const grid=parents.get(id);
      if(grid&&grid.plan.setVisible(id,value))dirty.add(grid);
    }else if(slot==="value")updateText(target.value,value);
    const composition=compositionByChild.get(target.root);
    if(composition)dirtyCompositions.add(composition);
    const viewport=viewportRows.get(target.root.closest(".collection-item"));
    if(viewport)dirtyViewports.add(viewport);
  }
  for(const grid of dirty)reflow(grid);
  for(const composition of dirtyCompositions)reflowComposition(composition);
  for(const viewport of dirtyViewports)renderViewport(viewport,{reset:true});
  if(shapes.size||rasterUpdates.size){
    const now=Math.floor(performance.now());
    for(const target of shapes)updateVector(target,now);
    for(const [view,batch] of rasterUpdates){
      view.renderer.setReducedMotion(motionPreference.matches,now);
      view.renderer.update(batch,now);flushRaster(view);
    }
    if(!hasMotion()&&motionFrame!==null){cancelAnimationFrame(motionFrame);motionFrame=null;}
    scheduleMotion();
  }
}
function setBusy(value){
  busy=value;
  for(const group of collections.values())if(group.remote){
    if(value)group.pendingWindow=null;
    else if(group.content.dataset.loading==="true"&&!group.remoteFailed)queueViewport(group);
  }
  for(const button of document.querySelectorAll("button[data-mode],#refresh"))
    button.disabled=value||(!ready&&button.id!=="refresh");
  $("presentation").setAttribute("aria-busy",String(value));
}
function report(status,result){
  $("status").textContent=status;
  $("result").textContent=JSON.stringify(result,null,2);
}
function error(e){report("Request failed",{message:String(e?.message??e)});}
async function invoke(mode,operation,controls,spec,form){
  if(busy||!ready||targets.get(spec.id)?.root!==form||!form.isConnected||form.closest("[hidden]"))return;
  let args;
  try{
    args=nativeBoundArguments(spec,Object.fromEntries(controls.map(({parameter,input})=>[parameter.name,
      parameter.type==="bool"?input.checked:parameter.type==="ints"?JSON.parse(input.value):input.value])),replica.value);
  }catch(e){error(e);return;}
  setBusy(true);
  let reloadContract=false;
  try{
    const payload=replica.request(operation.name,args,mode);
    if(remoteDemand)Object.assign(payload,{response:"presentation",windows:windowRequests()});
    const {httpStatus,body}=await postJSON("/api/"+mode,payload);
    if(httpStatus===200&&mode==="apply"&&body.status==="applied"){
      if(remoteDemand){
        if(body.baseRevision!==payload.expectedRevision||body.baseStateHash!==payload.expectedStateHash||
          body.revision!==payload.expectedRevision+1||body.snapshot?.revision!==body.revision||body.snapshot.stateHash!==body.stateHash)
          throw new Error("Presentation response base mismatch");
        replaceDemandSnapshot(body.snapshot);ready=true;
      }else updateSlots(replica.applyDelta(body));
      revisionView();
    }
    if(httpStatus===409){ready=false;reloadContract=body.code==="contract-changed";}
    report(httpStatus===409?"State or model changed. Refresh before retrying.":
      httpStatus===422?"Operation rejected; saved state unchanged.":
      httpStatus===200?(mode==="preview"?"Preview only; saved state unchanged.":"Applied successfully."):"Request rejected.",body);
  }catch(e){ready=false;error(e);}finally{setBusy(false);}
  // The host may have atomically replaced the application contract. Load
  // the current presentation and state, but never replay the rejected
  // operation under a different business contract.
  if(reloadContract){
    await refresh();
    if(ready)report("Application updated. Review and retry your operation.",{contractHash:contract.contractHash,revision:replica.revision()});
  }
}
function operationForm(spec,operation,proven){
  const form=node("form",undefined,"surface operation");
  form.dataset.operation=operation.name;
  form.append(node("h3",spec.label),node("small",proven.has(operation.name)?"Compile-time guarantees proven":"Runtime guarantees checked","proof-label"));
  const controls=operation.parameters.filter(p=>!Object.hasOwn(spec.bound??{},p.name)).map(parameter=>{
    const label=node("label",parameter.name+" ("+parameter.type+")"),input=node("input");
    input.name=parameter.name;
    if(parameter.type==="bool")input.type="checkbox";
    else if(parameter.type==="int"){input.type="text";input.inputMode="numeric";input.required=true;input.value="0";}
    else{input.type="text";input.value=parameter.type==="ints"?"[]":"";}
    if(input.type==="checkbox")input.defaultChecked=input.checked;else input.defaultValue=input.value;
    label.append(input);form.append(label);return {parameter,input};
  });
  const actions=node("div",undefined,"actions");
  const preview=node("button","Preview","secondary");preview.type="button";preview.dataset.mode="preview";
  preview.addEventListener("click",()=>{if(form.reportValidity())void invoke("preview",operation,controls,spec,form);});
  const apply=node("button","Apply","primary");apply.type="submit";apply.dataset.mode="apply";
  form.addEventListener("submit",event=>{event.preventDefault();void invoke("apply",operation,controls,spec,form);});
  actions.append(preview,apply);form.append(actions);return form;
}
function buildPresentation(){
  resizeObserver?.disconnect();resizeObserver=null;
  if(motionFrame!==null)cancelAnimationFrame(motionFrame);
  motionFrame=null;motionIndex.clear();rasterViews.clear();rasterActive.clear();rasterResizePending.clear();rasterByCanvas.clear();
  targets.clear();grids.clear();parents.clear();byContent.clear();
  compositions.clear();compositionByContent.clear();compositionByChild.clear();collections.clear();
  viewportElements.clear();viewportRows.clear();virtualTemplates.clear();pendingViewports.clear();
  if(viewportFrame!==null)cancelAnimationFrame(viewportFrame);viewportFrame=null;
  const presentation=contract.presentation;
  if(presentation.layoutKernel!==layoutKernelHash)throw new Error("Incompatible GS layout kernel");
  if(presentation.vectorKernel!==undefined&&presentation.vectorKernel!==vectorKernelHash)throw new Error("Incompatible GS vector kernel");
  if(presentation.motionKernel!==undefined&&presentation.motionKernel!==motionKernelHash)throw new Error("Incompatible GS motion kernel");
  if(presentation.affineKernel!==undefined&&presentation.affineKernel!==affineKernelHash)throw new Error("Incompatible GS affine kernel");
  if(presentation.materialKernel!==undefined&&presentation.materialKernel!==materialKernelHash)throw new Error("Incompatible GS material kernel");
  if(presentation.curveKernel!==undefined&&presentation.curveKernel!==curveKernelHash)throw new Error("Incompatible GS curve kernel");
  if(presentation.pathKernel!==undefined&&presentation.pathKernel!==pathKernelHash)throw new Error("Incompatible GS path kernel");
  document.title=presentation.title;
  $("title").textContent=presentation.title;
  $("description").textContent=presentation.description;
  document.documentElement.style.setProperty("--accent",presentation.accent);
  const operations=new Map(contract.operations.map(o=>[o.name,o]));
  const proven=new Set(contract.optimization.provenOperations);
  function render(spec,level=2){
    let root,value;
    if(spec.kind==="repeat"){
      root=node("section",undefined,"layout collection");
      const heading=node("h"+Math.min(6,level),spec.label);
      heading.id="heading-"+spec.id;root.setAttribute("aria-labelledby",heading.id);
      const content=node("div",undefined,"layout-content collection-content");
      content.style.gap=spec.gap+"px";
      root.append(heading,content);
      let group;
      if(spec.viewport){
        const virtual=createViewportGroup(spec,content,child=>render(child,level+1));
        group=virtual.group;root.insertBefore(virtual.navigation,content);
      }else group={projection:createNativeKeyedProjection(spec),content,rows:new Map(),render:child=>render(child,level+1)};
      collections.set(spec.id,group);
      if(group.remote)applyCollectionWindow(group,initialWindows.get(spec.id),replica.revision());
      else if(group.virtual)reconcileCollection(group);
      else reconcileCollection(group,replica.value(spec.binding));
    }else if(spec.kind==="section"||spec.kind==="grid"){
      root=node("section",undefined,"layout "+spec.kind);
      const heading=node("h"+Math.min(6,level),spec.label);
      heading.id="heading-"+spec.id;root.setAttribute("aria-labelledby",heading.id);
      const content=node("div",undefined,"layout-content");
      content.append(...spec.children.map(child=>render(child,level+1)));
      if(spec.kind==="grid"){
        const plan=createNativeGridLayout(spec,spec.children.map(child=>({id:child.id,span:child.span??1,visible:!targets.get(child.id).root.hidden})));
        const grid={content,plan};
        content.style.gap=spec.gap+"px";grids.set(spec.id,grid);byContent.set(content,grid);
        for(const child of spec.children)parents.set(child.id,grid);
      }
      root.append(heading,content);
    }else if(spec.kind==="compose"){
      root=node("section",undefined,"layout composition");
      const heading=node("h"+Math.min(6,level),spec.label);
      heading.id="heading-"+spec.id;root.setAttribute("aria-labelledby",heading.id);
      const notice=node("p",undefined,"composition-notice");notice.hidden=true;notice.setAttribute("role","status");
      const content=node("div",undefined,"composition-content");
      const items=spec.children.map(child=>{
        const rendered=render(child,level+1),slot=node("div",undefined,"composition-slot");
        slot.dataset.occurrence=child.id;slot.style.zIndex=String(child.layer??0);
        slot.append(rendered);content.append(slot);
        return {id:child.templateId??child.id,root:rendered,slot};
      });
      const group={spec,notice,content,items,byId:new Map(items.map(item=>[item.id,item]))};
      compositions.set(spec.id,group);compositionByContent.set(content,group);
      for(const item of items)compositionByChild.set(item.root,group);
      root.append(heading,notice,content);
    }else if(spec.kind==="value"){
      root=node("div",undefined,"surface field");
      const [scope,name]=spec.binding.split(".");
      root.dataset[scope==="state"?"field":"view"]=name;
      value=node("span",undefined,"value");updateText(value,replica.value(spec.binding));
      root.append(node("small",spec.label,"value-label"),value);
    }else if(spec.kind==="scene"){
      root=renderScene(spec);
    }else if(spec.kind==="action"){
      root=operationForm(spec,operations.get(spec.operation),proven);
    }else if(spec.kind==="text"){
      root=node("p",spec.label,"surface note");
    }else throw new Error("Unknown presentation node "+spec.kind);
    root.dataset.node=spec.id;root.dataset.tone=spec.tone;
    if(spec.when!==undefined)root.hidden=!replica.value(spec.when);
    targets.set(spec.id,{root,value});
    return root;
  }
  $("presentation").replaceChildren(...presentation.children.map(spec=>render(spec)));
  resizeObserver=new ResizeObserver(entries=>{
    // Observers deliver a batch of actual container measurements; only
    // groups whose column capacity changed rewrite their placements.
    const changedCompositions=new Set();
    for(const entry of entries){
      const grid=byContent.get(entry.target);if(grid)reflow(grid);
      const composition=compositionByContent.get(entry.target)??compositionByChild.get(entry.target);
      if(composition)changedCompositions.add(composition);
      const view=rasterByCanvas.get(entry.target);if(view)queueRasterResize(view);
      const viewport=viewportElements.get(entry.target)??viewportRows.get(entry.target);if(viewport)queueViewport(viewport);
    }
    for(const composition of changedCompositions)reflowComposition(composition);
  });
  for(const grid of grids.values()){reflow(grid);resizeObserver.observe(grid.content);}
  for(const group of compositions.values()){
    reflowComposition(group);resizeObserver.observe(group.content);
    for(const item of group.items)resizeObserver.observe(item.root);
  }
  if(!fixedRaster)for(const view of rasterViews){
    try{resizeObserver.observe(view.canvas,{box:"device-pixel-content-box"});}
    catch{resizeObserver.observe(view.canvas);}
    queueRasterResize(view);
  }
  for(const group of viewportElements.values()){
    resizeObserver.observe(group.content);
    for(const item of group.rows.values())resizeObserver.observe(item.root);
    queueViewport(group);
  }
  reconcileDensity();
}
async function refresh(){
  if(busy)return;
  setBusy(true);
  try{
    const nextContract=required(await fetchJSON("/api/contract"));
    const sparse=nextContract.transaction.presentationDemand===true&&rasterOptions.get("demand")!=="full";
    const rebuild=contract?.contractHash!==nextContract.contractHash||remoteDemand!==sparse;
    const next=required(sparse?await postJSON("/api/demand",{contractHash:nextContract.contractHash,presentation:true,windows:rebuild?[]:windowRequests()}):
      await fetchJSON("/api/state"));
    if(next.modelHash!==nextContract.modelHash||next.contractHash!==nextContract.contractHash)
      throw new Error("Model changed during refresh");
    const windows=sparse?checkedNativeDemandWindows(next,nextContract):undefined;
    if(rebuild){
      const nextReplica=createNativeAppReplica(nextContract,next,{presentationDemand:sparse,windowedCollections:!sparse,demand:id=>collections.get(id)?.projection.keys()??[]});
      contract=nextContract;replica=nextReplica;remoteDemand=sparse;initialWindows=windows;
      try{buildPresentation();}catch(error){contract=undefined;throw error;}finally{initialWindows=undefined;}
    }else if(sparse)replaceDemandSnapshot(next,windows);
    else updateSlots(replica.replace(next));
    ready=true;revisionView();
    report("Application loaded",{contractHash:contract.contractHash,revision:replica.revision()});
  }catch(e){ready=false;error(e);}finally{setBusy(false);}
}
$("refresh").addEventListener("click",()=>void refresh());
void refresh();

// --- Merged from src/native-app-ui.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R11) ---
// A second target for the presentation graph. It uses the same application
// replica and transaction contract as the browser, without an HTTP or DOM layer.
const safe=value=>String(value).replace(/[\u0000-\u001f\u007f-\u009f]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
export function createNativeTerminalSession(app){
  const {contract}=app,session=createNativeLocalAppSession(app);
  const operations=new Map(contract.operations.map(o=>[o.name,o]));
  function render(){
    const lines=[safe(contract.presentation.title),"Revision "+session.revision()];
    if(contract.presentation.description)lines.push(safe(contract.presentation.description));
    function visit(node,depth){
      if(node.when!==undefined&&!session.value(node.when))return;
      const prefix="  ".repeat(depth),label=safe(node.label);
      if(node.kind==="repeat"){
        const window=session.collectionWindow(node.id);
        lines.push(prefix+label+(window?" ["+(window.count?window.start+1:0)+"–"+Math.min(window.count,window.start+window.size)+" / "+window.count+"; window "+node.id+" <item-number>]":""));
        for(const instance of session.collectionInstances(node.id))for(const child of instance.children)visit(child,depth+1);
      }else if(node.kind==="grid"||node.kind==="section"||node.kind==="compose"){
        lines.push(prefix+label);
        for(const child of node.children)visit(child,depth+1);
      }else if(node.kind==="scene"){
        lines.push(prefix+label+" ("+node.width+" x "+node.height+")");
        for(const shape of node.children){
          let command=createNativeVectorShape(node,shape,session.value).resolve(),kind=shape.kind;
          const matrix=shape.transform&&(kind==="bezier"||kind==="path")?createNativeAffineMatrix(shape,session.value).current():null;
          if(shape.transform&&!matrix){
            command=createNativeAffineShape(node,shape,session.value).resolve(command);
            if(kind!=="line")kind="polygon";
          }
          if(command.visible){
            const paint=hasNativeMaterial(shape)?createNativeMaterial(node,shape,session.value).current():null;
            const description=paint?.gradient?"gradient "+paint.gradient.coords.join(" ")+" "+paint.gradient.from+" "+paint.gradient.to:shape.color;
            lines.push(prefix+"  "+safe(shape.id)+": "+kind+" "+(kind==="path"?shape.fill+" "+shape.segments.join(" ")+" ":"")+command.coords.join(" ")+ " "+description+(paint?" opacity "+paint.opacity:"")+(matrix?" transform "+matrix.join(" "):""));
          }
        }
      }else if(node.kind==="value")lines.push(prefix+label+": "+safe(Array.isArray(session.value(node.binding))?JSON.stringify(session.value(node.binding)):session.value(node.binding)));
      else if(node.kind==="text")lines.push(prefix+label);
      else if(node.kind==="action"){
        const operation=operations.get(node.operation);
        lines.push(prefix+"["+node.id+"] "+label+" ("+operation.parameters.filter(p=>!Object.hasOwn(node.bound??{},p.name)).map(p=>p.name+":"+p.type).join(", ")+")");
      }
    }
    for(const child of contract.presentation.children)visit(child,0);
    return lines.join("\n");
  }
  return Object.freeze({
    render,
    window(id,start){session.demandWindow(id,start);return render();},
    refresh(){session.refresh();return render();},
    invoke(mode,id,args){
      return session.invoke(mode,id,args).result;
    }
  });
}
export async function runNativeTerminal(app,{input=process.stdin,output=process.stdout}={}){
  const session=createNativeTerminalSession(app),lines=createInterface({input,output,terminal:!!input.isTTY&&!!output.isTTY});
  const print=text=>output.write(text+"\n");
  print(session.render());
  print("Commands: preview <action-id> <JSON arguments>, apply <action-id> <JSON arguments>, window <collection-id> <item-number>, refresh, quit");
  try{
    if(input.isTTY)lines.prompt();
    for await(const line of lines){
      const command=line.trim();
      if(command==="quit")break;
      try{
        if(command==="refresh")print(session.refresh());
        else if(command.startsWith("window ")){
          const target=/^window\s+([A-Za-z_][A-Za-z_0-9]*)\s+([1-9][0-9]*)$/.exec(command);
          if(!target)throw new Error("Expected window <collection-id> <item-number>");
          print(session.window(target[1],Number(target[2])-1));
        }else if(command){
          const match=/^(preview|apply)\s+([A-Za-z_][A-Za-z_0-9]*(?::-?(?:0|[1-9][0-9]*))?)(?:\s+(.+))?$/.exec(command);
          if(!match)throw new Error("Unknown command");
          const result=session.invoke(match[1],match[2],JSON.parse(match[3]??"{}"));
          print(JSON.stringify(result));
          if(match[1]==="apply"&&result.status==="applied")print(session.render());
        }
      }catch(error){print("Request failed: "+safe(error.message));}
      if(input.isTTY)lines.prompt();
    }
  }finally{lines.close();}
}

// --- Merged from src/native-app-ui.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Ordered semantic membership and sparse measured viewport geometry.
// No occurrence is materialized by this index. Default row extent is an
// estimate; exact measured deviations are kept in a bounded sparse Fenwick
// tree, so a seek never walks the preceding items.
const fail=m=>{throw new Error("GS viewport "+m);};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export const nativeViewportEstimate=128;
// A remote membership window has the same ordinal geometry as a complete
// local index. Locations are exact keys tracked across a revision change.
export function validateNativeCollectionWindow(w){
  if(!w||typeof w.id!=="string"||!integer(w.length)||w.length>4294967295||!integer(w.start)||
    w.start>w.length||!Array.isArray(w.keys)||w.keys.length>w.length-w.start||
    !Array.isArray(w.locations))fail("invalid membership window");
  const keys=new Set(),ordinals=new Map();
  for(let i=0;i<w.keys.length;i++){
    const k=w.keys[i];if(!validNativeKey(k)||keys.has(k))fail("invalid window key");
    keys.add(k);ordinals.set(k,w.start+i);
  }
  const tracked=new Set(),positions=new Map([...ordinals].map(([k,i])=>[i,k]));
  for(const entry of w.locations){
    if(!Array.isArray(entry)||entry.length!==2)fail("invalid tracked key");
    const [k,i]=entry;
    if(!validNativeKey(k)||tracked.has(k)||i!==null&&(!integer(i)||i>=w.length)||
      ordinals.has(k)&&ordinals.get(k)!==i||
      i!==null&&positions.has(i)&&positions.get(i)!==k)fail("inconsistent tracked key");
    tracked.add(k);if(i!==null)positions.set(i,k);
  }
  return w;
}
// All presentation transports validate the same revision-bound window
// directory before publishing any collection or ordinary slot.
export function checkedNativeDemandWindows(snapshot,contract,requested){
  if(snapshot?.schema!=="gs-code/native-application-demand-v1"||
    snapshot.contractHash!==contract.contractHash||snapshot.modelHash!==contract.modelHash||
    !Array.isArray(snapshot.windows))fail("invalid demand snapshot");
  const remote=nativePresentationDemandPlan(contract).remote,
    expected=requested===undefined?new Set(remote.keys()):new Set(requested),windows=new Map();
  for(const w of snapshot.windows){
    validateNativeCollectionWindow(w);
    if(!remote.has(w.id)||!expected.has(w.id)||windows.has(w.id))fail("invalid demand collection identity");
    windows.set(w.id,w);
  }
  if(windows.size!==expected.size)fail("incomplete demand snapshot");
  return windows;
}
export function createNativeViewportIndex({estimate=nativeViewportEstimate,gap=0,measurements=4096,sparse=false}={}){
  if(!integer(estimate)||!estimate||!integer(gap)||!integer(measurements))fail("invalid geometry");
  const stride=estimate+gap;
  if(!Number.isSafeInteger(stride))fail("invalid geometry");
  let keys=[],size=0,windowStart=0,positions=new Map(),heights=new Map(),tree=new Map();
  const at=i=>keys[i-windowStart],covers=(start,end)=>start>=windowStart&&end<=windowStart+keys.length||start===end;
  const slice=(start,end)=>{if(!covers(start,end))fail("unavailable membership window");return keys.slice(start-windowStart,end-windowStart);};
  const checked=n=>{if(!Number.isSafeInteger(n)||n<0)fail("logical extent exceeds exact coordinate range");return n;};
  // JS arrays have a 32-bit length; avoid signed 32-bit coercion of
  // Fenwick indices beyond 2^31.
  const lowbit=i=>i===2147483648?2147483648:(i&-i)>>>0;
  function delta(i,d){
    for(let j=i+1;j<=size;j+=lowbit(j)){
      const v=(tree.get(j)??0)+d;
      if(v)tree.set(j,v);else tree.delete(j);
    }
  }
  function offset(i){
    if(!integer(i)||i>size)fail("invalid ordinal");
    let v=i*stride;
    for(let j=i;j>0;j-=lowbit(j))v+=tree.get(j)??0;
    return checked(v);
  }
  const total=()=>size?offset(size)-gap:0;
  function locate(y){
    if(!size)return -1;
    if(!Number.isFinite(y))fail("invalid logical position");
    y=clamp(y,0,Math.max(0,total()-1));
    let i=0,sum=0,step=2**Math.floor(Math.log2(size));
    while(step>=1){
      const j=i+step;
      if(j<=size){
        const v=sum+step*stride+(tree.get(j)??0);
        if(v<=y){i=j;sum=v;}
      }
      step/=2;
    }
    return Math.min(i,size-1);
  }
  function anchor(y){
    const i=locate(y);return i<0?null:{key:at(i),index:i,within:Math.max(0,Math.floor(y)-offset(i))};
  }
  function anchored(a){
    if(!a||!size)return 0;
    const i=positions.get(a.key)??clamp(a.index,0,size-1);
    const extent=(heights.get(a.key??at(i))??estimate)+gap;
    return offset(i)+clamp(a.within,0,extent-1);
  }
  function replace(values){
    if(sparse)fail("expected sparse window");
    const next=nativeCollectionKeys(values);checked(next.length*stride);
    const pos=new Map();for(let i=0;i<next.length;i++)pos.set(next[i],i);
    const retired=keys.filter(k=>!pos.has(k));
    const retained=new Map();
    for(const [key,height] of heights)if(pos.has(key))retained.set(key,height);
    keys=next;size=keys.length;windowStart=0;positions=pos;heights=retained;tree=new Map();
    for(const [key,height] of heights)delta(positions.get(key),height-estimate);
    return {count:size,retired};
  }
  function replaceWindow(window,{reset=false}={}){
    if(!sparse)fail("expected complete membership");
    const w=validateNativeCollectionWindow(window);checked(w.length*stride);
    if(!reset&&size!==w.length&&size!==0)fail("membership length changed without a revision");
    const next=new Map(w.keys.map((key,i)=>[key,w.start+i]));
    for(const [key,i] of w.locations)if(i!==null)next.set(key,i);
    if(!reset){
      const start=Math.max(windowStart,w.start),end=Math.min(windowStart+keys.length,w.start+w.keys.length);
      for(let i=start;i<end;i++)if(at(i)!==w.keys[i-w.start])fail("overlapping membership changed without a revision");
      for(const [key,i] of w.locations)if(positions.has(key)&&positions.get(key)!==i)fail("tracked membership changed without a revision");
    }
    if(reset){heights.clear();tree.clear();}
    else for(const key of heights.keys()){
      const i=positions.get(key);
      if(next.has(key)&&next.get(key)!==i)fail("membership moved without a revision");
      if(i!==undefined)next.set(key,i);
    }
    size=w.length;keys=w.keys.slice();windowStart=w.start;positions=next;
    return {count:size,retired:w.locations.filter(([,i])=>i===null).map(([key])=>key)};
  }
  function measure(key,height){
    if(!integer(height)||height<1)fail("invalid measured height");
    const i=positions.get(key);
    if(i===undefined)return false;
    const old=heights.get(key)??estimate;
    if(old===height)return false;
    checked(total()+height-old);
    if(heights.has(key))heights.delete(key);
    if(height!==estimate&&measurements){
      heights.set(key,height);delta(i,height-old);
    }else if(old!==estimate)delta(i,estimate-old);
    while(heights.size>measurements){
      const [retired,h]=heights.entries().next().value;
      heights.delete(retired);delta(positions.get(retired),estimate-h);
    }
    return measurements>0;
  }
  function range(top,extent,overscan=extent){
    if(![top,extent,overscan].every(Number.isFinite)||extent<0||overscan<0)fail("invalid demand geometry");
    if(!size||!extent)return {start:0,end:0,keys:[]};
    top=clamp(top,0,Math.max(0,total()-extent));
    const start=locate(Math.max(0,top-overscan)),end=Math.min(size,locate(Math.max(0,top+extent+overscan-1))+1);
    return {start,end,keys:covers(start,end)?slice(start,end):[]};
  }
  return Object.freeze({
    replace,replaceWindow,covers,measure,offset,locate,anchor,anchored,range,total,
    available:()=>({start:windowStart,end:windowStart+keys.length}),
    clearMeasurements(){if(!heights.size)return false;heights.clear();tree.clear();return true;},
    count:()=>size,indexOf:key=>positions.get(key),has:key=>positions.has(key),at,slice,
    stats:()=>({keys:size,...(sparse?{residentKeys:keys.length,trackedKeys:positions.size}:{}),measured:heights.size,corrections:tree.size})
  });
}
// A physical scroll segment stays small even when the logical extent is
// hundreds of millions of pixels. Rebase away from segment edges while
// preserving the same logical coordinate. Global seeks address ordinals.
export function planNativeScrollSegment({total,extent,top,origin=0,capacity=1048576}){
  if(![total,extent,capacity].every(integer)||!extent||capacity<extent||!Number.isFinite(top)||!integer(origin))fail("invalid scroll segment");
  const height=Math.min(total,capacity),maxOrigin=Math.max(0,total-height);
  top=clamp(Math.floor(top),0,Math.max(0,total-extent));
  origin=clamp(origin,0,maxOrigin);
  const slack=Math.max(0,height-extent),margin=Math.floor(slack/4),local=top-origin;
  if(local<0||local>slack||(origin>0&&local<margin)||(origin<maxOrigin&&local>slack-margin))
    origin=clamp(top-Math.floor(slack/2),0,maxOrigin);
  return {origin,height,top,scrollTop:top-origin};
}
// Same materialization mechanism for scrolling and ordinal demand.
// Logical membership and currently mounted lifetimes are separate.
export function createNativeDemandProjection(template,{sparse=false}={}){
  const index=createNativeViewportIndex({estimate:template.estimate??nativeViewportEstimate,gap:template.gap??0,sparse});
  const mounted=createNativeKeyedProjection(template);
  return Object.freeze({
    index,
    replace:values=>index.replace(values),
    replaceWindow:(window,options)=>index.replaceWindow(window,options),
    demand(start,end){
      if(!integer(start)||!integer(end)||start>end||end>index.count())fail("invalid ordinal range");
      return mounted.reconcile(index.slice(start,end));
    },
    keys:mounted.keys,get:mounted.get,instances:mounted.instances
  });
}

// --- Merged from src/native-app-ui.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// In-process presentation session shared by local renderer targets.
// Visibility is indexed from the compiler-owned tree; it is a UI property,
// not a substitute for the runtime's operation contracts.
export function createNativeLocalAppSession(app){
  const {contract}=app,collections=new Map(),plan=nativePresentationDemandPlan(contract),
    sparse=contract.transaction.presentationDemand===true&&typeof app.demand==="function";
  const windowSize=node=>Math.max(1,Math.ceil(node.viewport/(node.estimate+node.gap)));
  const initial=sparse?app.demand({contractHash:contract.contractHash,presentation:true,
    windows:[...plan.remote.values()].map(node=>({id:node.id,start:0,count:windowSize(node)}))}):app.snapshot(),
    initialWindows=sparse?checkedNativeDemandWindows(initial,contract):undefined;
  const replica=createNativeAppReplica(contract,initial,{presentationDemand:sparse,demand:id=>collections.get(id)?.projection.keys()??[]});
  const types={state:new Map(contract.fields.map(f=>[f.name,f.type])),view:new Map(contract.views.map(v=>[v.name,v.type]))};
  // A user may explicitly demand a non-presented value. Prefer an
  // exact pinned range over a whole snapshot for collection accesses.
  // Never silently join values from different committed revisions.
  function read(binding,path=[]){
    if(!Array.isArray(path))throw new Error("Invalid native presentation value path");
    if(!sparse||binding.startsWith("item."))return replica.value(binding,path);
    const [scope,key]=binding.split("."),type=types[scope]?.get(key);
    if(type===undefined||plan.fields[scope].has(key))return replica.value(binding,path);
    const base=replica.identity();
    function range(start,count){
      const reply=app.demand({...base,ranges:[{binding,start,count}]});
      if(reply.revision!==base.expectedRevision||reply.stateHash!==base.expectedStateHash||
        reply.contractHash!==base.contractHash||reply.ranges?.length!==1||reply.ranges[0].binding!==binding)
        throw new Error("Native presentation value revision mismatch");
      return reply.ranges[0];
    }
    let value,t=type,parts=path;
    const element=nativeSequenceElementType(type);
    if(element){
      if(path.length){
        const at=path[0];
        if(!Number.isSafeInteger(at)||at<0)return;
        const length=range(0,0).length;
        if(at>=length)return;
        value=range(at,1).values[0];t=element;parts=path.slice(1);
      }else{
        const length=range(0,0).length;
        return immutableNativeWire(range(0,length).values);
      }
    }else{
      const snapshot=app.snapshot();
      if(snapshot.revision!==base.expectedRevision||snapshot.stateHash!==base.expectedStateHash)
        throw new Error("Stale native presentation value; refresh the session");
      value=(scope==="state"?snapshot.state:snapshot.views)?.[key];
    }
    for(const part of parts){
      if(value===undefined)return;
      const element=nativeSequenceElementType(t),fields=nativeRecordFields(t);
      if(element&&Number.isSafeInteger(part)&&part>=0&&part<value.length){value=value[part];t=element;}
      else if(fields&&fields.some(f=>f.name===part)){value=value[part];t=fields.find(f=>f.name===part).type;}
      else if(nativeChoiceCases(t)&&part==="value"){t=nativeCaseType(t,value.tag);value=value.value;}
      else if(nativeChoiceCases(t)&&part==="tag"){value=value.tag;t="text";}
      else return;
    }
    return immutableNativeWire(value);
  }
  const operations=new Map(contract.operations.map(o=>[o.name,o]));
  const actions=new Map(),nodes=new Map();
  function visit(node,ancestors){
    const conditions=node.when===undefined?ancestors:[...ancestors,node.when];
    nodes.set(node.id,{node,conditions});
    if(node.kind==="action")actions.set(node.id,{node,operation:operations.get(node.operation),conditions});
    if(node.kind==="repeat"){
      const projection=node.viewport?createNativeDemandProjection(node,{sparse}):createNativeKeyedProjection(node),group={projection,conditions,node};
      collections.set(node.id,group);
      if(node.viewport){
        group.size=windowSize(node);
        group.start=0;
        if(sparse)projection.replaceWindow(initialWindows.get(node.id),{reset:true});
        else projection.replace(replica.value(node.binding));
        projection.demand(0,Math.min(group.size,projection.index.count()));
      }else projection.reconcile(replica.value(node.binding));
      for(const instance of projection.instances())for(const child of instance.children)visit(child,conditions);
    }else for(const child of node.children??[])visit(child,conditions);
  }
  for(const node of contract.presentation.children)visit(node,[]);
  const visible=conditions=>conditions.every(binding=>replica.value(binding)===true);
  const proven=new Set(contract.optimization.provenOperations);
  function describeInstance(instance){return {...instance,slots:nativeOccurrenceSlots(instance,replica.value)};}
  function remove(node){
    nodes.delete(node.id);actions.delete(node.id);
    for(const child of node.children??[])remove(child);
  }
  const windowInfo=g=>({start:g.start,size:g.size,count:g.projection.index.count()});
  function changeGroup(id,group,old,change,retired=[]){
    const {projection,conditions}=group;
    for(const key of change.removed)for(const child of old.get(key).children)remove(child);
    for(const key of change.added)for(const child of projection.get(key).children)visit(child,conditions);
    return {id,keys:change.keys,removed:change.removed,placements:change.placements,
      added:change.added.map(key=>describeInstance(projection.get(key))),
      ...(group.node.viewport?{window:windowInfo(group),retired}:{})};
  }
  function pinnedWindow(id,start,count,track=[]){
    const base=replica.identity(),reply=app.demand({...base,windows:[{id,start,count,track}]});
    if(reply.revision!==base.expectedRevision||reply.stateHash!==base.expectedStateHash)
      throw new Error("Native collection window revision mismatch");
    return checkedNativeDemandWindows(reply,contract,[id]).get(id);
  }
  function windowRequests(){
    return [...collections.values()].filter(g=>g.node.viewport).map(g=>{
      const anchor=g.projection.index.at(g.start);
      return {id:g.node.id,start:g.start,count:g.size,track:g.projection.keys(),
        ...(anchor===undefined?{}:{anchor:{key:anchor,offset:0}})};
    });
  }
  function demandWindow(id,start){
    const group=collections.get(id);
    if(!group?.node.viewport||!Number.isSafeInteger(start)||start<0)throw new Error("Invalid collection window");
    const {projection}=group,index=projection.index;
    const old=new Map(projection.instances().map(i=>[i.key,i]));
    const nextStart=Math.min(start,Math.max(0,index.count()-group.size));
    if(sparse)projection.replaceWindow(pinnedWindow(id,nextStart,group.size,projection.keys()));
    group.start=nextStart;
    return changeGroup(id,group,old,projection.demand(group.start,Math.min(index.count(),group.start+group.size)));
  }
  function updateCollections(updates){
    const changes=[];
    for(const {id,slot,value} of updates){
      if(slot!=="items")continue;
      const group=collections.get(id),{projection}=group,old=new Map(projection.instances().map(i=>[i.key,i]));
      let change,retired=[];
      if(group.node.viewport){
        const key=projection.index.at(group.start);
        ({retired}=projection.replace(value));
        group.start=Math.min(projection.index.indexOf(key)??group.start,Math.max(0,projection.index.count()-group.size));
        change=projection.demand(group.start,Math.min(projection.index.count(),group.start+group.size));
      }else change=projection.reconcile(value);
      changes.push(changeGroup(id,group,old,change,retired));
    }
    return changes;
  }
  function replaceDemand(snapshot){
    const windows=checkedNativeDemandWindows(snapshot,contract),base=replica.identity(),
      changedRevision=snapshot.revision!==base.expectedRevision||snapshot.stateHash!==base.expectedStateHash;
    // Validate and clamp all windows before publishing a new replica.
    // A retained anchor near a shortened tail needs a preceding range.
    for(const [id,w] of windows){
      const group=collections.get(id),start=Math.min(w.start,Math.max(0,w.length-group.size));
      if(start!==w.start){
        const reply=app.demand({contractHash:contract.contractHash,expectedRevision:snapshot.revision,
          expectedStateHash:snapshot.stateHash,windows:[{id,start,count:group.size,track:group.projection.keys()}]});
        if(reply.revision!==snapshot.revision||reply.stateHash!==snapshot.stateHash)throw new Error("Native collection window revision mismatch");
        windows.set(id,checkedNativeDemandWindows(reply,contract,[id]).get(id));
      }
    }
    const updates=replica.replace(snapshot),changes=updateCollections(updates);
    for(const [id,w] of windows){
      const group=collections.get(id),{projection}=group,old=new Map(projection.instances().map(i=>[i.key,i])),
        previousCount=projection.index.count(),previousStart=group.start;
      const {retired}=projection.replaceWindow(w,{reset:changedRevision});
      group.start=w.start;
      const change=projection.demand(group.start,Math.min(w.length,group.start+group.size));
      if(change.removed.length||change.added.length||change.placements.length||retired.length||
        previousCount!==w.length||previousStart!==group.start)changes.push(changeGroup(id,group,old,change,retired));
    }
    return {updates,collections:changes};
  }
  // Virtual membership arrays stay host-side. The native transport sends
  // just materialized instances, ordered window metadata and ordinary slots.
  function rendererUpdates(updates){
    return updates.filter(u=>!(u.slot==="items"&&collections.get(u.id)?.node.viewport)&&
      (u.slot==="items"||nodes.has(u.id)));
  }
  return Object.freeze({
    revision:replica.revision,
    value:read,
    collectionInstances:id=>collections.get(id)?.projection.instances()??[],
    collectionWindow:id=>collections.get(id)?.node.viewport?windowInfo(collections.get(id)):undefined,
    demandWindow,
    visible:id=>nodes.has(id)&&visible(nodes.get(id).conditions),
    actionVisible:id=>actions.has(id)&&visible(actions.get(id).conditions),
    describe(){
      return {presentation:contract.presentation,revision:replica.revision(),contractHash:contract.contractHash,
        operations:contract.operations.map(o=>({name:o.name,parameters:o.parameters,proven:proven.has(o.name)})),
        slots:contract.presentation.bindings.flatMap(({binding,targets})=>targets.filter(t=>!t.repeat&&!(t.slot==="items"&&collections.get(t.id)?.node.viewport)).map(target=>({...target,value:replica.value(binding)}))),
        ...(collections.size?{collections:[...collections].map(([id,g])=>({id,instances:g.projection.instances().map(describeInstance),...(g.node.viewport?{window:windowInfo(g)}:{})}))}:{})};
    },
    refresh(){
      const result=sparse?replaceDemand(app.demand({contractHash:contract.contractHash,presentation:true,windows:windowRequests()})):
        (()=>{const updates=replica.replace(app.snapshot());return {updates,collections:updateCollections(updates)};})();
      return {revision:replica.revision(),updates:rendererUpdates(result.updates),collections:result.collections};
    },
    invoke(mode,id,args){
      if(!["preview","apply"].includes(mode))throw new Error("Unknown presentation operation mode");
      const action=actions.get(id);
      if(!action||!visible(action.conditions))throw new Error("Unknown or currently hidden action "+String(id));
      const request=replica.request(action.operation.name,nativeBoundArguments(action.node,args,replica.value),mode);
      if(sparse)Object.assign(request,{response:"presentation",windows:windowRequests()});
      const result=app.invoke(mode,request);
      let updates=[],collections=[];
      if(mode==="apply"&&result.status==="applied"){
        if(sparse){
          if(result.baseRevision!==request.expectedRevision||result.baseStateHash!==request.expectedStateHash||
            result.revision!==request.expectedRevision+1||result.snapshot?.revision!==result.revision||result.snapshot.stateHash!==result.stateHash)
            throw new Error("Native presentation response base mismatch");
          ({updates,collections}=replaceDemand(result.snapshot));
        }else{updates=replica.applyDelta(result);collections=updateCollections(updates);}
      }
      const preview=mode==="preview"&&result.status==="ok"?
        replica.previewPatch(Object.fromEntries(result.changed.filter(c=>Object.hasOwn(c,"after")).map(c=>[c.field,c.after])),result.viewChanges??{}):[];
      return {result,updates:rendererUpdates(updates),preview:rendererUpdates(preview),collections,revision:replica.revision()};
    }
  });
}
