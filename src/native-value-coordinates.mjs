import {nativeRecordFields,nativeSequenceElementType,nativeChoiceCases} from "./native-values.mjs";
const fail=m=>{throw new Error("GS record buffer: "+m);};

// Physical coordinates are derived from the canonical named product.
// The existing layout remains the sole authority for storage widths.
export function typedRecordCoordinate(value,type,path){
  let at=0;
  while(at<path.length){
    const key=path[at++];
    if(key==="$tag")return BigInt(nativeChoiceCases(type).findIndex(f=>f.name===value.tag));
    if(key==="$case"){
      const tag=path[at++],payload=nativeChoiceCases(type).find(f=>f.name===tag);
      if(value.tag!==tag)return undefined;
      type=payload.type;value=value.value;continue;
    }
    if(key==="$offset"||key==="$length")return value;
    const field=nativeRecordFields(type)?.find(f=>f.name===key);
    if(!field)fail("invalid packed field path");
    value=value[key];type=field.type;
  }
  return value;
}
export function typedRecordCoordinates(type,path=[]){
  if(type==="int"||type==="bool")return [{path,type}];
  if(type==="text"||nativeSequenceElementType(type))return [
    {path:[...path,"$offset"],type:"int",spanType:type,spanRole:"offset"},
    {path:[...path,"$length"],type:"int",spanType:type,spanRole:"length"}
  ];
  const cases=nativeChoiceCases(type);
  if(cases){
    const rows=cases.map(f=>typedRecordCoordinates(f.type,[...path,"$case",f.name]));
    if(rows.every(Boolean))return [{path:[...path,"$tag"],type:"int",maxTag:cases.length-1},...rows.flat()];
    return;
  }
  const fields=nativeRecordFields(type);
  if(!fields)return;
  const rows=fields.map(f=>typedRecordCoordinates(f.type,[...path,f.name]));
  if(rows.every(Boolean))return rows.flat();
}
