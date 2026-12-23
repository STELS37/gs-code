// Shared physical owner for native scalar and streaming result demands.
import {validateNativeProgram} from "./native-language.mjs";
import {nativeRegionInputLayout} from "./native-machine-region-verify.mjs";
import {machineArguments} from "./native-machine-domain.mjs";
import {composeNativeTotalCalls} from "./native-link.mjs";
import {mapNativeExpressionGraph} from "./native-expression-graph.mjs";

// Immutable region coordinates compose without observing payload cells.
// Each span denotes an original region, an absolute start and a count.
// Concatenation preserves order, a slice intersects the logical interval
// with each span, and a choice gives inactive spans an empty extent.
// All arithmetic is exact GS integer arithmetic, before machine lowering.
function borrowedSpans(program,fn,regions,enableSpans){
  const composed=composeNativeTotalCalls(program,fn.name,{region:fn.body});
  if(composed.status!=="equivalent")return undefined;
  const maximumInlineSpans=16,zero={op:"literal",type:"int",value:"0"},
    term=(op,type,...args)=>({op,type,args}),
    isZero=x=>x===zero||x.op==="literal"&&x.type==="int"&&x.value==="0",
    add=(a,b)=>isZero(a)?b:isZero(b)?a:term("add","int",a,b),
    sub=(a,b)=>a===b?zero:isZero(b)?a:term("sub","int",a,b),
    pick=(c,a,b)=>a===b?a:c.op==="literal"?(c.value?a:b):term("if","int",c,a,b),
    nonnegative=x=>isZero(x)?zero:pick(term("lt","bool",x,zero),zero,x),
    clamp=(x,limit)=>{const lo=nonnegative(x);return isZero(lo)?zero:pick(term("gt","bool",lo,limit),limit,lo);},
    lengthOp=fn.resultType==="ints"?"ints_len":"text_len";
  const [spans]=mapNativeExpressionGraph([composed.body],(e,children)=>{
    if(e.type!==fn.resultType)return undefined;
    if(e.op==="var"){
      const region=regions.findIndex(r=>r.name===e.name&&r.type===e.type);
      return region<0?undefined:[{region,start:zero,length:term(lengthOp,"int",e),whole:true}];
    }
    if(e.op==="ints"&&!e.args.length||e.op==="literal"&&e.type==="text"&&e.value==="")return [];
    if(e.op==="literal"&&e.type==="text"&&e.value.length>0)
      return enableSpans?[{region:-1,literal:e.value,start:zero,length:{op:"literal",type:"int",value:String(e.value.length)},whole:true}]:undefined;
    if((e.op==="text_concat"||e.op==="ints_concat")&&children.every(c=>c!==undefined)&&
      children[0].length+children[1].length<=maximumInlineSpans)return [...children[0],...children[1]];
    if(!enableSpans)return undefined;
    if(e.op==="if"&&children[1]&&children[2]){
      const [a,b]=[children[1],children[2]],c=e.args[0];
      if(a.some(s=>s.region<0)||b.some(s=>s.region<0))return undefined;
      if(a.length===1&&b.length===1&&a[0].region===b[0].region)
        return [{region:a[0].region,start:pick(c,a[0].start,b[0].start),length:pick(c,a[0].length,b[0].length)}];
      if(a.length+b.length>maximumInlineSpans)return undefined;
      return [...a.map(s=>({region:s.region,start:pick(c,s.start,zero),length:pick(c,s.length,zero)})),
        ...b.map(s=>({region:s.region,start:pick(c,zero,s.start),length:pick(c,zero,s.length)}))];
    }
    if(e.op==="text_slice"&&children[0]){
      const base=children[0];
      if(base.some(s=>s.region<0))return undefined;
      const total=base.reduce((n,s)=>add(n,s.length),zero),
        from=clamp(e.args[1],total),to=clamp(e.args[2],total);
      let prefix=zero;
      return base.map(s=>{
        // Clamp in the parent domain before subtraction, so an endpoint
        // at the signed minimum cannot overflow a machine coordinate.
        const start=clamp(sub(from,prefix),s.length),end=clamp(sub(to,prefix),s.length);
        prefix=add(prefix,s.length);
        return {region:s.region,start:add(s.start,start),length:nonnegative(sub(end,start))};
      });
    }
  });
  return spans;
}

export const sourceRegionResult=type=>type==="ints"||type==="text";
export function linuxBorrowedRegionPlan(input,name,{enableSpans=true}={}){
  const program=validateNativeProgram(input),fn=program.functions.find(f=>f.name===name);
  if(!fn||fn.resultType!=="int"&&!sourceRegionResult(fn.resultType))
    throw new Error("GS source region entry expects an integer, integer collection or text result");
  const streaming=sourceRegionResult(fn.resultType);
  const layout=nativeRegionInputLayout(fn,{allowScalar:streaming}),regions=layout.regions.map(r=>({
    name:r.parameter,type:r.kind==="i64"?"ints":"text",kind:r.kind,width:r.bytes
  })),scalars=fn.parameters.filter(p=>p.type==="int"||p.type==="bool");
  const headerBytes=8*(regions.length+scalars.length),vectorBytes=8*layout.lanes.length;
  const vectorEnd=headerBytes+vectorBytes;
  let frameBytes=Math.ceil(vectorEnd/16)*16;
  const lanes=layout.lanes.map((lane,i)=>{
    const region=regions.findIndex(r=>r.name===lane.parameter);
    const scalar=scalars.findIndex(s=>s.name===lane.parameter);
    const offset=headerBytes+(region>=0?16*region+(lane.kind==="pointer"?8:0):
      16*regions.length+8*scalar);
    return {...lane,register:machineArguments[i],offset,pointer:lane.kind==="pointer"};
  });
  const names=new Set(program.functions.map(f=>f.name));
  function fresh(base){while(names.has(base))base+="_";names.add(base);return base;}
  let guardName,guardProgram;
  const literal=value=>({op:"literal",type:"int",value:String(value)});
  if(fn.requires.length){
    guardName=fresh("gs_region_source_admission");
    const condition=fn.requires.reduce((a,b)=>({op:"and",type:"bool",args:[a,b]}));
    guardProgram=validateNativeProgram({schema:program.schema,functions:[...program.functions,{
      name:guardName,parameters:fn.parameters,resultType:"int",requires:[],ensures:[],
      body:{op:"if",type:"int",args:[condition,literal(1),literal(0)]}
    }]});
  }
  let output;
  if(streaming){
    const lengthName=fresh("gs_region_result_length"),elementName=fresh("gs_region_result_element");
    let indexName="gs_region_output_index";
    while(fn.parameters.some(p=>p.name===indexName))indexName+="_";
    const width=fn.resultType==="ints"?8:2,view=borrowedSpans(program,fn,regions,enableSpans),
      segments=view?.every(s=>s.whole)?view.map(s=>s.region>=0?s.region:{literal:s.literal,bytes:Buffer.from(s.literal,"utf16le")}):undefined,
      direct=segments?.length===1&&typeof segments[0]==="number"?segments[0]:-1,
      ranges=segments===undefined&&view?.every(s=>s.region>=0)?view:undefined,
      kind=direct>=0?"borrowed":segments?"segments":ranges?"spans":"stream";
    let literals;
    if(kind==="segments"&&segments.some(s=>typeof s!=="number")){
      const byHex=new Map();literals=[];
      for(const seg of segments){
        if(typeof seg==="number")continue;
        const hex=seg.bytes.toString("hex");
        let entry=byHex.get(hex);
        if(!entry){entry={label:"rodata_lit_"+literals.length,bytes:seg.bytes,literal:seg.literal};byHex.set(hex,entry);literals.push(entry);}
        seg.label=entry.label;
      }
    }
    const lengthOp=width===8?"ints_len":"text_len",elementOp=width===8?"ints_get":"text_at";
    const length={name:lengthName,parameters:fn.parameters,resultType:"int",requires:fn.requires,ensures:[],
      body:{op:lengthOp,type:"int",args:[fn.body]}};
    const element={name:elementName,parameters:[...fn.parameters,{name:indexName,type:"int"}],
      resultType:"int",requires:fn.requires,ensures:[],
      body:{op:elementOp,type:"int",args:[fn.body,{op:"var",type:"int",name:indexName},...(width===8?[literal(0)]:[])]}};
    // Exact borrowed concatenations use existing input regions directly.
    // Only a result that needs actual computation needs an index lane.
    if(kind==="stream"&&lanes.length>=6)throw new Error("GS streaming result needs an index lane in the six-word native ABI");
    // Spans are proved scalar coordinate demands. For a single span
    // the original length demand is also its exact length.
    const countOffset=frameBytes,indexOffset=frameBytes+8,usedOffset=frameBytes+16,
      bufferOffset=frameBytes+32,bufferBytes=4096,spanFunctions=[];
    const spans=ranges?.map((s,i)=>{
      const startName=fresh("gs_region_span_start_"+i),countName=ranges.length===1?undefined:fresh("gs_region_span_count_"+i);
      const coordinate=(name,body)=>({name,parameters:fn.parameters,resultType:"int",requires:fn.requires,ensures:[],body});
      spanFunctions.push(coordinate(startName,s.start));
      if(countName)spanFunctions.push(coordinate(countName,s.length));
      return {region:s.region,startName,countName,startOffset:bufferOffset+16*i,
        lengthOffset:countName?bufferOffset+16*i+8:countOffset};
    });
    const projectionProgram=validateNativeProgram({schema:program.schema,functions:[
      ...program.functions,length,...(kind==="stream"?[element]:spanFunctions)]});
    // Only computed elements reserve a page. Borrowed spans reserve
    // two checked coordinates per physical transfer, not result cells.
    frameBytes=kind==="stream"?bufferOffset+bufferBytes:bufferOffset+16*(spans?.length??0);
    output={kind,width,direct,segments,spans,...(literals?{literals}:{}),lengthName,elementName,indexName,
      demandNames:[lengthName,...(kind==="stream"?[elementName]:spanFunctions.map(f=>f.name))],
      program:projectionProgram,countOffset,indexOffset,usedOffset,bufferOffset,bufferBytes,
      indexRegister:machineArguments[lanes.length]};
  }
  return {program,fn,regions,scalars,headerBytes,vectorBytes,frameBytes,
    borrowed:{lanes,layout,guardProgram,output},guardName};
}
