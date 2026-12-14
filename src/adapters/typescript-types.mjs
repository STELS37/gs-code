// TypeScript's printed union order depends on checker-internal type IDs
// and the order in which queries cause those types to be allocated.
// Canonicalize union syntax in observation strings, not compiler types.
// Ordered constructs (intersections, overloads, tuples, fields) retain
// their original ordering and all non-union text is preserved.
import ts from "typescript";

export function canonicalTypeDisplay(text){
  if(!text.includes("|"))return text;
  const prefix="type __GS_ObservedType = ",source=prefix+text+";";
  const sf=ts.createSourceFile("__gs_type.ts",source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
  if(sf.parseDiagnostics.length||sf.statements.length!==1||!ts.isTypeAliasDeclaration(sf.statements[0]))return text;
  const root=sf.statements[0].type;
  if(root.getStart(sf)!==prefix.length||root.getEnd()!==prefix.length+text.length)return text;
  function rewrite(node){
    const start=node.getStart(sf),end=node.getEnd();
    if(ts.isUnionTypeNode(node)){
      const alternatives=node.types.map(child=>{
        const change=rewrite(child);
        return change?.text??source.slice(child.getStart(sf),child.getEnd());
      }).sort();
      const normalized=alternatives.join(" | ");
      return normalized===source.slice(start,end)?undefined:{start,end,text:normalized};
    }
    const changes=[];
    ts.forEachChild(node,child=>{
      const change=rewrite(child);if(change)changes.push(change);
    });
    if(!changes.length)return undefined;
    let result="",at=start;
    for(const change of changes){
      result+=source.slice(at,change.start)+change.text;at=change.end;
    }
    return {start,end,text:result+source.slice(at,end)};
  }
  return rewrite(root)?.text??text;
}
export function createTypeDisplayCache(){
  const values=new Map();
  return text=>{
    if(!text.includes("|"))return text;
    if(!values.has(text))values.set(text,canonicalTypeDisplay(text));
    return values.get(text);
  };
}
