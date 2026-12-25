// Source-owned bootstrap frontend. The exact integer algebra derives
// affine byte coordinates from the linked GS declarations, not samples.
import {compileNative,validateNativeProgram,runNativeProgram} from "./native-language.mjs";
import {createLinearAlgebra} from "./native-linear.mjs";
import {compileNativeRecordBuffer} from "./native-record-buffer.mjs";
import {nativeExpressionGrammarTable} from "./native-parser-graph.mjs";
import {selfhostModules,readSelfhostSource,nativeSourceCompilerModule,nativeSourceCommandModule} from "./selfhost/modules.mjs";

const fail=m=>{throw new Error("GS Linux frontend: "+m);};
const targets=Object.freeze({expression:"selfhost/frontend.gs",module:"selfhost/symbols.gs",compiler:"selfhost/source-link.gs","compiler-observe":"selfhost/source-link.gs","compiler-region":"selfhost/source-link.gs","compiler-unified":nativeSourceCompilerModule.source,"compiler-command":nativeSourceCommandModule.source});
export function nativeFrontendProgram(mode="expression"){
  const target=mode==="compiler-command"?nativeSourceCommandModule:mode==="compiler-unified"?nativeSourceCompilerModule:selfhostModules.find(m=>m.source===targets[mode]);
  if(!target)fail("unknown frontend mode "+mode);
  return compileNative(readSelfhostSource(target));
}
export const frontendFrame=Object.freeze({bytes:304,n:0,sourceBytes:8,grammarBase:16,tokenBase:24,
  graphBase:32,tokenBytes:40,tokenCount:48,nodeCount:56,tokenVector:64,graphVector:112,
  symbolBase:160,symbolBytes:168,lookupBase:176,symbolVector:192,lookupVector:240});
const compilerFrame=Object.freeze({...frontendFrame,bytes:880,selectionBase:304,arithmeticBase:312,codeBase:320,
  ordinal:328,bodyStart:336,bodyEnd:344,bodyCount:352,codeBytes:360,
  parseBase:368,inventoryBase:376,expansionBase:384,parseVector:392,initVector:440,
  selectionVector:512,lowerVector:616,collectVector:712,expansionVector:768,codeVector:808,observation:872});
const unifiedFrame=Object.freeze({...compilerFrame,bytes:1056,encoding:880,utf8Base:888,utf8Vector:896,linkVector:944});
const commandFrame=Object.freeze({...unifiedFrame,bytes:1248,inputFd:1056,inputMap:1064,inputCount:1072,
  namePointer:1080,nameBytes:1088,nameBase:1096,nameVector:1104,selectVector:1144,inputOwned:1232});
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const add=(a,b)=>a.map((x,i)=>x+b[i]),scale=(a,n)=>a.map(x=>x*n);

export function linuxFrontendPlan(input,{registerAllocation=true,mode="expression"}={}){
  if(typeof registerAllocation!=="boolean")fail("invalid register allocation");
  if(!Object.hasOwn(targets,mode))fail("unknown frontend mode "+mode);
  const program=validateNativeProgram(input),byName=new Map(program.functions.map(f=>[f.name,f]));
  const algebra=createLinearAlgebra([{name:"n",type:"int"}]),n=algebra.variable("int","n");
  const memo=new Map();
  function invoke(name,args){
    const fn=byName.get(name);
    if(!fn||fn.resultType!=="int"||fn.requires.length||fn.parameters.length!==args.length||
      fn.parameters.some(p=>p.type!=="int"))fail("invalid geometry declaration "+name);
    const key=name+":"+args.map(algebra.identity).join(",");
    if(memo.has(key))return memo.get(key);
    const env=new Map(fn.parameters.map((p,i)=>[p.name,args[i]]));
    const lowered=new Map();
    function term(e){
      if(lowered.has(e))return lowered.get(e);
      let v;
      if(e.type!=="int")fail("geometry is not an exact integer");
      if(e.op==="literal")v=algebra.constant("int",BigInt(e.value));
      else if(e.op==="var")v=env.get(e.name);
      else if(e.op==="call")v=invoke(e.callee,e.args.map(term));
      else if(e.op==="neg")v=algebra.unary("neg",term(e.args[0]));
      else if(["add","sub","mul"].includes(e.op))v=algebra.binary(e.op,...e.args.map(term));
      else fail("unsupported geometry operation "+e.op);
      if(!v)fail("unbound geometry input");
      lowered.set(e,v);return v;
    }
    const value=term(fn.body);memo.set(key,value);return value;
  }
  function affine(name,args=[n]){
    const a=invoke(name,args);
    if(a.kind!=="affine"||a.coeff.length!==1)fail("non-affine geometry "+name);
    return [a.coeff[0],a.constant];
  }
  const sourceWords=[1n,0n],grammar=affine("frontend_grammar_words",[]),
    tokenBase=affine("frontend_token_base"),graphBase=affine("frontend_graph_base"),
    tokenWords=affine("frontend_token_words"),graphWords=affine("pg_workspace"),
    total=affine("frontend_total"),nodeStart=affine("frontend_node_start"),nodeWords=affine("frontend_node_words");
  const grammarTable=nativeExpressionGrammarTable((a,b)=>runNativeProgram(program,"pg_punctuation",{a,b}));
  // The parser/transport ABI fixes record widths and header positions.
  // All affine equalities are exact over the complete integer domain.
  if(!equal(grammar,[0n,BigInt(grammarTable.length)])||
    !equal(tokenBase,add(sourceWords,grammar))||
    !equal(tokenWords,affine("pg_token_capacity"))||!equal(tokenWords,[7n,15n])||
    !equal(graphBase,add(tokenBase,tokenWords))||!equal(total,add(graphBase,graphWords))||
    !equal(nodeWords,[5n,0n])||!equal(nodeStart,[10n,23n])||
    !equal(graphWords,add(nodeStart,scale(nodeWords,2n))))fail("inconsistent region geometry");
  const commandMode=mode==="compiler-command",unifiedMode=mode==="compiler-unified"||commandMode,compilerMode=mode==="compiler"||mode==="compiler-observe"||mode==="compiler-region"||unifiedMode,moduleMode=mode!=="expression",extra={};
  let arena=total;
  if(moduleMode){
    const symbolBase=affine("frontend_symbol_base"),symbolWords=affine("si_capacity",[n,n]),
      lookupBase=affine("frontend_lookup_base"),lookupWords=affine("si_lookup_capacity"),
      symbolOutput=affine("si_output_words");
    arena=affine("frontend_module_total");
    if(!equal(symbolBase,total)||!equal(symbolWords,[4n,12n])||
      !equal(lookupBase,add(symbolBase,symbolWords))||!equal(lookupWords,[1n,10n])||
      !equal(arena,add(lookupBase,lookupWords))||!equal(symbolOutput,[1n,9n]))fail("inconsistent symbol arena geometry");
    Object.assign(extra,{symbolBase:scale(symbolBase,4n),symbolWords,
      lookupBase:scale(lookupBase,4n),lookupWords,symbolBytes:scale(symbolOutput,4n)});
  }
  if(compilerMode){
    const selectionBase=affine("frontend_selection_base"),selectionWords=affine("frontend_selection_words"),arithmeticBase=affine("frontend_arithmetic_base"),
      arithmeticWords=affine("sa_graph_words"),parseBase=affine("frontend_link_parse_base"),
      inventoryBase=affine("frontend_link_inventory_base"),inventoryWords=affine("sl_inventory_words"),
      expansionBase=affine("frontend_link_expansion_base"),expansionWords=affine("sl_expansion_words"),
      codeBase=affine("frontend_link_code_base"),codeWords=affine("frontend_link_code_words"),
      totalCompiler=affine("frontend_link_total"),rowLimit=affine("sl_row_limit",[]);
    if(!equal(selectionBase,arena)||!equal(selectionWords,[0n,40n])||!equal(arithmeticBase,add(selectionBase,selectionWords))||
      !equal(parseBase,add(arithmeticBase,arithmeticWords))||
      !equal(inventoryBase,add(parseBase,graphWords))||!equal(expansionBase,add(inventoryBase,inventoryWords))||
      !equal(codeBase,add(expansionBase,expansionWords))||!equal(totalCompiler,add(codeBase,codeWords))||
      !equal(rowLimit,[0n,65536n])||!equal(codeWords,affine("xc_scalar_capacity",[algebra.constant("int",rowLimit[1])])))
      fail("inconsistent compiler arena geometry");
    arena=totalCompiler;
    Object.assign(extra,{selectionBase:scale(selectionBase,4n),selectionWords,arithmeticBase:scale(arithmeticBase,4n),
      parseBase:scale(parseBase,4n),inventoryExportWords:add(arithmeticWords,graphWords),inventoryBase:scale(inventoryBase,4n),expansionBase:scale(expansionBase,4n),
      codeBase:scale(codeBase,4n),arithmeticWords,inventoryWords,expansionWords,codeWords,codeBytes:scale(codeWords,4n)});
  }
  const toBytes=a=>scale(a,4n);
  let prefix=[0n,0n];
  if(unifiedMode){
    prefix=affine("ci_header_words",[]);
    const work=affine("ci_work_words"),packed=affine("ci_packed_base"),totalInput=affine("ci_total_words");
    if(!equal(prefix,[0n,6n])||!equal(work,add(sourceWords,prefix))||
      !equal(packed,add(arena,prefix))||!equal(totalInput,add(packed,sourceWords)))fail("inconsistent UTF-8 source geometry");
    for(const key of ["symbolBase","lookupBase","selectionBase","arithmeticBase","parseBase","inventoryBase","expansionBase","codeBase"])
      extra[key]=add(extra[key],toBytes(prefix));
    const linkWords=affine("ci_link_words",[]);
    if(!equal(linkWords,[0n,69642n])||linkWords[1]>extra.expansionWords[1])fail("inconsistent retired link workspace");
    Object.assign(extra,{sourceBase:toBytes(prefix),utf8Base:toBytes(packed),utf8WorkWords:work,linkWords,linkBytes:toBytes(linkWords)});
    arena=totalInput;
    if(commandMode){
      const nameBase=affine("cc_name_base"),nameWords=affine("cc_name_words"),commandTotal=affine("cc_total_words");
      if(!equal(nameBase,arena)||!equal(nameWords,work)||!equal(commandTotal,add(arena,nameWords)))
        fail("inconsistent command entry workspace");
      Object.assign(extra,{nameBase:toBytes(nameBase),nameWords});arena=commandTotal;
    }
  }
  const totalBytes=toBytes(arena),limit=0xffffffffn;
  if(totalBytes[0]<=0n||totalBytes[1]>limit)fail("invalid arena extent");
  const maximum=(limit-totalBytes[1])/totalBytes[0];
  if(maximum<0n||maximum>0x7fffffffn)fail("unsupported source count");
  const pairs={sourceBytes:toBytes(sourceWords),grammarBase:toBytes(add(sourceWords,prefix)),tokenBase:toBytes(add(tokenBase,prefix)),
    graphBase:toBytes(add(graphBase,prefix)),tokenWords,graphWords,totalBytes,tokenBytes:toBytes(tokenWords),
    nodeStart:toBytes(nodeStart),nodeBytes:toBytes(nodeWords),...extra};
  const geometry=Object.fromEntries(Object.entries(pairs).map(([key,v])=>{
    if(v.some(x=>x<0n||x>0x7fffffffn)||v[0]*maximum+v[1]>limit)fail("invalid affine coordinate "+key);
    return [key,v.map(Number)];
  }));
  if(2n*maximum>0x7fffffffn)fail("node count exceeds signed representation");
  const entry=moduleMode?"dm_index":"pg_parse",
    entries=["frontend_tokens",entry,...(moduleMode?["si_index","si_declarations"]:[]),
      ...(compilerMode?["sl_init","sl_select","pg_parse_window","sa_lower_template","sl_collect",
        "sl_expand_init","sl_expand_chunk","xc_build_scalar_window"]:[]),...(unifiedMode?["ci_decode","ci_link"]:[]),...(commandMode?["cc_select"]:unifiedMode?["sl_inventory_export"]:[])],
    expected=[["work","units","grammar"],moduleMode?["work","tokens","units"]:["work","tokens"],
      ["work","tokens","units"],["work","module","symbols","n"],
      ["work","module","symbols","n","ordinal","observation"],
      ["work","inventory","module","tokens","units","symbols","n"],["work","tokens","start","end"],
      ["work","parsed","tokens","units","symbols","selection"],["work","template","selection","n"],
      ["work","inventory","n"],["work","inventory","n"],["work","graph","n","origin","offset","root"],["work","input","n"],["work","code","inventory","module","tokens","units","n","isolate"],commandMode?["work","module","tokens","units","name"]:["work","inventory","n"]];
  const scalarNames=new Set(["n","ordinal","observation","start","end","origin","offset","root"]);
  entries.forEach((name,i)=>{
    const f=byName.get(name);
    if(!f||f.resultType!=="ints"||f.requires.length||f.parameters.length!==expected[i].length||
      f.parameters.some((p,j)=>p.type!==(expected[i][j]==="isolate"?"bool":scalarNames.has(expected[i][j])?"int":"ints")||p.name!==expected[i][j]))fail("incompatible frontend entry "+name);
  });
  const kernel=compileNativeRecordBuffer(program,{fields:[{base:0,stride:4,offset:0,kind:"s32"}],
    entries,relocatable:true,multiRegion:true,target:"x86_64-sysv",registerAllocation,
    ...(moduleMode?{entryDomains:{si_declarations:{n:[0,Number(maximum)]},
      ...(compilerMode?{sl_init:{n:[0,Number(maximum)],ordinal:[0,Number(maximum)],observation:[unifiedMode&&!commandMode?-3:-2,Number(maximum)]},
        sl_select:{n:[0,Number(maximum)]},sl_collect:{n:[0,Number(maximum)]},
        sl_expand_init:{n:[0,Number(maximum)]},sl_expand_chunk:{n:[0,Number(maximum)]},
        pg_parse_window:{start:[0,Number(maximum)],end:[0,Number(maximum)]},
        xc_build_scalar_window:{n:[1,65536],origin:[35,196640],offset:[64,64],root:[1,65536]},
        ...(unifiedMode?{ci_decode:{n:[0,Number(maximum)]},ci_link:{n:[0,Number(maximum)]},...(!commandMode?{sl_inventory_export:{n:[0,Number(maximum)]}}:{})}:{})}:{})}}:{})});
  const table=Buffer.alloc(grammarTable.length*4);
  grammarTable.forEach((v,i)=>table.writeInt32LE(v,4*i));
  return {program,kernel,table,grammarWords:grammarTable.length,geometry,maximum:Number(maximum),registerAllocation,mode,entry,frame:commandMode?commandFrame:unifiedMode?unifiedFrame:compilerMode?compilerFrame:frontendFrame};
}
