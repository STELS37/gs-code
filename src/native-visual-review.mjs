// Isolated, executable review variants of one semantic application.
// The reviewer never edits a deployed model or weakens a required relation.
import {parseNativeStateSource} from "./native-language.mjs";
import {compileNativeApplicationModel} from "./native-projection.mjs";
import {hashObject} from "./snapshot.mjs";
import {nativeItemValue,nativeCollectionKeys,materializeNativeOccurrence} from "./native-keyed-presentation.mjs";

const fail=m=>{throw new Error("GS visual review "+m);};
const order=(a,b)=>a<b?-1:a>b?1:0;
export function findNativeVisualOccurrence(nodes,id){
  for(const n of nodes){
    if(n.id===id)return n;
    if(n.kind!=="scene"&&n.children){const result=findNativeVisualOccurrence(n.children,id);if(result)return result;}
  }
}
export function nativeVisualSource(model){
  return typeof model==="string"?(model.trimStart().startsWith("{")?JSON.parse(model):parseNativeStateSource(model,{withViews:true})):structuredClone(model);
}
export function nativeVisualSemanticIdentity(p,compositionId){
  const copy=structuredClone(p);
  delete copy.presentationHash;
  const target=findNativeVisualOccurrence(copy.children,compositionId);
  if(target?.kind!=="compose")fail("unknown composition "+compositionId);
  delete target.composition;
  return hashObject(copy);
}
export function prepareNativeVisualReview(model,compositionId,{alternatives=true}={}){
  const source=nativeVisualSource(model),original=compileNativeApplicationModel(source);
  const raw=findNativeVisualOccurrence(source.presentation?.children??[],compositionId),compiled=findNativeVisualOccurrence(original.presentation.children,compositionId);
  if(raw?.kind!=="compose"||compiled?.kind!=="compose")fail("unknown composition "+compositionId);
  const semanticHash=nativeVisualSemanticIdentity(original.presentation,compositionId);
  const variants=[];
  for(const layout of alternatives?compiled.composition.layouts:[]){
    const declaration=raw.arrangements?.find(a=>a.minWidth===layout.minWidth)??{minWidth:layout.minWidth,relations:[]};
    const variantsForWidth=[...(layout.synthesis?.candidates??[]),{id:"",score:"0",preferences:[],horizontalPlan:0,verticalPlan:0}];
    for(const candidate of variantsForWidth){
      const model=structuredClone(source),target=findNativeVisualOccurrence(model.presentation.children,compositionId);
      const selected=new Set(candidate.preferences);
      const preferences=(declaration.preferences??[]).filter(p=>selected.has(p.id)).sort((a,b)=>a.weight-b.weight||order(a.id,b.id));
      if(preferences.length!==selected.size)fail("missing preference provenance");
      target.arrangements=[{minWidth:layout.minWidth,relations:[...declaration.relations,...preferences.flatMap(p=>p.relations)]}];
      const isolated=compileNativeApplicationModel(model),plan=findNativeVisualOccurrence(isolated.presentation.children,compositionId).composition.layouts[0];
      const h=candidate.horizontalPlan?layout.synthesis.horizontalPlans[candidate.horizontalPlan-1]:layout.horizontal;
      const v=candidate.verticalPlan?layout.synthesis.verticalPlans[candidate.verticalPlan-1]:layout.vertical;
      if(hashObject([plan.horizontal,plan.vertical])!==hashObject([h,v])||
        original.state.modelHash!==isolated.state.modelHash||hashObject(original.graph)!==hashObject(isolated.graph)||
        nativeVisualSemanticIdentity(isolated.presentation,compositionId)!==semanticHash)fail("isolated candidate changed semantic identity or equations");
      variants.push({id:layout.minWidth+":"+candidate.id,minWidth:layout.minWidth,
        score:candidate.score,preferences:[...candidate.preferences],model,
        presentationHash:isolated.presentation.presentationHash,
        planHash:hashObject([h,v])});
    }
  }
  return {schema:"gs-code/native-visual-review-plan-v1",compositionId,modelHash:original.state.modelHash,
    presentationHash:original.presentation.presentationHash,sourceHash:hashObject(source),semanticHash,
    searchComplete:compiled.composition.layouts.every(l=>l.synthesis?.complete!==false),variants};
}

// Expectations come from the typed application contract and snapshot,
// not from whichever elements the browser happened to render.
export function expectedNativeVisual(contract,snapshot,{windows=[]}={}){
  if(contract.modelHash!==snapshot.modelHash||contract.contractHash!==snapshot.contractHash)
    fail("snapshot does not match contract");
  const operations=new Map(contract.operations.map(o=>[o.name,o]));
  const value=b=>{
    const item=nativeItemValue(b);if(item!==undefined)return item;
    const [scope,key]=b.split(".");
    const values=scope==="state"?snapshot.state:snapshot.views;
    if(!values||!Object.hasOwn(values,key))fail("missing expected binding "+b);
    return values[key];
  };
  const nodes=[],demand=new Map(windows.map(w=>[w.id,w]));
  function walk(items,parentVisible,viewportId){
    for(const spec of items){
      const visible=parentVisible&&(spec.when===undefined||value(spec.when)===true);
      const item={id:spec.id,kind:spec.kind,label:spec.label,visible,...(spec.templateId?{templateId:spec.templateId}:{}),...(viewportId?{viewportId}:{})};
      if(spec.kind==="value"){const v=value(spec.binding);item.value=Array.isArray(v)?JSON.stringify(v):String(v);}
      if(spec.kind==="action"){
        item.operation=spec.operation;
        item.controls=[...operations.get(spec.operation).parameters.filter(p=>!Object.hasOwn(spec.bound??{},p.name)).map(p=>({key:"input:"+p.name,type:p.type==="bool"?"checkbox":"text",label:p.name+" ("+p.type+")"})),
          {key:"button:preview",type:"button",label:"Preview"},{key:"button:apply",type:"submit",label:"Apply"}];
      }
      nodes.push(item);
      if(spec.kind==="repeat"){
        let keys=nativeCollectionKeys(value(spec.binding));
        if(spec.viewport){
          const w=demand.get(spec.id);
          if(!w||w.count!==keys.length||!Number.isSafeInteger(w.start)||!Number.isSafeInteger(w.end)||
             w.start<0||w.end<w.start||w.end>keys.length||visible&&keys.length&&w.start===w.end)
            fail("invalid observed viewport demand "+spec.id);
          const selected=keys.slice(w.start,w.end);
          if(!Array.isArray(w.keys)||hashObject(w.keys)!==hashObject(selected))fail("viewport membership mismatch "+spec.id);
          item.window={start:w.start,end:w.end,count:w.count};keys=selected;
        }
        for(const key of keys)walk(materializeNativeOccurrence(spec,key).children,visible,spec.viewport?spec.id:viewportId);
      }else if(spec.kind!=="scene"&&spec.children)walk(spec.children,visible,viewportId);
    }
  }
  walk(contract.presentation.children,true);
  return nodes;
}

const positive=r=>r&&[r.x,r.y,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0;
// The observation is deliberately raw enough to permit independent
// re-evaluation. All findings are named, localizable witnesses, not a
// scalar "beauty" score or a claim of accessibility conformance.
export function assessNativeVisualObservation(expected,observation,{compositionId}={}){
  const findings=[],metrics={expectedVisible:0,observedVisible:0,controls:0,reachableControls:0,textSamples:0,obscuredTextSamples:0};
  const add=(code,id,detail={})=>findings.push({code,...(id===undefined?{}:{id}),...detail});
  const byId=new Map(),wanted=new Set(expected.map(n=>n.id));
  for(const node of observation.nodes){
    if(byId.has(node.id))add("duplicate-occurrence",node.id);
    else byId.set(node.id,node);
    if(!wanted.has(node.id))add("unexpected-occurrence",node.id);
  }
  if(!observation.stable)add("unstable-frame");
  if(observation.documentWidth>observation.viewport.width+1)add("horizontal-overflow",undefined,{pixels:observation.documentWidth-observation.viewport.width});
  if(compositionId!==undefined){
    const compositions=expected.filter(e=>(e.id===compositionId||e.templateId===compositionId)&&e.visible);
    if(!compositions.length)add("composition-not-visible",compositionId);
    for(const e of compositions){
      const composition=byId.get(e.id);
      if(composition?.arrangement==null||composition.arrangement==="unresolved")add("unresolved-composition",e.id);
    }
  }
  for(const e of expected){
    if(e.visible)metrics.expectedVisible++;
    const n=byId.get(e.id);
    if(!n){add("missing-occurrence",e.id);continue;}
    if(n.visible)metrics.observedVisible++;
    if(e.visible!==n.visible){add("visibility-mismatch",e.id,{expected:e.visible,actual:n.visible});continue;}
    if(!e.visible)continue;
    if(!positive(n.rect))add("empty-region",e.id);
    if(n.label!==e.label)add("label-mismatch",e.id,{expected:e.label,actual:n.label});
    if(e.kind==="value"&&e.value!==n.value)add("value-mismatch",e.id,{expected:e.value,actual:n.value});
    if(e.kind==="action"&&e.operation!==n.operation)add("operation-mismatch",e.id,{expected:e.operation,actual:n.operation});
    if(n.slot&&positive(n.rect)){
      const r=n.rect,s=n.slot;
      if(r.x<s.x-1||r.x+r.width>s.x+s.width+1||r.y<s.y-1||r.y+r.height>s.y+s.height+1)
        add("occurrence-overflows-slot",e.id,{rect:r,slot:s});
    }
    if(e.label.trim()&&!(n.text??[]).some(t=>t.role==="label"))add("missing-label-text",e.id);
    if(e.kind==="value"&&e.value.trim()&&!(n.text??[]).some(t=>t.role==="value"))add("missing-value-text",e.id);
    for(const text of n.text??[]){
      if(e.viewportId&&text.viewportDeferred){metrics.viewportDeferredSamples=(metrics.viewportDeferredSamples??0)+1;continue;}
      metrics.textSamples++;
      if(!text.hit||text.clipped){
        metrics.obscuredTextSamples++;
        add(text.clipped?"text-clipped":"text-obscured",e.id,{text:text.text,rect:text.rect,blocker:text.blocker??null});
      }
    }
    const actual=new Map();
    for(const c of n.controls??[]){
      if(actual.has(c.key))add("duplicate-control",e.id,{control:c.key});
      actual.set(c.key,c);
    }
    for(const c of e.controls??[]){
      metrics.controls++;
      const a=actual.get(c.key);
      if(!a){add("missing-control",e.id,{control:c.key});continue;}
      actual.delete(c.key);
      const before=findings.length;
      if(a.label!==c.label||a.type!==c.type)add("control-semantics-mismatch",e.id,{control:c.key,expected:c,actual:{label:a.label,type:a.type}});
      if(!positive(a.rect)||a.disabled||a.tabIndex<0)add("control-not-focusable",e.id,{control:c.key,rect:a.rect,disabled:a.disabled,tabIndex:a.tabIndex});
      if(e.viewportId&&a.viewportDeferred){metrics.viewportDeferredSamples=(metrics.viewportDeferredSamples??0)+1;continue;}
      if(!a.hits?.length||a.hits.some(h=>!h.hit))add("control-obscured",e.id,{control:c.key,rect:a.rect,hits:a.hits??[]});
      if(findings.length===before)metrics.reachableControls++;
    }
    for(const key of actual.keys())add("unexpected-control",e.id,{control:key});
  }
  return {status:findings.length?"findings":"observed-pass",metrics,findings};
}

// Rank only observed, applicable candidates. Prefer an explicit higher
// arrangement, then authorial weight, among those without observed defects.
// This is a recommendation for the exact tested environment, not a
// production rewrite, aesthetic evaluation, or general validity proof.
export function recommendNativeVisualCandidate(results){
  const feasible=results.filter(r=>r.assessment.status==="observed-pass"&&r.stateUnchanged===true);
  feasible.sort((a,b)=>b.minWidth-a.minWidth||
    (BigInt(a.score)>BigInt(b.score)?-1:BigInt(a.score)<BigInt(b.score)?1:order(a.id,b.id)));
  return feasible.length?{id:feasible[0].id,score:feasible[0].score,scope:"observed-environment"}:null;
}
