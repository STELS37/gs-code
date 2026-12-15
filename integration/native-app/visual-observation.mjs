// This function is evaluated in the real Chromium document. It is kept
// outside the production renderer and has no access to the app's store.
export function observeNativeVisual(expected){
  const root=document.getElementById("presentation");
  if(!root)throw new Error("Presentation not mounted");
  const expectedById=new Map(expected.map(e=>[e.id,e]));
  const viewport={width:document.documentElement.clientWidth,height:window.innerHeight,scale:window.devicePixelRatio};
  const origin={x:window.scrollX,y:window.scrollY};
  const round=n=>Math.round(n*64)/64;
  const rect=r=>({x:round(r.x+window.scrollX),y:round(r.y+window.scrollY),width:round(r.width),height:round(r.height)});
  const box=e=>rect(e.getBoundingClientRect());
  const visible=e=>{
    if(!e.getClientRects().length)return false;
    for(let p=e;p;p=p.parentElement){
      const s=getComputedStyle(p);
      if(s.display==="none"||s.visibility==="hidden"||s.visibility==="collapse"||Number(s.opacity)===0)return false;
    }
    return true;
  };
  const elements=[...root.querySelectorAll("[data-node]")];
  function fingerprint(){
    return JSON.stringify(elements.map(e=>[e.dataset.node,visible(e),box(e),
      labelFor(e,expectedById.get(e.dataset.node)?.kind),
      e.querySelector(":scope > .value")?.textContent??null,
      e.tagName==="FORM"?[...e.querySelectorAll("input,button")].map(c=>[box(c),c.disabled,c.type,c.name,c.value,c.checked]):null]));
  }
  const before=fingerprint();
  function viewportDeferred(r,element){
    const p=element.closest(".virtual-viewport");
    if(!p)return false;
    const b=box(p),top=b.y+p.clientTop;
    return r.y<top-1||r.y+r.height>top+p.clientHeight+1;
  }
  function clipped(r,element){
    if(r.x<-1||r.x+r.width>viewport.width+1)return true;
    for(let p=element;p&&p!==document.body&&p!==document.documentElement;p=p.parentElement){
      const s=getComputedStyle(p),b=box(p);
      const x=p.clientLeft+b.x,y=p.clientTop+b.y;
      if(s.overflowX!=="visible"&&(r.x<x-1||r.x+r.width>x+p.clientWidth+1))return true;
      if(s.overflowY!=="visible"&&(r.y<y-1||r.y+r.height>y+p.clientHeight+1))return true;
    }
    return false;
  }
  function probe(r,owner,fx,fy){
    const x=r.x+r.width*fx,y=r.y+r.height*fy;
    // Scroll each sample into view vertically, but do not hide horizontal
    // overflow by moving the viewport sideways. Use actual browser hit testing.
    window.scrollTo({left:0,top:Math.max(0,y-viewport.height/2),behavior:"instant"});
    const px=x-window.scrollX,py=y-window.scrollY;
    const top=px>=0&&px<viewport.width&&py>=0&&py<viewport.height?document.elementFromPoint(px,py):null;
    return {hit:!!top&&(top===owner||owner.contains(top)),blocker:top?(top.closest("[data-node]")?.dataset.node??top.tagName.toLowerCase()):null};
  }
  function labelElement(e,kind){
    const selector=kind==="value"?":scope > .value-label":kind==="action"?":scope > h3":
      kind==="scene"?":scope > figcaption":kind==="text"?null:":scope > :is(h2,h3,h4,h5,h6)";
    return selector?e.querySelector(selector):e;
  }
  function labelFor(e,kind){return labelElement(e,kind)?.textContent??"";}
  function textSamples(e,kind){
    const label=labelElement(e,kind),value=e.querySelector(":scope > .value");
    const samples=[],walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);
    for(let n=walker.nextNode();n;n=walker.nextNode()){
      const p=n.parentElement;
      if(!n.data.trim()||!p||p.closest("[data-node]")!==e||p.closest("svg,canvas")||!visible(p))continue;
      const range=document.createRange();range.selectNodeContents(n);
      for(const client of range.getClientRects()){
        if(client.width<=0||client.height<=0)continue;
        const r=rect(client);
        // Range rectangles are viewport-relative at the time of capture;
        // compute all document rectangles before any scroll changes.
        samples.push({owner:p,role:label?.contains(p)?"label":value?.contains(p)?"value":"other",text:n.data.trim().slice(0,160),rect:r});
      }
    }
    return samples.map(({owner,role,text,rect:r})=>viewportDeferred(r,owner)?
      {role,text,rect:r,viewportDeferred:true}:{role,text,rect:r,clipped:clipped(r,owner),...probe(r,owner,.5,.5)});
  }
  const nodes=[];
  try{
    for(const e of elements){
      const id=e.dataset.node,kind=expectedById.get(id)?.kind,shown=visible(e);
      const entry={id,visible:shown,rect:box(e),label:labelFor(e,kind)};
      const slot=e.parentElement;
      if(slot?.dataset.occurrence===id)entry.slot=box(slot);
      if(kind==="compose"){
        const content=e.querySelector(":scope > .composition-content");
        entry.arrangement=content?.dataset.arrangement??null;
        entry.selection=content?.dataset.selection??null;
      }
      if(kind==="value")entry.value=e.querySelector(":scope > .value")?.textContent??null;
      if(kind==="action")entry.operation=e.dataset.operation??null;
      if(shown){
        entry.text=textSamples(e,kind);
        if(kind==="action"){
          entry.controls=[...e.querySelectorAll("input,button,select,textarea")].map(c=>{
            const r=box(c),key=c.tagName==="BUTTON"?"button:"+(c.dataset.mode??c.name):"input:"+c.name;
            const label=c.tagName==="BUTTON"?c.textContent.trim():[...c.labels??[]].map(l=>l.textContent.trim()).join(" ");
            const deferred=viewportDeferred(r,c);
            return {key,type:c.type,label,rect:r,disabled:c.disabled,tabIndex:c.tabIndex,
              ...(deferred?{viewportDeferred:true}:{}),
              hits:!deferred&&r.width>0&&r.height>0?[[.5,.5],[.25,.25],[.75,.25],[.25,.75],[.75,.75]].map(([x,y])=>probe(r,c,x,y)):[]};
          });
        }
      }
      nodes.push(entry);
    }
  }finally{window.scrollTo({left:origin.x,top:origin.y,behavior:"instant"});}
  return {viewport,documentWidth:document.documentElement.scrollWidth,documentHeight:document.documentElement.scrollHeight,
    stable:elements.every(e=>e.isConnected)&&root.querySelectorAll("[data-node]").length===elements.length&&before===fingerprint(),nodes};
}
