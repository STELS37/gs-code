// Memory SSA over canonical word addresses. Fixed cells and bounded
// indexed cells use one effect optimizer; only alias classification varies.
import {physicalDependencies} from "./native-physical.mjs";
import {addressKey,addressRelation,addressDependencies,physicalAddressCell} from "./native-physical-address.mjs";
import {verifyPhysicalPlan} from "./native-physical-proof.mjs";
const variable=name=>({op:"var",type:"int",name});
export function planNativePhysical(model,{optimize=true}={}){
  const exclusive=address=>physicalAddressCell(model,address).mode!=="observable",
    scratch=address=>physicalAddressCell(model,address).mode==="scratch",
    relation=(a,b)=>addressRelation(a,b,model.parameterLimits??[]),
    dynamic=model.steps.some(s=>s.address!==undefined&&typeof s.address!=="number");
  if(!optimize)return {steps:model.steps,evidence:verifyPhysicalPlan(model,model.steps),forwardedLoads:0,deadStores:0,unusedLoads:0,deadValues:0};
  const known=new Map(),forward=[];let forwardedLoads=0,deadStores=0,unusedLoads=0,deadValues=0;
  for(const s of model.steps){
    if(s.op==="load"&&exclusive(s.address)){
      const entry=known.get(addressKey(s.address));
      if(entry){forward.push({op:"let",bind:s.bind,value:entry.value});forwardedLoads++;}
      else{forward.push(s);known.set(addressKey(s.address),{address:s.address,value:variable(s.bind)});}
    }else{
      forward.push(s);
      if(s.op==="store"&&exclusive(s.address)){
        if(dynamic){for(const [key,entry] of known)if(relation(entry.address,s.address)!=="disjoint")known.delete(key);}
        else known.delete(addressKey(s.address));
        known.set(addressKey(s.address),{address:s.address,value:s.value});
      }
    }
  }
  // Exit observes every exclusive word. An earlier write is dead only
  // when a retained later write definitely covers it and no needed
  // intervening read can observe that address.
  const covered=new Map(),neededScratch=new Map(),live=physicalDependencies(model.result),kept=[];
  for(let i=forward.length-1;i>=0;i--){
    const s=forward[i];
    if(s.op==="store"){
      if(exclusive(s.address)){
        const key=addressKey(s.address);
        if(scratch(s.address)){
          // A local object's final contents are not observable. A store
          // is live only if a retained future read may see its value.
          if(![...neededScratch.values()].some(a=>relation(a,s.address)!=="disjoint")){deadStores++;continue;}
          neededScratch.delete(key);
        }else{
          if(covered.has(key)){deadStores++;continue;}
          covered.set(key,s.address);
        }
      }
      physicalDependencies(s.value,live);
      addressDependencies(s.address,model.parameters).forEach(p=>live.add(p));
    }else if(s.op==="load"){
      const used=live.delete(s.bind);
      if(exclusive(s.address)){
        if(!used){unusedLoads++;continue;}
        if(scratch(s.address))neededScratch.set(addressKey(s.address),s.address);
        if(dynamic){for(const [key,address] of covered)if(relation(address,s.address)!=="disjoint")covered.delete(key);}
        else covered.delete(addressKey(s.address));
      }
      addressDependencies(s.address,model.parameters).forEach(p=>live.add(p));
    }else if(s.op==="let"){
      if(!live.delete(s.bind)){deadValues++;continue;}
      physicalDependencies(s.value,live);
    }
    kept.push(s);
  }
  const steps=kept.reverse(),evidence=verifyPhysicalPlan(model,steps);
  return {steps,evidence,forwardedLoads,deadStores,unusedLoads,deadValues};
}
