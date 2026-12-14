// Portable visual transformation hypotheses and compact local evidence.
// Names and application data do not enter the recipe. Reuse always
// compiles against the current source and requires a new rendered trial.
import path from "node:path";
import {hashObject} from "./snapshot.mjs";
import {openNativeJournal,NativeJournalConflict} from "./native-journal.mjs";
import {defaultEvolutionDirectory} from "./native-local-paths.mjs";
import {nativeVisualRepairSites,applyNativeVisualProposal,compareNativeVisualRevisions} from "./native-visual-revision.mjs";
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
