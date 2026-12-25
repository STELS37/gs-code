import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

// Protocol observations and resolution are independent of source language.
// A match is evidence of a possible boundary interaction, not runtime proof.

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const hash=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const methods=new Set(["GET","HEAD","POST","PUT","PATCH","DELETE","OPTIONS","TRACE","CONNECT"]);
const validAt=a=>a&&typeof a.file==="string"&&Number.isSafeInteger(a.start)&&a.start>=0&&
  Number.isSafeInteger(a.end)&&a.end>=a.start&&Number.isSafeInteger(a.line)&&a.line>=1&&
  Number.isSafeInteger(a.column)&&a.column>=1;

export function interfaceId(f) {
  return "interface:"+hash([f.owner,f.role,f.protocol,f.method,f.address,f.ordinal??0]);
}

export function interfaceFacts(facts,coverage=[]) {
  const ordinals=new Map(),unique=new Map();
  const ordered=[...facts].sort((a,b)=>cmp(a.file,b.file)||a.start-b.start||a.end-b.end||
    cmp(a.owner,b.owner)||cmp(a.role,b.role)||cmp(a.protocol,b.protocol)||
    cmp(a.method??"",b.method??"")||cmp(a.address??"",b.address??""));
  for(const f of ordered) {
    const key=JSON.stringify([f.owner,f.role,f.protocol,f.method,f.address]);
    const ordinal=ordinals.get(key)??0;ordinals.set(key,ordinal+1);
    const fact={...f,ordinal};fact.id=interfaceId(fact);
    unique.set(fact.id,fact);
  }
  return {schema:"gs-code/interfaces-v1",coverage:[...coverage].sort((a,b)=>cmp(JSON.stringify(a),JSON.stringify(b))),facts:[...unique.values()].sort((a,b)=>cmp(a.id,b.id))};
}

export function assertInterfaces(interfaces,nodeIds,flow) {
  if(interfaces===undefined)return;
  if(interfaces?.schema!=="gs-code/interfaces-v1"||!Array.isArray(interfaces.facts))
    throw new Error("Expected gs-code/interfaces-v1");
  if(interfaces.coverage!==undefined&&(!Array.isArray(interfaces.coverage)||
    interfaces.coverage.some(c=>c.protocol!=="http"||!["consume","provide"].includes(c.role)||
      c.status!=="partial"||(c.component!==undefined&&typeof c.component!=="string"))))
    throw new Error("Invalid interface coverage");
  const ids=new Set(),ports=new Map((flow?.ports??[]).map(p=>[p.id,p]));
  for(const f of interfaces.facts) {
    if(typeof f.id!=="string"||ids.has(f.id)||!nodeIds.has(f.owner)||
      !Number.isSafeInteger(f.ordinal)||f.ordinal<0||f.id!==interfaceId(f)||
      !["consume","provide"].includes(f.role)||f.protocol!=="http"||
      !(f.method===null||methods.has(f.method))||
      !(f.address===null||(typeof f.address==="string"&&f.address.length>0))||
      f.certainty!=="candidate"||typeof f.detail!=="string"||!validAt(f))
      throw new Error("Invalid or duplicate interface observation");
    if(f.responsePort!==undefined) {
      const p=ports.get(f.responsePort);
      if(!p||p.owner!==f.owner||p.kind!==(f.role==="provide"?"return":"call-result"))
        throw new Error("Invalid interface response port");
    }
    assertResponseShapes(f.responseShapes,f.role);
    ids.add(f.id);
  }
  if(interfaces.links===undefined)return;
  if(!Array.isArray(interfaces.links))throw new Error("Invalid interface links");
  const byId=new Map(interfaces.facts.map(f=>[f.id,f])),seen=new Set();
  for(const link of interfaces.links) {
    if(!byId.has(link.consumer)||byId.get(link.consumer).role!=="consume"||seen.has(link.consumer)||
       !["matched","ambiguous","unmatched","unbound","unknown"].includes(link.status)||
       !Array.isArray(link.providers)||new Set(link.providers).size!==link.providers.length||
       link.providers.some(id=>byId.get(id)?.role!=="provide")||
       (link.status==="matched"?link.providers.length!==1:
        link.status==="ambiguous"?link.providers.length<2:link.providers.length!==0)||
       typeof link.reason!=="string")throw new Error("Invalid interface link");
    seen.add(link.consumer);
  }
  if(interfaces.checks!==undefined) {
    if(!Array.isArray(interfaces.checks))throw new Error("Invalid interface checks");
    const linked=new Set(interfaces.links.flatMap(l=>l.providers.map(p=>JSON.stringify([l.consumer,p]))));
    const checked=new Set();
    for(const check of interfaces.checks) {
      const pair=JSON.stringify([check.consumer,check.provider]);
      if(!linked.has(pair)||checked.has(pair)||
         !["potential-mismatch","incomplete","compatible-candidate"].includes(check.status)||
         !Array.isArray(check.issues)||typeof check.scope!=="string"||
         check.issues.some(i=>!["missing-field","field-type-mismatch"].includes(i.kind)||
           typeof i.field!=="string"||!validAt(i.consumerEvidence)||!validAt(i.providerEvidence)))
        throw new Error("Invalid interface check");
      checked.add(pair);
    }
  }
}

function requestAddress(address) {
  if(typeof address!=="string"||!address||address.trim()!==address||/[\\\x00-\x20]/.test(address))return null;
  try {
    const relative=address.startsWith("/")&&!address.startsWith("//");
    if(!relative&&!/^https?:\/\//i.test(address))return null;
    const url=new URL(address,relative?"http://gs-code.invalid":undefined);
    if(!["http:","https:"].includes(url.protocol)||url.username||url.password)return null;
    if(/%(?:2f|5c|00)/i.test(url.pathname))return null;
    const decoded=url.pathname.split("/").map(segment=>decodeURIComponent(segment));
    if(decoded.some(p=>/[\\/\x00]/.test(p)))return null;
    return {origin:relative?null:url.origin,path:decoded.join("/")};
  }catch{return null;}
}
function routePattern(address) {
  if(typeof address!=="string"||!address.startsWith("/")||address.startsWith("//")||/[?#\\%\x00-\x20]/.test(address))
    return null;
  const parts=address.split("/").slice(1),names=new Set();
  for(const p of parts) {
    if(p==="."||p==="..")return null;
    if(/[{}]/.test(p)) {
      const m=/^\{([A-Za-z_][A-Za-z0-9_]*)\}$/.exec(p);
      if(!m||names.has(m[1]))return null;
      names.add(m[1]);
    }
  }
  return parts;
}
function matchPath(pattern,request) {
  if(!pattern)return false;
  const parts=request.split("/").slice(1);
  return parts.length===pattern.length&&pattern.every((p,i)=>
    p.startsWith("{")?parts[i].length>0:p===parts[i]);
}
export function resolveHttpInterfaces(facts,routesByComponent,coverage) {
  const providers=new Map();
  for(const fact of facts) {
    if(fact.role!=="provide"||fact.protocol!=="http")continue;
    const pattern=routePattern(fact.address);
    if(!pattern||!fact.method)continue;
    const key=JSON.stringify([fact.component,fact.method]);
    if(!providers.has(key))providers.set(key,[]);
    providers.get(key).push({fact,pattern});
  }
  return facts.filter(f=>f.role==="consume").map(fact=>{
    const address=requestAddress(fact.address);
    const result=(status,reason,providers=[],target)=>({consumer:fact.id,status,reason,providers,
      ...(target===undefined?{}:{target})});
    if(!address||!fact.method)return result("unknown","HTTP address or method is not statically resolved");
    const routes=routesByComponent.get(fact.component);
    const target=address.origin===null?routes?.default:routes?.origins?.[address.origin];
    if(!target)return result("unbound","No deployment binding for the request origin");
    if(coverage&&!coverage.some(c=>c.component===target&&c.protocol==="http"&&c.role==="provide"))
      return result("unknown","Destination has no registered HTTP server observation coverage",[],target);
    const matches=(providers.get(JSON.stringify([target,fact.method]))??[])
      .filter(p=>matchPath(p.pattern,address.path)).map(p=>p.fact.id).sort(cmp);
    if(matches.length===1)return result("matched","Candidate method and path match in the configured destination",matches,target);
    if(matches.length>1)return result("ambiguous","Multiple candidate routes match in the configured destination",matches,target);
    return result("unmatched","No observed method/path match in the configured destination",[],target);
  }).sort((a,b)=>cmp(a.consumer,b.consumer));
}

// The relationship and evidence travel with a focused source query.
export function interfaceContext(graph,owners) {
  if(!graph.interfaces)return {status:"unavailable"};
  const selected=new Set(owners);
  const ids=new Set(graph.interfaces.facts.filter(f=>selected.has(f.owner)).map(f=>f.id));
  const links=(graph.interfaces.links??[]).filter(l=>ids.has(l.consumer)||l.providers.some(id=>ids.has(id)));
  for(const l of links) {
    ids.add(l.consumer);
    l.providers.forEach(id=>ids.add(id));
  }
  return {status:"observed",facts:graph.interfaces.facts.filter(f=>ids.has(f.id)),links,
    checks:(graph.interfaces.checks??[]).filter(c=>ids.has(c.consumer)||ids.has(c.provider))};
}
export function interfaceChanges(before,after) {
  if(!before||!after)return {status:"unavailable"};
  const old=new Map(before.facts.map(f=>[f.id,f])),next=new Map(after.facts.map(f=>[f.id,f]));
  const a=new Map((before.links??[]).map(l=>[l.consumer,l]));
  const b=new Map((after.links??[]).map(l=>[l.consumer,l]));
  return {status:"observed",addedFacts:after.facts.filter(f=>!old.has(f.id)),
    removedFacts:before.facts.filter(f=>!next.has(f.id)),
    modifiedFacts:after.facts.filter(f=>old.has(f.id)&&!isDeepStrictEqual(old.get(f.id),f))
      .map(f=>({before:old.get(f.id),after:f})),
    addedLinks:[...b.values()].filter(l=>!a.has(l.consumer)),
    removedLinks:[...a.values()].filter(l=>!b.has(l.consumer)),
    modifiedLinks:[...b.values()].filter(l=>a.has(l.consumer)&&!isDeepStrictEqual(a.get(l.consumer),l))
      .map(l=>({before:a.get(l.consumer),after:l})),
    checks:{before:before.checks??[],after:after.checks??[]},findings:compareFindings(before,after)};
}

// Finding identity uses source owners and protocol intent, not byte offsets.
// Multiple identical occurrences deliberately share a finding identity.
export function interfaceFindings(interfaces) {
  if(!interfaces||!Array.isArray(interfaces.links))return [];
  const facts=new Map(interfaces.facts.map(f=>[f.id,f])),out=new Map();
  function identity(f) {
    return [f.component??null,f.owner,f.protocol,f.role,f.method,f.address];
  }
  function add(kind,severity,consumer,provider,details,keyParts) {
    const key=hash([kind,identity(consumer),provider?identity(provider):null,...keyParts]);
    const previous=out.get(key);
    const occurrence={consumer:consumer.id,...(provider?{provider:provider.id}:{})};
    if(previous)previous.occurrences.push(occurrence);
    else out.set(key,{id:key,kind,severity,...details,occurrences:[occurrence]});
  }
  for(const link of interfaces.links) {
    const c=facts.get(link.consumer);
    if(link.status==="matched")continue;
    add("http-"+link.status,["unmatched","ambiguous"].includes(link.status)?"candidate-defect":"coverage-gap",
      c,null,{reason:link.reason,method:c.method,address:c.address,target:link.target??null},[link.target??null]);
  }
  for(const check of interfaces.checks??[]) {
    const c=facts.get(check.consumer),p=facts.get(check.provider);
    for(const issue of check.issues) {
      const {kind,field,expectedType,observedType}=issue;
      add(kind,"candidate-defect",c,p,{field,expectedType,observedType:observedType??null},
        [field,expectedType,observedType??null]);
    }
    if(check.status==="incomplete")add("http-response-incomplete","coverage-gap",c,p,
      {reason:"Response shape or field type is not fully observed"},[]);
  }
  return [...out.values()].sort((a,b)=>cmp(a.id,b.id));
}
function compareFindings(before,after) {
  const a=interfaceFindings(before),b=interfaceFindings(after);
  const old=new Set(a.map(f=>f.id)),next=new Set(b.map(f=>f.id));
  const introduced=b.filter(f=>!old.has(f.id));
  return {status:introduced.some(f=>f.severity==="candidate-defect")?"new-candidate-defects":
      b.some(f=>f.severity==="coverage-gap")?"incomplete":"no-new-candidate-defects",
    introduced,resolved:a.filter(f=>!next.has(f.id)),persisting:b.filter(f=>old.has(f.id)),
    scope:"Static protocol and response observations; no runtime proof."};
}

// --- merged from src/http-shapes.mjs (R7) ---
// Common response shape observations for source adapters. A cast describes
// consumer intent; a literal return describes producer evidence, not a schema
// proven for all runtime paths.
const types=new Set(["string","number","boolean","null","unknown"]);
const atValid=a=>a&&typeof a.file==="string"&&Number.isSafeInteger(a.start)&&a.start>=0&&
  Number.isSafeInteger(a.end)&&a.end>=a.start&&Number.isSafeInteger(a.line)&&a.line>0&&
  Number.isSafeInteger(a.column)&&a.column>0;
export function assertResponseShapes(shapes,role) {
  if(shapes===undefined)return;
  if(shapes?.schema!=="gs-code/http-shapes-v1"||
     shapes.kind!==(role==="consume"?"expected":"observed")||
     typeof shapes.complete!=="boolean"||!Array.isArray(shapes.objects))
    throw new Error("Invalid HTTP response shape observations");
  for(const o of shapes.objects) {
    if(!o||!atValid(o.evidence)||!Array.isArray(o.fields))throw new Error("Invalid HTTP response object");
    const names=new Set();
    for(const field of o.fields) {
      if(!field||typeof field.name!=="string"||names.has(field.name)||
         !types.has(field.type)||typeof field.required!=="boolean")
        throw new Error("Invalid HTTP response field");
      names.add(field.name);
    }
  }
}
export function responseChecks(facts,links) {
  const byId=new Map(facts.map(f=>[f.id,f]));
  return links.flatMap(link=>link.providers.map(providerId=>{
    const consumer=byId.get(link.consumer),provider=byId.get(providerId);
    const expected=consumer.responseShapes,observed=provider.responseShapes;
    const issues=[];
    for(const demand of expected?.objects??[])for(const actual of observed?.objects??[]) {
      const fields=new Map(actual.fields.map(f=>[f.name,f]));
      for(const field of demand.fields) {
        const received=fields.get(field.name);
        if(!received||(field.required&&!received.required)) {
          if(field.required)issues.push({kind:"missing-field",field:field.name,
            expectedType:field.type,consumerEvidence:demand.evidence,providerEvidence:actual.evidence});
        } else if(field.type!=="unknown"&&received.type!=="unknown"&&field.type!==received.type) {
          issues.push({kind:"field-type-mismatch",field:field.name,expectedType:field.type,
            observedType:received.type,consumerEvidence:demand.evidence,providerEvidence:actual.evidence});
        }
      }
    }
    const available=expected?.objects.length>0&&observed?.objects.length>0;
    const known=available&&expected.complete&&observed.complete;
    const unknownTypes=available&&expected.objects.some(d=>observed.objects.some(a=>
      d.fields.some(f=>{
        const p=a.fields.find(x=>x.name===f.name);
        return p&&(f.type==="unknown"||p.type==="unknown");
      })));
    return {consumer:consumer.id,provider:provider.id,
      status:issues.length?"potential-mismatch":!available||!known||unknownTypes?"incomplete":"compatible-candidate",
      issues,scope:"Top-level JSON fields from source observations; response serialization and runtime paths are not proved."};
  }));
}
