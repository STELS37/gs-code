// Direct, read-only authoring over the existing typed repair and proof kernel.
// No transport server, model, persistent store or external solver is required.
import {compileNative} from "./native-language.mjs";
import {compileNativeTask} from "./native-proof.mjs";
import {createNativeEditSession} from "./native-edit-session.mjs";
import {renderNativeSource,renderNativeDeclaration} from "./native-source.mjs";

export async function repairNativeSource(source,goals,{research}={}){
  const baseline=compileNative(source),task=compileNativeTask(baseline,goals);
  // Keep the canonical task and its baseline pinned, including forwarded goals.
  // The session is private; no proposal is accepted into a shared store.
  const session=await createNativeEditSession({program:baseline,solver:"native",proofSpace:false,research});
  try{
    const repair=await session.repair({expectedRevision:0,goals,brief:false,limit:4});
    const receipt={schema:"gs-code/native-source-repair-v1",baseline:baseline.semanticHash,
      goalsHash:task.goalsHash,status:repair.status,candidatesTried:repair.candidatesTried??0};
    const preview=repair.preview;
    if(repair.status!=="solution"&&repair.status!=="already-achieved"){
      return {receipt:{...receipt,...(repair.reason?{reason:repair.reason}:{}),
        ...(repair.conflict?{conflict:repair.conflict}:{}),
        ...(repair.taskGoals?{taskGoals:repair.taskGoals.status,
          witnesses:repair.taskGoals.goals?.filter(g=>g.status!=="proven").slice(0,4).map(g=>({
            function:g.function,status:g.status,...(g.counterexample?{counterexample:g.counterexample}:{}),
            ...(g.reason?{reason:g.reason}:{})}))}:{}),verified:false}};
    }
    const contracts=preview?.status??repair.programStatus;
    const taskStatus=(preview?.taskGoals??repair.taskGoals)?.status;
    const behavior=preview?.behaviorImpact;
    // Source repair may change implementations, not declared contracts or the
    // interface. Keep this gate at least as strict as ordinary brief evidence.
    const admitted=contracts==="proven"&&taskStatus==="proven"&&
      (repair.status==="already-achieved"||
        !!preview&&!preview.contractCompatibility&&behavior?.unexpectedChanges===0&&
        behavior.unresolved===0&&behavior.added===0);
    const proof={contracts,task:taskStatus,...(behavior?{behavior:{
      status:behavior.status,changed:behavior.changed,unexpectedChanges:behavior.unexpectedChanges,
      unresolved:behavior.unresolved,added:behavior.added}}:{behavior:{status:"unchanged"}})};
    if(!admitted)return {receipt:{...receipt,status:"not-established",repairStatus:repair.status,proof,verified:false}};
    const candidate=preview?(await session.export({expectedRevision:0,id:preview.id,format:"ir"})).program:baseline;
    // The emitted source is a representation, not a second implementation.
    // Round-trip it before returning or writing any candidate.
    const emitted=preview?renderNativeSource(candidate):source;
    if(compileNative(emitted).semanticHash!==candidate.semanticHash)
      throw new Error("GS repaired source does not preserve the verified semantic identity");
    const editedFunctions=preview?.editedFunctions??[];
    return {receipt:{...receipt,verified:true,semanticHash:candidate.semanticHash,proof,editedFunctions,
      // Deliberately compact: unchanged declarations and repeated successful
      // proof details are not sent through the model context.
      declarations:candidate.functions.filter(f=>editedFunctions.includes(f.name)).map(f=>renderNativeDeclaration(f,{compact:true}))},
      source:emitted};
  }finally{await session.close();}
}
