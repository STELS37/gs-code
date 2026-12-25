import path from "node:path";
import { hashObject } from "./snapshot.mjs";
import { openNativeJournal, NativeJournalConflict } from "./native-journal.mjs";
import { defaultEvolutionDirectory } from "./mcp-stdio.mjs";
import { compileNativeApplicationModel } from "./native-projection.mjs";
import { parseNativeStateSource } from "./native-language.mjs";
import { nativeItemValue, nativeCollectionKeys, materializeNativeOccurrence } from "./native-http.mjs";
// Portable visual transformation hypotheses and compact local evidence.
// Names and application data do not enter the recipe. Reuse always
// compiles against the current source and requires a new rendered trial.
const schema="gs-code/native-visual-recipe-v1",receiptSchema="gs-code/native-visual-evidence-v1";
const snapshotSchema="gs-code/native-visual-knowledge-snapshot-v1";
const identity=hashObject(["gs-code/native-visual-knowledge-v1",schema,receiptSchema]);
const hash=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const order=(a,b)=>a<b?-1:a>b?1:0;
const fail=m=>{throw new Error("GS visual knowledge "+m);};
const roles=["role0","role1"];
const anchors=new Set(["left","right","width","center","top","bottom","height","middle","natural"]);
function exact(o,keys){return o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));}
function transform(e,names){
  if(e?.op==="var"&&e.type==="int"&&exact(e,["op","type","name"])){
    if(e.name==="frame.width")return {...e};
    const [id,key,...rest]=e.name.split(".");
    if(rest.length||!names.has(id)||!anchors.has(key))fail("recipe references an unrelated anchor");
    return {...e,name:names.get(id)+"."+key};
  }
  if(e?.op==="literal"&&e.type==="int"&&exact(e,["op","type","value"])&&typeof e.value==="string"&&/^(0|-?[1-9][0-9]*)$/.test(e.value))return {...e};
  const operators={eq:2,gte:2,lte:2,add:2,sub:2,mul:2,neg:1};
  if(!e||!Object.hasOwn(operators,e.op)||!exact(e,["op","type","args"])||!Array.isArray(e.args)||e.args.length!==operators[e.op]||
    e.type!==(["eq","gte","lte"].includes(e.op)?"bool":"int"))fail("invalid recipe expression");
  return {...e,args:e.args.map(a=>transform(a,names))};
}
const mapping=pair=>new Map(pair.map((id,i)=>[id,roles[i]]));
const inverse=pair=>new Map(roles.map((id,i)=>[id,pair[i]]));
const canonicalRelation=r=>r.op==="eq"?{...r,args:[...r.args].sort((a,b)=>order(hashObject(a),hashObject(b)))}:r;
const canonicalRelations=rs=>rs.map(canonicalRelation).sort((a,b)=>order(hashObject(a),hashObject(b)));
function family(site,gap){
  return {gap,kinds:site.kinds,trigger:canonicalRelation(transform(site.bundle.relations[site.index],mapping(site.collision.pair)))};
}
const familyId=r=>hashObject([r.gap,r.kinds,r.trigger]);
function delta(before,after){
  const consume=(a,b)=>{
    const remaining=new Map();
    for(const r of b){const k=hashObject(r);remaining.set(k,(remaining.get(k)??0)+1);}
    return a.filter(r=>{const k=hashObject(r),n=remaining.get(k)??0;if(!n)return true;remaining.set(k,n-1);return false;});
  };
  return {removed:consume(before,after),added:consume(after,before)};
}
function validateRecipe(r){
  if(!exact(r,["schema","gap","kinds","trigger","remove","add"])||r.schema!==schema||!natural(r.gap)||
    !Array.isArray(r.kinds)||r.kinds.length!==2||r.kinds.some(k=>typeof k!=="string")||
    !Array.isArray(r.remove)||!Array.isArray(r.add)||(!r.remove.length&&!r.add.length))fail("invalid recipe");
  const names=mapping(roles),trigger=canonicalRelation(transform(r.trigger,names));
  if(trigger.op!=="eq"||hashObject(trigger)!==hashObject(r.trigger))fail("invalid recipe trigger");
  for(const list of [r.remove,r.add]){
    const normalized=canonicalRelations(list.map(e=>transform(e,names)));
    if(normalized.some(e=>e.type!=="bool")||hashObject(normalized)!==hashObject(list))fail("noncanonical recipe relations");
  }
  return hashObject(r);
}
function validateEvidence(e){
  if(!exact(e,["schema","recipe","subject","before","after","result","removed","added","clean","cases","active"])||e.schema!==receiptSchema||
    ![e.recipe,e.subject,e.before,e.after].every(hash)||!["improved","regressed","unchanged"].includes(e.result)||
    ![e.removed,e.added,e.clean,e.cases,e.active].every(natural)||!e.cases||e.clean>e.cases||e.active>e.cases||
    (e.result==="improved")!==(e.removed>0&&e.added===0)||(e.result==="regressed")!==(e.added>0))fail("invalid visual evidence");
  return e;
}
function evidenceFor(before,after,revision,recipe,edit){
  const comparison=compareNativeVisualRevisions(before,after,revision);
  const cases=before.cases.map(c=>hashObject([c.width,c.height,c.density,c.theme,c.trials[0].stateHash,c.trials[0].renderer]));
  const subject=hashObject([before.sourceHash,before.modelHash,before.environment,[...new Set(cases)].sort(order)]);
  return validateEvidence({schema:receiptSchema,recipe:validateRecipe(recipe),subject,before:before.identity,after:after.identity,
    result:comparison.status==="observed-improvement"?"improved":comparison.status==="observed-regression"?"regressed":"unchanged",
    removed:comparison.removedFindings,added:comparison.newFindings,clean:comparison.cleanCases,cases:comparison.cases.length,
    active:comparison.cases.filter(c=>c.removed>0&&c.activeEdits.includes(edit.id)&&c.arrangement===String(edit.minWidth)).length});
}
// Derive the actual addressed transformation from the original model,
// then bind every observation (positive or negative) to that recipe.
function trialRecipes(model,before,trial){
  if(trial.proposal.edits.length!==1)return null;
  const edit=trial.proposal.edits[0],search=nativeVisualRepairSites(model,before);
  const revision=applyNativeVisualProposal(model,trial.proposal);
  if(revision.sourceHash!==trial.revision.sourceHash||revision.proposalHash!==trial.id)fail("revision provenance mismatch");
  const comparison=compareNativeVisualRevisions(before,trial.review,revision),recipes=[];
  if(!edit.replacement)return {edit,revision,comparison,recipes};
  for(const site of search.sites){
    if(site.bundle.id!==edit.id||site.collision.arrangement.minWidth!==edit.minWidth||site.bundle.weight!==edit.replacement.weight)continue;
    const d=delta(site.bundle.relations,edit.replacement.relations),names=mapping(site.collision.pair);
    if(!d.removed.length&&!d.added.length)continue;
    try{
      const recipe={schema,...family(site,search.gap),remove:canonicalRelations(d.removed.map(r=>transform(r,names))),
        add:canonicalRelations(d.added.map(r=>transform(r,names)))};
      validateRecipe(recipe);recipes.push(recipe);
    }catch{continue;}
  }
  return {edit,revision,comparison,recipes};
}
// A useful donor must actually use the edited preference in a repaired
// case; a clean fallback alone does not establish the intended repair.
export function learnNativeVisualRecipe(model,before,trial){
  const data=trialRecipes(model,before,trial);
  if(!data)return null;
  const {edit,revision,comparison,recipes}=data;
  if(comparison.status!=="observed-improvement"||
    !comparison.cases.some(c=>c.removed>0&&c.activeEdits.includes(edit.id)&&c.arrangement===String(edit.minWidth))||!recipes.length)return null;
  const recipe=recipes[0];
  return {recipe,evidence:evidenceFor(before,trial.review,revision,recipe,edit)};
}
export function observeNativeVisualRecipe(model,before,trial,recipe){
  const data=trialRecipes(model,before,trial),id=validateRecipe(recipe);
  if(!data||!data.recipes.some(r=>hashObject(r)===id))fail("observed trial does not instantiate recipe");
  return {recipe,evidence:evidenceFor(before,trial.review,data.revision,recipe,data.edit)};
}
const metrics=e=>[e.result,e.removed,e.added,e.clean,e.cases,e.active];
// Reuse the same CAS journal, compaction and retirement facilities as
// the rest of GS. Only normalized recipes and compact receipt references
// are persisted, never models, screenshots, labels or raw state.
export function openNativeVisualKnowledge(directory){
  const journal=openNativeJournal(directory,{kind:"visual-knowledge",identity,initial:{schema},autoCompact:true,retainedPrefixSchema:snapshotSchema});
  journal.takeGenesisPayload();
  let head=journal.genesis,retentionHead;
  const entries=new Map(),families=new Map();
  function index(recipe,evidence){
    const id=validateRecipe(recipe);validateEvidence(evidence);
    if(id!==evidence.recipe)fail("receipt recipe mismatch");
    let entry=entries.get(id);
    if(!entry){
      entries.set(id,entry={recipe,subjects:new Map()});
      const key=familyId(recipe);
      if(!families.has(key))families.set(key,new Set());
      families.get(key).add(id);
    }
    entry.subjects.set(evidence.subject,evidence);
  }
  function ingest(entry){
    const p=entry.payload;
    if(p.schema===snapshotSchema){
      entries.clear();families.clear();
      for(const record of p.records)for(const e of record.evidence)index(record.recipe,e);
      retentionHead=journal.cursor(entry);
    }else{
      if(!exact(p,["recipe","evidence"]))fail("invalid knowledge record");
      index(p.recipe,p.evidence);
    }
    head=journal.cursor(entry);
  }
  function refresh(){
    let changed=false;
    for(;;){
      if(journal.checkpointRevision()>(retentionHead?.revision??0)){
        const base=journal.latestCheckpoint();
        if(!base)fail("missing retention anchor");
        ingest(base.entry);changed=true;
      }
      for(let e=journal.next(head);e;e=journal.next(head)){ingest(e);changed=true;}
      if(journal.checkpointRevision()>(retentionHead?.revision??0))continue;
      break;
    }
    if(changed)journal.sync();
  }
  function record(input){
    if(!exact(input,["recipe","evidence"]))fail("invalid knowledge record");
    input=structuredClone(input);
    const id=validateRecipe(input.recipe),e=validateEvidence(input.evidence);
    if(id!==e.recipe)fail("receipt recipe mismatch");
    for(let attempt=0;attempt<16;attempt++){
      refresh();
      const old=entries.get(id)?.subjects.get(e.subject);
      if(old&&hashObject(metrics(old))===hashObject(metrics(e)))return {status:"reused",id,revision:head.revision};
      try{const next=journal.append(head,input);ingest(next);return {status:"stored",id,revision:head.revision};}
      catch(error){if(!(error instanceof NativeJournalConflict))throw error;}
    }
    fail("concurrent evidence update requires retry");
  }
  function lookup(key){
    refresh();
    return [...families.get(key)??[]].map(id=>{
      const entry=entries.get(id),evidence=[...entry.subjects.values()];
      return {id,recipe:structuredClone(entry.recipe),support:evidence.filter(e=>e.result==="improved"&&e.active>0).length,
        regressions:evidence.filter(e=>e.result==="regressed").length,unchanged:evidence.filter(e=>e.result==="unchanged").length,
        evidence:evidence.map(e=>({subject:e.subject,before:e.before,after:e.after,result:e.result}))};
    }).sort((a,b)=>a.regressions-b.regressions||b.support-a.support||a.recipe.remove.length-b.recipe.remove.length||order(a.id,b.id));
  }
  function forget(id){
    if(!hash(id))fail("invalid recipe identity");
    for(let attempt=0;attempt<16;attempt++){
      refresh();
      if(!entries.has(id)){
        // Resume retirement if the snapshot was published before a crash.
        const retired=retentionHead?journal.retirePrefix(retentionHead):undefined;
        return {status:"absent",id,revision:head.revision,...(retired?{retired}:{})};
      }
      const records=[...entries].filter(([key])=>key!==id).sort(([a],[b])=>order(a,b)).map(([,e])=>
        ({recipe:e.recipe,evidence:[...e.subjects.values()].sort((a,b)=>order(a.subject,b.subject))}));
      let entry;
      try{entry=journal.append(head,{schema:snapshotSchema,records});}
      catch(error){if(error instanceof NativeJournalConflict)continue;throw error;}
      ingest(entry);
      const retired=journal.retirePrefix(retentionHead);
      return {status:"forgotten",id,revision:head.revision,retired};
    }
    fail("concurrent knowledge retirement requires retry");
  }
  refresh();
  return Object.freeze({record,lookup,forget,describe(){
    refresh();return {schema,revision:head.revision,recipes:entries.size,families:families.size,
      receipts:[...entries.values()].reduce((n,e)=>n+e.subjects.size,0),...journal.storage(head.revision)};
  }});
}
export function configuredNativeVisualKnowledge(directory=defaultEvolutionDirectory()){
  let store;
  const open=()=>store??=openNativeVisualKnowledge(path.join(directory,"visual-knowledge"));
  return {lookup:key=>open().lookup(key),record:input=>open().record(input),forget:id=>open().forget(id),describe:()=>open().describe()};
}
export function suggestNativeVisualRecipes(model,before,knowledge,{budget=16}={}){
  if(!natural(budget))fail("invalid learned search budget");
  const search=nativeVisualRepairSites(model,before),proposals=[],seen=new Set(),lookups=new Map(),rejections=[],leads=[];
  for(const site of search.sites){
    const key=familyId(family(site,search.gap));
    if(!lookups.has(key))lookups.set(key,budget?knowledge.lookup(key):[]);
    for(const donor of lookups.get(key))if(donor.support)leads.push({site,donor});
  }
  leads.sort((a,b)=>a.donor.regressions-b.donor.regressions||b.donor.support-a.donor.support||
    a.donor.recipe.remove.length-b.donor.recipe.remove.length||order(a.donor.id,b.donor.id));
  let attempted=0,truncated=false;
  for(const {site,donor} of leads){
    const pair=site.collision.pair,names=mapping(pair),restore=inverse(pair);
    // Remove only the multiset of matched normalized old relations;
    // every other target relation is preserved, including other roles.
    const remove=new Map();
    for(const r of donor.recipe.remove){const k=hashObject(r);remove.set(k,(remove.get(k)??0)+1);}
    const relations=site.bundle.relations.filter(r=>{
      let k;try{k=hashObject(canonicalRelation(transform(r,names)));}catch{return true;}
      const n=remove.get(k)??0;if(!n)return true;
      remove.set(k,n-1);return false;
    });
    if([...remove.values()].some(n=>n))continue;
    relations.push(...donor.recipe.add.map(r=>transform(r,restore)));
    const proposal={schema:"gs-code/native-visual-proposal-v1",compositionId:before.compositionId,
      baseSourceHash:search.sourceHash,basePresentationHash:search.presentationHash,
      edits:[{minWidth:site.collision.arrangement.minWidth,id:site.bundle.id,expectedHash:hashObject(site.bundle),
        replacement:{...site.bundle,relations}}]};
    const id=hashObject(proposal);
    if(seen.has(id))continue;seen.add(id);
    if(attempted>=budget){truncated=true;break;}
    attempted++;
    try{
      const revision=applyNativeVisualProposal(model,proposal);
      if(revision.presentationHash===before.presentationHash)continue;
      proposals.push({id,kind:"learned-recipe",proposal,revision,
        knowledge:{recipe:donor.recipe,id:donor.id,support:donor.support,regressions:donor.regressions,evidence:donor.evidence}});
    }catch(error){rejections.push({id,recipe:donor.id,reason:String(error?.message??error)});}
  }
  return {proposals,rejections,families:lookups.size,collisions:search.collisions,attempted,truncated};
}

// --- Merged from src/native-visual-revision.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R14) ---
// Addressed semantic proposals and counterexample-guided visual repair.
// Only the authored preference layer is changed by this experiment;
// ordinary GS editing can still express arbitrary application changes.
const _r14_0_fail=m=>{throw new Error("GS visual revision "+m);};
const _r14_0_order=(a,b)=>a<b?-1:a>b?1:0;
const own=(o,k)=>Object.hasOwn(o,k);
function shape(o,keys){
  if(!o||typeof o!=="object"||Array.isArray(o)||Object.keys(o).length!==keys.length||keys.some(k=>!own(o,k)))_r14_0_fail("invalid proposal declaration");
}
const _r14_0_identity=x=>hashObject(x);
function context(model,compositionId){
  const source=nativeVisualSource(model),compiled=compileNativeApplicationModel(source);
  const raw=findNativeVisualOccurrence(source.presentation?.children??[],compositionId);
  const node=findNativeVisualOccurrence(compiled.presentation.children,compositionId);
  if(raw?.kind!=="compose"||node?.kind!=="compose")_r14_0_fail("unknown composition "+compositionId);
  return {source,compiled,raw,node,sourceHash:_r14_0_identity(source),presentationHash:compiled.presentation.presentationHash,
    semanticHash:nativeVisualSemanticIdentity(compiled.presentation,compositionId)};
}
export function describeNativeVisualRevision(model,compositionId){
  const c=context(model,compositionId);
  return {schema:"gs-code/native-visual-revision-v1",compositionId,sourceHash:c.sourceHash,presentationHash:c.presentationHash,
    modelHash:c.compiled.state.modelHash,semanticHash:c.semanticHash,
    arrangements:(c.raw.arrangements?.length?c.raw.arrangements:[{minWidth:0,relations:[]}]).map(a=>({
      minWidth:a.minWidth,required:a.relations,preferences:(a.preferences??[]).map(bundle=>({id:bundle.id,hash:_r14_0_identity(bundle),bundle}))
    }))};
}
export function applyNativeVisualProposal(model,proposal){
  shape(proposal,["schema","compositionId","baseSourceHash","basePresentationHash","edits"]);
  if(proposal.schema!=="gs-code/native-visual-proposal-v1"||!Array.isArray(proposal.edits)||!proposal.edits.length)_r14_0_fail("invalid proposal");
  const c=context(model,proposal.compositionId);
  if(c.sourceHash!==proposal.baseSourceHash||c.presentationHash!==proposal.basePresentationHash)_r14_0_fail("stale source or presentation");
  const next=structuredClone(c.source),target=findNativeVisualOccurrence(next.presentation.children,proposal.compositionId);
  if(!target.arrangements?.length)target.arrangements=[{minWidth:0,relations:[]}];
  const seen=new Set(),changes=[];
  for(const edit of proposal.edits){
    shape(edit,["minWidth","id","expectedHash","replacement"]);
    const a=target.arrangements.find(x=>x.minWidth===edit.minWidth);
    if(!a||typeof edit.id!=="string"||seen.has(edit.minWidth+":"+edit.id))_r14_0_fail("unknown or repeated edit target");
    seen.add(edit.minWidth+":"+edit.id);
    const preferences=a.preferences??[],i=preferences.findIndex(p=>p.id===edit.id),old=preferences[i];
    if((old?_r14_0_identity(old):null)!==edit.expectedHash)_r14_0_fail("stale preference "+edit.id);
    const replacement=edit.replacement;
    if(replacement!==null){
      shape(replacement,["id","weight","relations"]);
      if(replacement.id!==edit.id||!Array.isArray(replacement.relations))_r14_0_fail("invalid replacement preference");
    }else if(!old)_r14_0_fail("cannot remove absent preference");
    const previous=old?.relations??[],after=replacement?.relations??[],counts=new Map();
    for(const r of after){const k=_r14_0_identity(r);counts.set(k,(counts.get(k)??0)+1);}
    let retained=0;
    for(const r of previous){const k=_r14_0_identity(r),n=counts.get(k)??0;if(n){retained++;counts.set(k,n-1);}}
    if(replacement===null)preferences.splice(i,1);
    else if(i<0)preferences.push(structuredClone(replacement));
    else preferences[i]=structuredClone(replacement);
    if(preferences.length)a.preferences=preferences;
    else delete a.preferences;
    changes.push({minWidth:edit.minWidth,id:edit.id,before:old?_r14_0_identity(old):null,after:replacement?_r14_0_identity(replacement):null,
      retained,removed:previous.length-retained,added:after.length-retained});
  }
  const result=compileNativeApplicationModel(next);
  if(result.state.modelHash!==c.compiled.state.modelHash||_r14_0_identity(result.graph)!==_r14_0_identity(c.compiled.graph)||
    nativeVisualSemanticIdentity(result.presentation,proposal.compositionId)!==c.semanticHash)_r14_0_fail("unexpected semantic change");
  const beforeRequired=(c.raw.arrangements?.length?c.raw.arrangements:[{minWidth:0,relations:[]}]).map(a=>[a.minWidth,a.relations,a.searchBudget??null]);
  const afterRequired=target.arrangements.map(a=>[a.minWidth,a.relations,a.searchBudget??null]);
  if(_r14_0_identity(beforeRequired)!==_r14_0_identity(afterRequired))_r14_0_fail("required relations changed");
  const body={schema:"gs-code/native-visual-revision-result-v1",proposalHash:_r14_0_identity(proposal),baseSourceHash:c.sourceHash,
    basePresentationHash:c.presentationHash,sourceHash:_r14_0_identity(next),
    presentationHash:result.presentation.presentationHash,modelHash:result.state.modelHash,semanticHash:c.semanticHash,changes};
  return {...body,model:next};
}
function checkedReport(report){
  if(report?.schema!=="gs-code/native-visual-review-v1"||report.mode!=="selected"||!Array.isArray(report.cases)||!report.cases.length)_r14_0_fail("expected selected-render review");
  const {identity:receipt,...body}=report;
  if(_r14_0_identity(body)!==receipt)_r14_0_fail("review identity mismatch");
  for(const c of report.cases)if(!Array.isArray(c.trials)||c.trials.length!==1)_r14_0_fail("expected one selected trial per case");
  return report;
}
const v=(name)=>({op:"var",type:"int",name});
const n=value=>({op:"literal",type:"int",value:String(value)});
const bin=(op,a,b,type="int")=>({op,type,args:[a,b]});
const eq=(a,b)=>bin("eq",a,b,"bool");
const add=(a,b)=>bin("add",a,b);
const anchor=(id,edge)=>v(id+"."+edge);
function directOwners(children){
  const map=new Map();
  function walk(node,owner){
    map.set(node.id,owner);
    if(node.kind!=="scene")for(const c of node.children??[])walk(c,owner);
  }
  for(const node of children)walk(node,node.id);
  return map;
}
// Generate local algebraic alternatives from an observed collision.
// Retain alignment by separating along the other axis, or replace
// the alignment with an ordered separation. Other relations survive.
export function nativeVisualRepairSites(model,report){
  checkedReport(report);
  const c=context(model,report.compositionId);
  if(c.sourceHash!==report.sourceHash||c.presentationHash!==report.presentationHash||
    c.compiled.state.modelHash!==report.modelHash||c.semanticHash!==report.semanticHash)_r14_0_fail("stale review");
  const owners=directOwners(c.raw.children),collisions=new Map();
  const positions=new Map(c.raw.children.map((child,i)=>[child.id,i]));
  for(const item of report.cases){
    const trial=item.trials[0];
    if(!trial.stateUnchanged)continue;
    const view=trial.observation.nodes.find(x=>x.id===report.compositionId);
    if(!view?.selection||view.arrangement==="unresolved")continue;
    const arrangement=c.raw.arrangements?.find(a=>String(a.minWidth)===view.arrangement);
    if(!arrangement)continue;
    const selected=new Set(view.selection.split("+"));
    for(const finding of trial.assessment.findings){
      if(!["text-obscured","control-obscured"].includes(finding.code))continue;
      for(const blocker of finding.code==="control-obscured"?(finding.hits??[]).filter(h=>!h.hit).map(h=>h.blocker):[finding.blocker]){
        const a=owners.get(finding.id),b=owners.get(blocker);
        if(!a||!b||a===b)continue;
        const pair=[a,b].sort((x,y)=>positions.get(x)-positions.get(y)),key=JSON.stringify([arrangement.minWidth,pair]);
        let collision=collisions.get(key);
        if(!collision){collision={arrangement,pair,selected:new Set(),cases:new Set()};collisions.set(key,collision);}
        for(const p of selected)collision.selected.add(p);
        collision.cases.add(item.id);
      }
    }
  }
  const sites=[];
  for(const collision of collisions.values()){
    const [a,b]=collision.pair;
    for(const bundle of collision.arrangement.preferences??[]){
      if(!collision.selected.has(bundle.id))continue;
      for(const [index,r] of bundle.relations.entries()){
        if(r.op!=="eq"||r.args?.length!==2||r.args.some(e=>e.op!=="var"))continue;
        const [l,q]=r.args.map(e=>e.name.split("."));
        if(l[1]!==q[1]||![a,b].every(id=>id===l[0]||id===q[0]))continue;
        const vertical=["top","bottom","middle"].includes(l[1]),horizontal=["left","right","center"].includes(l[1]);
        if(!vertical&&!horizontal)continue;
        sites.push({collision,bundle,index,vertical,horizontal,kinds:[a,b].map(id=>c.raw.children[positions.get(id)].kind)});
      }
    }
  }
  return {source:c.source,sourceHash:c.sourceHash,presentationHash:c.presentationHash,gap:c.node.composition.gap,collisions:collisions.size,sites};
}
export function proposeNativeVisualRepairs(model,report,{budget=16}={}){
  if(!Number.isSafeInteger(budget)||budget<0)_r14_0_fail("invalid proposal budget");
  const c=nativeVisualRepairSites(model,report),proposals=[],attempted=new Set(),rejections=[];
  let generated=0,rejected=0,truncated=false;
  const gap=c.gap;
  function propose(collision,bundle,index,relations,kind){
    const proposal={schema:"gs-code/native-visual-proposal-v1",compositionId:report.compositionId,
      baseSourceHash:c.sourceHash,basePresentationHash:c.presentationHash,
      edits:[{minWidth:collision.arrangement.minWidth,id:bundle.id,expectedHash:_r14_0_identity(bundle),
        replacement:{...bundle,relations}}]};
    const id=_r14_0_identity(proposal);
    if(attempted.has(id))return;
    if(generated>=budget){truncated=true;return;}
    attempted.add(id);generated++;
    try{
      const revision=applyNativeVisualProposal(c.source,proposal);
      if(revision.presentationHash!==c.presentationHash)proposals.push({id,kind,witness:{pair:collision.pair,cases:[...collision.cases].sort(_r14_0_order),
        preference:bundle.id,relation:_r14_0_identity(bundle.relations[index])},proposal,revision});
      else{rejected++;rejections.push({id,reason:"unchanged compiled presentation"});}
    }catch(error){
      // Compilation failure is a rejected hypothesis, not a state edit.
      rejected++;rejections.push({id,reason:String(error?.message??error)});
    }
  }
  for(const {collision,bundle,index,vertical} of c.sites){
    const [a,b]=collision.pair;
    for(const [first,second] of [[a,b],[b,a]]){
      const stack=eq(anchor(second,"top"),add(anchor(first,"bottom"),n(gap)));
      const split=[
        eq(anchor(first,"left"),n(0)),
        eq(anchor(second,"right"),v("frame.width")),
        eq(anchor(second,"left"),add(anchor(first,"right"),n(gap))),
        eq(anchor(first,"width"),anchor(second,"width"))
      ];
      // Preserve the author's same-axis alignment where possible.
      propose(collision,bundle,index,[...bundle.relations,...(vertical?split:[stack])],vertical?"preserve-alignment-horizontal":"preserve-alignment-vertical");
      // A different spatial relation is an explicit alternative.
      propose(collision,bundle,index,[...bundle.relations.slice(0,index),...(vertical?[stack]:split),...bundle.relations.slice(index+1)],vertical?"replace-with-vertical-separation":"replace-with-horizontal-separation");
    }
  }
  return {schema:"gs-code/native-visual-repair-search-v1",review:report.identity,generated,rejected,
    budget,truncated,collisions:c.collisions,proposals,rejections};
}

const findingKey=f=>_r14_0_identity([f.code,f.id??null,f.control??null,f.blocker??null,f.text??null,
  (f.hits??[]).filter(h=>!h.hit).map(h=>h.blocker??null).sort()]);
function counts(trial){
  const out=new Map();
  for(const f of trial.assessment.findings){const k=findingKey(f);out.set(k,(out.get(k)??0)+1);}
  return out;
}
// Evidence comparison is per case; a repaired desktop cannot hide a
// mobile regression. This is an empirical gate, not a global proof.
export function compareNativeVisualRevisions(before,after,revision){
  checkedReport(before);checkedReport(after);
  if(before.modelHash!==after.modelHash||before.semanticHash!==after.semanticHash||
    before.compositionId!==after.compositionId||revision.baseSourceHash!==before.sourceHash||
    revision.basePresentationHash!==before.presentationHash||revision.sourceHash!==after.sourceHash||
    revision.presentationHash!==after.presentationHash||revision.modelHash!==after.modelHash||
    revision.semanticHash!==after.semanticHash||_r14_0_identity(before.environment)!==_r14_0_identity(after.environment)||
    before.cases.length!==after.cases.length)_r14_0_fail("incomparable revision evidence");
  let removedFindings=0,newFindings=0,repairedCases=0,cleanCases=0;
  const cases=[];
  for(const [i,a] of before.cases.entries()){
    const b=after.cases[i],x=a.trials[0],y=b.trials[0];
    if(!["id","width","height","density","theme"].every(k=>a[k]===b[k])||
      x.stateHash!==y.stateHash||x.revision!==y.revision||x.renderer!==y.renderer||
      x.observation.sampleScope!==y.observation.sampleScope||
      !x.stateUnchanged||!y.stateUnchanged)_r14_0_fail("incomparable case "+a.id);
    const old=counts(x),next=counts(y);
    let removed=0,added=0;
    for(const [k,n] of old)removed+=Math.max(0,n-(next.get(k)??0));
    for(const [k,n] of next)added+=Math.max(0,n-(old.get(k)??0));
    const repaired=x.assessment.status!=="observed-pass"&&y.assessment.status==="observed-pass";
    removedFindings+=removed;newFindings+=added;
    if(repaired)repairedCases++;
    if(y.assessment.status==="observed-pass")cleanCases++;
    const selected=y.observation.nodes.find(n=>n.id===after.compositionId);
    cases.push({id:a.id,before:x.assessment.status,after:y.assessment.status,removed,added,
      selection:selected?.selection??null,arrangement:selected?.arrangement??null,
      activeEdits:revision.changes.filter(e=>e.after!==null&&String(e.minWidth)===selected?.arrangement&&
        selected?.selection?.split("+").includes(e.id)).map(e=>e.id)});
  }
  return {status:newFindings===0&&removedFindings>0?"observed-improvement":newFindings?"observed-regression":"no-observed-improvement",
    removedFindings,newFindings,repairedCases,cleanCases,cases};
}
export function recommendNativeVisualRevision(trials){
  const eligible=trials.filter(t=>t.comparison.status==="observed-improvement");
  const edits=t=>t.revision.changes.reduce((n,c)=>n+c.added+c.removed,0);
  const removed=t=>t.revision.changes.reduce((n,c)=>n+c.removed,0);
  const active=t=>t.comparison.cases.filter(c=>c.activeEdits.length).length;
  eligible.sort((a,b)=>b.comparison.cleanCases-a.comparison.cleanCases||
    b.comparison.removedFindings-a.comparison.removedFindings||removed(a)-removed(b)||
    active(b)-active(a)||edits(a)-edits(b)||_r14_0_order(a.id,b.id));
  return eligible.length?eligible[0].id:null;
}

// --- Merged from src/native-visual-revision.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R12) ---
// Isolated, executable review variants of one semantic application.
// The reviewer never edits a deployed model or weakens a required relation.

const _r12g1_fail=m=>{throw new Error("GS visual review "+m);};
const _r12g1_order=(a,b)=>a<b?-1:a>b?1:0;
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
  if(target?.kind!=="compose")_r12g1_fail("unknown composition "+compositionId);
  delete target.composition;
  return hashObject(copy);
}
export function prepareNativeVisualReview(model,compositionId,{alternatives=true}={}){
  const source=nativeVisualSource(model),original=compileNativeApplicationModel(source);
  const raw=findNativeVisualOccurrence(source.presentation?.children??[],compositionId),compiled=findNativeVisualOccurrence(original.presentation.children,compositionId);
  if(raw?.kind!=="compose"||compiled?.kind!=="compose")_r12g1_fail("unknown composition "+compositionId);
  const semanticHash=nativeVisualSemanticIdentity(original.presentation,compositionId);
  const variants=[];
  for(const layout of alternatives?compiled.composition.layouts:[]){
    const declaration=raw.arrangements?.find(a=>a.minWidth===layout.minWidth)??{minWidth:layout.minWidth,relations:[]};
    const variantsForWidth=[...(layout.synthesis?.candidates??[]),{id:"",score:"0",preferences:[],horizontalPlan:0,verticalPlan:0}];
    for(const candidate of variantsForWidth){
      const model=structuredClone(source),target=findNativeVisualOccurrence(model.presentation.children,compositionId);
      const selected=new Set(candidate.preferences);
      const preferences=(declaration.preferences??[]).filter(p=>selected.has(p.id)).sort((a,b)=>a.weight-b.weight||_r12g1_order(a.id,b.id));
      if(preferences.length!==selected.size)_r12g1_fail("missing preference provenance");
      target.arrangements=[{minWidth:layout.minWidth,relations:[...declaration.relations,...preferences.flatMap(p=>p.relations)]}];
      const isolated=compileNativeApplicationModel(model),plan=findNativeVisualOccurrence(isolated.presentation.children,compositionId).composition.layouts[0];
      const h=candidate.horizontalPlan?layout.synthesis.horizontalPlans[candidate.horizontalPlan-1]:layout.horizontal;
      const v=candidate.verticalPlan?layout.synthesis.verticalPlans[candidate.verticalPlan-1]:layout.vertical;
      if(hashObject([plan.horizontal,plan.vertical])!==hashObject([h,v])||
        original.state.modelHash!==isolated.state.modelHash||hashObject(original.graph)!==hashObject(isolated.graph)||
        nativeVisualSemanticIdentity(isolated.presentation,compositionId)!==semanticHash)_r12g1_fail("isolated candidate changed semantic identity or equations");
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
    _r12g1_fail("snapshot does not match contract");
  const operations=new Map(contract.operations.map(o=>[o.name,o]));
  const value=b=>{
    const item=nativeItemValue(b);if(item!==undefined)return item;
    const [scope,key]=b.split(".");
    const values=scope==="state"?snapshot.state:snapshot.views;
    if(!values||!Object.hasOwn(values,key))_r12g1_fail("missing expected binding "+b);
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
            _r12g1_fail("invalid observed viewport demand "+spec.id);
          const selected=keys.slice(w.start,w.end);
          if(!Array.isArray(w.keys)||hashObject(w.keys)!==hashObject(selected))_r12g1_fail("viewport membership mismatch "+spec.id);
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
    (BigInt(a.score)>BigInt(b.score)?-1:BigInt(a.score)<BigInt(b.score)?1:_r12g1_order(a.id,b.id)));
  return feasible.length?{id:feasible[0].id,score:feasible[0].score,scope:"observed-environment"}:null;
}
