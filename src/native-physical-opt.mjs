// Memory SSA on physical word identities. Exclusive words may be forwarded
// and overwritten stores removed. Observable operations are never elided.
import {physicalDependencies} from "./native-physical.mjs";
import {verifyPhysicalPlan} from "./native-physical-proof.mjs";
const variable=name=>({op:"var",type:"int",name});
export function planNativePhysical(model,{optimize=true}={}){
  const exclusive=new Set(model.cells.filter(c=>c.mode==="exclusive").map(c=>c.address));
  if(!optimize)return {steps:model.steps,evidence:verifyPhysicalPlan(model,model.steps),forwardedLoads:0,deadStores:0,unusedLoads:0,deadValues:0};
  const known=new Map(),forward=[];let forwardedLoads=0,deadStores=0,unusedLoads=0,deadValues=0;
  for(const s of model.steps){
    if(s.op==="load"&&exclusive.has(s.address)){
      if(known.has(s.address)){forward.push({op:"let",bind:s.bind,value:known.get(s.address)});forwardedLoads++;}
      else{forward.push(s);known.set(s.address,variable(s.bind));}
    }else{
      forward.push(s);
      if(s.op==="store"&&exclusive.has(s.address))known.set(s.address,s.value);
    }
  }
  // Exit observes every declared exclusive word. A previous store can be
  // deleted only when a later retained write kills it before any needed read.
  const memoryLive=new Set(exclusive),live=physicalDependencies(model.result),kept=[];
  for(let i=forward.length-1;i>=0;i--){
    const s=forward[i];
    if(s.op==="store"){
      if(exclusive.has(s.address)){
        if(!memoryLive.has(s.address)){deadStores++;continue;}
        memoryLive.delete(s.address);
      }
      physicalDependencies(s.value,live);
    }else if(s.op==="load"){
      const used=live.delete(s.bind);
      if(exclusive.has(s.address)){
        if(!used){unusedLoads++;continue;}
        memoryLive.add(s.address);
      }
    }else if(s.op==="let"){
      if(!live.delete(s.bind)){deadValues++;continue;}
      physicalDependencies(s.value,live);
    }
    kept.push(s);
  }
  const steps=kept.reverse(),evidence=verifyPhysicalPlan(model,steps);
  return {steps,evidence,forwardedLoads,deadStores,unusedLoads,deadValues};
}
