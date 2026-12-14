// One counterexample-guided design revision round. The same production
// selection algorithm is exercised before and after every proposed edit.
import {readFileSync,mkdtempSync} from "node:fs";
import {rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {hashObject} from "../src/snapshot.mjs";
import {applyNativeVisualProposal,proposeNativeVisualRepairs,compareNativeVisualRevisions,recommendNativeVisualRevision} from "../src/native-visual-revision.mjs";
import {runNativeVisualReview} from "./review-native-visual.mjs";
import {createChromiumSession} from "../integration/native-app/chromium.mjs";

export async function runNativeVisualRevision({model,compositionId,cases,proposals=[],budget=16,imageSink}){
  if(!Array.isArray(proposals))throw new Error("Expected visual proposals array");
  const dir=mkdtempSync(path.join(tmpdir(),"gs-visual-revision-"));
  let session;
  try{
    session=await createChromiumSession(path.join(dir,"chromium"));
    const review=(model,prefix)=>runNativeVisualReview({model,compositionId,cases,mode:"selected",session,
      ...(imageSink?{imageSink:(name,png)=>imageSink(prefix+"-"+name,png)}:{})});
    const baseline=await review(model,"baseline");
    const search=proposeNativeVisualRepairs(model,baseline,{budget}),candidates=[...search.proposals];
    const rejections=[...search.rejections];
    for(const proposal of proposals){
      const id=hashObject(proposal);
      try{
        if(proposal.compositionId!==compositionId)throw new Error("Proposal composition mismatch");
        const revision=applyNativeVisualProposal(model,proposal);
        if(revision.presentationHash===baseline.presentationHash)throw new Error("Unchanged compiled presentation");
        candidates.push({id,kind:"agent-proposal",proposal,revision});
      }catch(error){rejections.push({id,reason:String(error?.message??error)});}
    }
    const trials=[],models=new Map(),seen=new Set();
    let duplicates=0;
    for(const candidate of candidates){
      const {model:next,...revision}=candidate.revision;
      if(seen.has(revision.sourceHash)){duplicates++;continue;}
      seen.add(revision.sourceHash);
      const rendered=await review(next,candidate.id);
      const comparison=compareNativeVisualRevisions(baseline,rendered,revision);
      trials.push({id:candidate.id,kind:candidate.kind,...(candidate.witness?{witness:candidate.witness}:{}),
        proposal:candidate.proposal,revision,review:rendered,comparison});
      models.set(candidate.id,next);
    }
    const recommendation=recommendNativeVisualRevision(trials);
    const body={schema:"gs-code/native-visual-revision-round-v1",compositionId,baseline,
      search:{generated:search.generated,collisions:search.collisions,budget:search.budget,truncated:search.truncated,duplicates,rejections},
      trials,recommendation,recommendedModel:recommendation===null?null:models.get(recommendation),
      scope:"Observed revision comparison in the exact tested environments. Local alignment/separation hypotheses and explicit agent proposals. No deployed source or durable state is modified."};
    return {...body,identity:hashObject(body)};
  }finally{
    try{await session?.close();}finally{await rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
  }
}
async function main(){
  const args=process.argv.slice(2);
  if(args.length!==3&&!(args.length===5&&args[3]==="--proposals"))
    throw new Error("usage: model.gs cases.json composition-id [--proposals proposals.json]");
  const [modelPath,casePath,compositionId,,proposalPath]=args;
  const model=readFileSync(modelPath,"utf8"),cases=JSON.parse(readFileSync(casePath==="-"?0:casePath,"utf8"));
  const proposals=proposalPath?JSON.parse(readFileSync(proposalPath,"utf8")):[];
  console.log(JSON.stringify(await runNativeVisualRevision({model,compositionId,cases,proposals}),null,2));
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)await main();
