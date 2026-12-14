// Source coordinates are one-based lines and UTF-16 columns across providers.
// Return innermost declarations; a line alone may intersect several siblings.
export function sourceFocus(nodes,line,column) {
  if(line!==undefined&&(!Number.isSafeInteger(line)||line<1))
    throw new Error("Line must be a positive integer");
  if(column!==undefined&&(line===undefined||!Number.isSafeInteger(column)||column<1))
    throw new Error("Column must be a positive integer and requires a line");
  const matching=nodes.filter(n=>{
    if(line===undefined)return n.category==="file";
    if(line<n.line||line>n.endLine)return false;
    if(column===undefined)return true;
    if(line===n.line&&column<n.column)return false;
    if(line===n.endLine&&column>=n.endColumn)return false;
    return true;
  });
  const owners=new Set(matching.map(n=>n.owner).filter(Boolean));
  return matching.filter(n=>!owners.has(n.id));
}
