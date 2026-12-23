// Source-only binding identities from the actual typed parser, not an
// approximation of the grammar. They are excluded from program hashing.
import {createNativeModelSourceTrace} from "./native-model-source-trace.mjs";
export function createNativeBindingTrace({legacyIds=true}={}){
  const structural=createNativeModelSourceTrace("structure");
  const scopes=new WeakMap(),bindings=[],counts=new Map(),legacyCounts=new Map();
  let declaration,section="body",capture;
  function scopeMap(scope){
    let m=scopes.get(scope);if(!m){m=new Map();scopes.set(scope,m);}return m;
  }
  function declare(scope,name,pos,kind,type,index){
    const key=kind+":"+name,sectionKey=section+":"+key,ordinal=counts.get(sectionKey)??0;
    counts.set(sectionKey,ordinal+1);
    const prior=legacyCounts.get(key)??0;legacyCounts.set(key,prior+1);
    const id=declaration+":"+kind+":"+(kind==="parameter"?index:section+":"+name+":"+ordinal);
    const legacyId=kind!=="parameter"&&legacyIds?declaration+":"+kind+":"+name+":"+prior:undefined;
    const binding={id,declaration,kind,name,type,...(kind==="parameter"?{}:{section}),
      ...(legacyId?{legacyId}:{}),...(pos===undefined?{}:{start:pos,end:pos+name.length}),references:[]};
    bindings.push(binding);scopeMap(scope).set(name,binding);return binding;
  }
  // The compiler's incremental source pass can record the observer
  // events of a declaration's body, independently from the freshly
  // observed headers. Replay preserves the original observation order
  // and the structural observer's ordinary deduplication semantics.
  function shiftBinding(binding,delta){
    return {...binding,...(binding.start===undefined?{}:{start:binding.start+delta,end:binding.end+delta}),
      references:binding.references.map(({start,end})=>({start:start+delta,end:end+delta}))};
  }
  return {
    member(owner,name,kind,type,pos){
      if(capture)capture.members.push([owner,name,kind,type,pos]);
      return structural.member(owner,name,kind,type,pos);
    },
    checkpoint(){capture={start:bindings.length,members:[]};},
    discard(){capture=undefined;},
    receipt(origin){
      const current=capture;capture=undefined;
      return {bindings:bindings.slice(current.start).map(b=>shiftBinding(b,-origin)),
        members:current.members.map(([owner,name,kind,type,pos])=>[owner,name,kind,type,pos===undefined?undefined:pos-origin])};
    },
    replay(receipt,origin){
      for(const binding of receipt.bindings)bindings.push(shiftBinding(binding,origin));
      for(const [owner,name,kind,type,pos] of receipt.members)
        structural.member(owner,name,kind,type,pos===undefined?undefined:pos+origin);
    },
    begin(name,scope,parameters,positions=[]){
      declaration=name;section="body";counts.clear();legacyCounts.clear();
      parameters.forEach((p,i)=>declare(scope,p.name,positions[i],"parameter",p.type,i));
    },
    section(name){section=name;},
    clone(from,to){scopes.set(to,new Map(scopeMap(from)));return to;},
    declare,
    use(scope,name,pos){
      const binding=scopeMap(scope).get(name);
      if(binding)binding.references.push({start:pos,end:pos+name.length});
    },
    records(source){return [...bindings.map(b=>({...b,references:b.references.slice()})),...structural.records(source)];}
  };
}
