// Browser target for the portable GS presentation graph. Business semantics
// and argument types are supplied by the application contract.
import {createNativeAppReplica} from "/app-client.mjs";
import {createNativeKeyedProjection,nativeBoundArguments} from "/native-keyed-presentation.mjs";
import {createNativeGridLayout,layoutKernelHash} from "/native-layout.mjs";
import {resolveNativeComposition} from "/native-visual-composition.mjs";
import {createNativeVectorShape,vectorKernelHash} from "/native-vector.mjs";
import {createNativeMotion,createNativeMotionIndex,motionKernelHash} from "/native-motion.mjs";
import {createNativeAffineShape,affineSlots,affineKernelHash} from "/native-affine.mjs";
import {createNativeRasterScene,rasterKernelHash,curveKernelHash,pathKernelHash,needsNativeRasterScene} from "/native-raster-scene.mjs";
import {materialKernelHash} from "/native-material.mjs";
import {planNativeRasterResolution,interactiveRasterMemoryBudget} from "/native-raster-resolution.mjs";
const $=id=>document.getElementById(id);
let contract,replica,busy=false,ready=false;
const targets=new Map(),grids=new Map(),parents=new Map(),byContent=new Map();
const compositions=new Map(),compositionByContent=new Map(),compositionByChild=new Map();
const collections=new Map();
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
function reconcileCollection(group,values){
  const active=document.activeElement,selection=active?.selectionStart==null?null:[active.selectionStart,active.selectionEnd,active.selectionDirection];
  const change=group.projection.reconcile(values);
  for(const key of change.removed){
    const item=group.rows.get(key);disposeOccurrence(item.instance);item.root.remove();group.rows.delete(key);
  }
  for(const key of change.added){
    const instance=group.projection.get(key),root=node("div",undefined,"collection-item");
    root.dataset.key=key;
    for(const child of instance.children)root.append(group.render(child));
    group.rows.set(key,{instance,root});
  }
  for(const {key,before,kind} of change.placements){
    const root=group.rows.get(key).root,anchor=before===null?null:group.rows.get(before).root;
    if(kind==="move"&&typeof group.content.moveBefore==="function"&&root.isConnected&&group.content.isConnected)group.content.moveBefore(root,anchor);
    else group.content.insertBefore(root,anchor);
  }
  if(active?.isConnected&&group.content.contains(active)&&document.activeElement!==active){
    active.focus({preventScroll:true});if(selection)active.setSelectionRange(...selection);
  }
  for(const key of change.added)observeOccurrence(group.rows.get(key).instance);
  group.content.dataset.count=String(change.keys.length);
  scheduleMotion();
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
  const dirty=new Set(),dirtyCompositions=new Set(),shapes=new Set(),rasterUpdates=new Map();
  for(const {id,slot,value} of updates)if(slot==="items")reconcileCollection(collections.get(id),value);
  for(const {id,slot,value} of updates){
    if(slot==="items")continue;
    const target=targets.get(id);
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
  }
  for(const grid of dirty)reflow(grid);
  for(const composition of dirtyCompositions)reflowComposition(composition);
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
  try{
    const payload=replica.request(operation.name,args,mode);
    const {httpStatus,body}=await fetchJSON("/api/"+mode,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    if(httpStatus===200&&mode==="apply"&&body.status==="applied"){
      updateSlots(replica.applyDelta(body));revisionView();
    }
    if(httpStatus===409)ready=false;
    report(httpStatus===409?"State or model changed. Refresh before retrying.":
      httpStatus===422?"Operation rejected; saved state unchanged.":
      httpStatus===200?(mode==="preview"?"Preview only; saved state unchanged.":"Applied successfully."):"Request rejected.",body);
  }catch(e){ready=false;error(e);}finally{setBusy(false);}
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
      const group={projection:createNativeKeyedProjection(spec),content,rows:new Map(),render:child=>render(child,level+1)};
      collections.set(spec.id,group);reconcileCollection(group,replica.value(spec.binding));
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
  reconcileDensity();
}
async function refresh(){
  if(busy)return;
  setBusy(true);
  try{
    const [nextContract,next]=await Promise.all([fetchJSON("/api/contract"),fetchJSON("/api/state")]).then(results=>results.map(required));
    if(next.modelHash!==nextContract.modelHash||next.contractHash!==nextContract.contractHash)
      throw new Error("Model changed during refresh");
    const rebuild=contract?.contractHash!==nextContract.contractHash;
    if(rebuild){
      const nextReplica=createNativeAppReplica(nextContract,next);
      contract=nextContract;replica=nextReplica;
      try{buildPresentation();}catch(error){contract=undefined;throw error;}
    }else updateSlots(replica.replace(next));
    ready=true;revisionView();
    report("Application loaded",{contractHash:contract.contractHash,revision:replica.revision()});
  }catch(e){ready=false;error(e);}finally{setBusy(false);}
}
$("refresh").addEventListener("click",()=>void refresh());
void refresh();
