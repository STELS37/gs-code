import {createHash} from "node:crypto";
// Source-only observer for the authoritative typed model parsers.
// Coordinates are UTF-16 offsets, independent of the semantic graph.
export function createNativeModelSourceTrace(family){
  const records=new Map(),scopes=new WeakMap(),counts=new Map(),pending=new Map(),seenPositions=new Map();
  const structuralOwners=new Map();
  let owner=family,capture;
  function record(event){if(capture)capture.events.push(event);}
  function scopeId(scope){
    const id=capture.scopes.get(scope);
    if(id===undefined)throw Error("GS source observer missing expression scope");
    return id;
  }
  function member(ownerType,name,kind,type,pos){
    if(typeof ownerType!=="string"||typeof type!=="string"||pos===undefined)return;
    if(capture)record(["member",ownerType,name,kind,type,pos-capture.origin]);
    let digest=structuralOwners.get(ownerType);
    if(!digest){digest=createHash("sha256").update(ownerType).digest("hex");structuralOwners.set(ownerType,digest);}
    return add("structure:"+digest+":"+name,name,kind,type,pos,{ownerType,presentation:"model"});
  }
  function links(scope){
    let m=scopes.get(scope);if(!m){m=new Map();scopes.set(scope,m);}return m;
  }
  function add(id,name,kind,type,pos,details={}){
    let record=records.get(id);
    if(!record){
      record={id,name,kind,type,...details,references:[]};
      records.set(id,record);seenPositions.set(id,new Set());
    }
    if(record.name!==name)throw Error("GS source observer identity mismatch "+id);
    if(pos!==undefined){
      if(record.start===undefined){record.start=pos;record.end=pos+name.length;}
      else if(record.start!==pos)reference(id,pos);
    }
    const positions=pending.get(id);if(positions){pending.delete(id);for(const at of positions)reference(id,at);}
    return id;
  }
  function reference(id,pos){
    const b=records.get(id);
    if(pos===undefined||typeof id!=="string")return;
    if(!b){if(!pending.has(id))pending.set(id,new Set());pending.get(id).add(pos);return;}
    const seen=seenPositions.get(id);
    if(b.start===pos||seen.has(pos))return;
    seen.add(pos);b.references.push({start:pos,end:pos+b.name.length});
  }
  function bind(scope,key,id,offset){
    const record=records.get(id);
    if(!record)return;
    const at=offset??key.lastIndexOf(record.name);
    if(at<0||key.slice(at,at+record.name.length)!==record.name)return;
    const m=links(scope),list=m.get(key)??[];
    if(!list.some(v=>v.id===id&&v.offset===at))m.set(key,[...list,{id,offset:at}]);
  }
  const observer={add,reference,bind,member,has:id=>records.has(id),
    context(id){owner=id;},
    beginExpression(scope,origin){
      if(capture)throw Error("GS nested expression observation");
      capture={origin,scopes:new WeakMap([[scope,0]]),next:1,events:[]};
    },
    finishExpression(){const events=capture.events;capture=undefined;return events;},
    replayExpression(events,scope,origin){
      // Recompute identities and local ordinals in the current observer,
      // rather than copying IDs from a different lexical environment.
      const frames=[scope];
      for(const [op,...args] of events){
        if(op==="clone"){const [from,to]=args;frames[to]=observer.clone(frames[from],new Map());}
        else if(op==="use"){const [id,name,pos]=args;observer.use(frames[id],name,origin+pos);}
        else if(op==="declare"){const [id,name,pos,kind,type]=args;observer.declare(frames[id],name,origin+pos,kind,type);}
        else if(op==="member"){const [type,name,kind,result,pos]=args;member(type,name,kind,result,origin+pos);}
      }
    },
    clone(from,to){
      scopes.set(to,new Map(links(from)));
      if(capture){const id=capture.next++;capture.scopes.set(to,id);record(["clone",scopeId(from),id]);}
      return to;
    },
    use(scope,name,pos){
      if(capture)record(["use",scopeId(scope),name,pos-capture.origin]);
      for(const {id,offset} of links(scope).get(name)??[])reference(id,pos+offset);
    },
    declare(scope,name,pos,kind,type){
      if(capture)record(["declare",scopeId(scope),name,pos-capture.origin,kind,type]);
      const key=owner+":"+kind+":"+name,ordinal=counts.get(key)??0;
      counts.set(key,ordinal+1);
      const id=add(key+":"+ordinal,name,kind,type,pos,{owner});
      links(scope).delete(name);bind(scope,name,id,0);
      return id;
    },
    // Return only observed source symbols; compiler-generated objects with
    // no spelling in this source do not need a presentation label.
    records(source){
      const result=[];
      for(const record of records.values()){
        const positions=[...(record.start===undefined?[]:[{start:record.start,end:record.end}]),...record.references];
        if(!positions.length)continue;
        for(const span of positions)
          if(source.slice(span.start,span.end)!==record.name)throw Error("GS source observer coordinate mismatch "+record.id+" at "+span.start);
        result.push({...record,references:record.references.slice().sort((a,b)=>a.start-b.start)});
      }
      return result;
    }
  };
  return observer;
}
