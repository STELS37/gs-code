// One counterexample-guided design revision round. The same production
// selection algorithm is exercised before and after every proposed edit.
import {readFileSync,mkdtempSync} from "node:fs";
import {rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {hashObject} from "../../src/snapshot.mjs";
import {applyNativeVisualProposal,proposeNativeVisualRepairs,compareNativeVisualRevisions,recommendNativeVisualRevision} from "../../src/native-visual-revision.mjs";
import {runNativeVisualReview} from "./review-native-visual.mjs";
import {createChromiumSession} from "../../integration/native-app/chromium.mjs";
import {configuredNativeVisualKnowledge,suggestNativeVisualRecipes,learnNativeVisualRecipe,observeNativeVisualRecipe} from "../../src/native-visual-knowledge.mjs";

export async function runNativeVisualRevision({model,compositionId,cases,proposals=[],budget=16,imageSink,knowledge,explore=false}){
  if(!Array.isArray(proposals)||!Number.isSafeInteger(budget)||budget<0)throw new Error("Invalid revision inputs");
  const dir=mkdtempSync(path.join(tmpdir(),"gs-visual-revision-"));
  let session;
  try{
    session=await createChromiumSession(path.join(dir,"chromium"));
    const review=(model,prefix)=>runNativeVisualReview({model,compositionId,cases,mode:"selected",session,
      ...(imageSink?{imageSink:(name,png)=>imageSink(prefix+"-"+name,png)}:{})});
    const baseline=await review(model,"baseline");
    const guided=knowledge?suggestNativeVisualRecipes(model,baseline,knowledge,{budget}):{proposals:[],rejections:[],families:0,collisions:0};
    const rejections=[...guided.rejections],trials=[],models=new Map(),seen=new Set(),recorded=[];
    let duplicates=0,completedByReuse=false,guidedTrials=0;
    async function renderCandidate(candidate){
      const {model:next,...revision}=candidate.revision;
      if(seen.has(revision.sourceHash)){duplicates++;return null;}
      seen.add(revision.sourceHash);
      const rendered=await review(next,candidate.id);
      const comparison=compareNativeVisualRevisions(baseline,rendered,revision);
      const trial={id:candidate.id,kind:candidate.kind,...(candidate.witness?{witness:candidate.witness}:{}),
        ...(candidate.knowledge?{knowledge:{id:candidate.knowledge.id,support:candidate.knowledge.support,
          regressions:candidate.knowledge.regressions,evidence:candidate.knowledge.evidence}}:{}),
        proposal:candidate.proposal,revision,review:rendered,comparison};
      trials.push(trial);models.set(candidate.id,next);
      if(candidate.knowledge){
        const observation=observeNativeVisualRecipe(model,baseline,trial,candidate.knowledge.recipe);
        recorded.push(knowledge.record(observation));
      }
      return trial;
    }
    // Memory is guidance, not a transferred validation result. A new
    // local rendering must satisfy all cases and retain the original
    // relations before an optional functional-repair search can stop.
    for(const candidate of guided.proposals.slice(0,budget)){
      const trial=await renderCandidate(candidate);
      if(!trial)continue;
      guidedTrials++;
      if(!explore&&!proposals.length&&!candidate.knowledge.regressions&&
        trial.comparison.status==="observed-improvement"&&trial.comparison.cleanCases===baseline.cases.length&&
        trial.revision.changes.every(c=>c.removed===0)&&
        trial.comparison.cases.some(c=>c.removed>0&&c.activeEdits.length)){
        completedByReuse=true;break;
      }
    }
    const search=completedByReuse?{generated:0,collisions:guided.collisions,truncated:false,proposals:[],rejections:[]}
      :proposeNativeVisualRepairs(model,baseline,{budget});
    const candidates=[...search.proposals];rejections.push(...search.rejections);
    for(const proposal of proposals){
      const id=hashObject(proposal);
      try{
        if(proposal.compositionId!==compositionId)throw new Error("Proposal composition mismatch");
        const revision=applyNativeVisualProposal(model,proposal);
        if(revision.presentationHash===baseline.presentationHash)throw new Error("Unchanged compiled presentation");
        candidates.push({id,kind:"agent-proposal",proposal,revision});
      }catch(error){rejections.push({id,reason:String(error?.message??error)});}
    }
    for(const candidate of candidates)await renderCandidate(candidate);
    const recommendation=recommendNativeVisualRevision(trials);
    if(knowledge&&recommendation!==null){
      const winner=trials.find(t=>t.id===recommendation);
      if(!winner.knowledge){
        const learned=learnNativeVisualRecipe(model,baseline,winner);
        if(learned)recorded.push(knowledge.record(learned));
      }
    }
    const body={schema:"gs-code/native-visual-revision-round-v1",compositionId,baseline,
      search:{generated:search.generated,collisions:search.collisions,budget:search.budget,truncated:search.truncated,duplicates,rejections},
      trials,recommendation,recommendedModel:recommendation===null?null:models.get(recommendation),
      ...(knowledge?{knowledge:{families:guided.families,available:guided.proposals.length,attempted:guided.attempted,truncated:guided.truncated,guidedTrials,completedByReuse,
        explore,recorded}}:{}),
      scope:"Observed revision comparison in the exact tested environments. Local alignment/separation hypotheses and explicit agent proposals. No deployed source or durable state is modified."};
    return {...body,identity:hashObject(body)};
  }finally{
    try{await session?.close();}finally{await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
  }
}
async function main(){
  const [modelPath,casePath,compositionId,...options]=process.argv.slice(2);
  if(!modelPath||!casePath||!compositionId)
    throw new Error("usage: model.gs cases.json composition-id [--proposals proposals.json] [--knowledge directory|--no-knowledge] [--explore]");
  let proposalPath,directory,enabled=true,explore=false;
  for(let i=0;i<options.length;i++){
    const option=options[i];
    if(option==="--proposals"&&options[i+1])proposalPath=options[++i];
    else if(option==="--knowledge"&&options[i+1])directory=options[++i];
    else if(option==="--no-knowledge")enabled=false;
    else if(option==="--explore")explore=true;
    else throw new Error("Invalid revision option "+option);
  }
  const model=readFileSync(modelPath,"utf8"),cases=JSON.parse(readFileSync(casePath==="-"?0:casePath,"utf8"));
  const proposals=proposalPath?JSON.parse(readFileSync(proposalPath,"utf8")):[];
  const knowledge=enabled?configuredNativeVisualKnowledge(directory):undefined;
  console.log(JSON.stringify(await runNativeVisualRevision({model,compositionId,cases,proposals,knowledge,explore}),null,2));
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)await main();
