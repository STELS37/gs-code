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
