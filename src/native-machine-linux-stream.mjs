// Transitional build adapter for a bounded, source-owned raw stream runtime.
// Deployment has no interpreter, host callbacks, dynamic loader or libc. The
// generic transport does not inspect a kernel's semantic status or JSON data.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {compileNative,validateNativeProgram,runNativeProgram} from './native-language.mjs';
import {linuxRegionPlan} from './native-machine-linux-regions-domain.mjs';
import {buildNativeLinuxElf,createLinuxTemplateLinker} from './native-machine-linux-container.mjs';
import {checkNativeLinuxElfHeader} from './native-machine-linux-header-verify.mjs';
import {nativeFunctions as record} from '../scripts/legacy-archive/generated/native-elf-record.mjs';
import {nativeFunctions as elf} from '../scripts/legacy-archive/generated/native-elf.mjs';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const fail=message=>{throw new Error('GS Linux stream: '+message);};
function configuration(options){
  if(!options||typeof options!=='object'||Array.isArray(options))fail('expected an options object');
  const {stateWords=256,inputBytes=4096,outputWords=stateWords,maximumBytes=2147483647,isolate=true,...extra}=options;
  if(Object.keys(extra).length)fail('unknown option '+Object.keys(extra).join(','));
  for(const [key,value] of Object.entries({stateWords,inputBytes,outputWords,maximumBytes}))
    if(!Number.isSafeInteger(value)||value<(key==='inputBytes'?1:0)||value>2147483647)fail('invalid '+key);
  if(typeof isolate!=='boolean')fail('invalid isolate');
  if(outputWords>stateWords)fail('output exceeds the owned state');
  const stateBytes=stateWords*4,inputOffset=Math.ceil(stateBytes/64)*64,
    inputCapacity=Math.ceil(inputBytes/4)*4,totalBytes=inputOffset+inputCapacity+4;
  if(totalBytes>2147483647)fail('arena exceeds signed layout coordinates');
  return {stateWords,inputBytes,outputWords,maximumBytes,isolate,
    layout:{stateBytes,inputOffset,inputCapacity,paddingBytes:4,totalBytes,frameBytes:64,outputBytes:outputWords*4}};
}
function prepare(input,beginName,feedName,options){
  const settings=configuration(options),program=typeof input==='string'?compileNative(input):validateNativeProgram(input);
  const byName=new Map(program.functions.map(fn=>[fn.name,fn]));
  function signature(name,types){
    const fn=byName.get(name);
    if(!fn||fn.resultType!=='ints'||fn.parameters.length!==types.length||fn.parameters.some((p,i)=>p.type!==types[i]))
      fail('entry '+String(name)+' must have ('+types.join(',')+')->ints');
    return fn;
  }
  signature(beginName,['ints']);signature(feedName,['ints','ints','int','bool']);
  let dispatchName='gs_stream_dispatch';while(byName.has(dispatchName))dispatchName+='_';
  const parameters=[['state','ints'],['input','ints'],['n','int'],['complete','bool'],['initialize','bool']]
    .map(([name,type])=>({name,type}));
  const variables=parameters.map(p=>({op:'var',...p}));
  const dispatcher={name:dispatchName,parameters,resultType:'ints',requires:[],ensures:[],
    body:{op:'if',type:'ints',args:[variables[4],
      {op:'call',type:'ints',callee:beginName,args:[variables[0]]},
      {op:'call',type:'ints',callee:feedName,args:variables.slice(0,4)}]}};
  const projected=validateNativeProgram({schema:program.schema,functions:[...program.functions,dispatcher]});
  // One closure, not independently duplicated initialization and feed kernels.
  // The shared planner keeps range/alias guards and rejects unadmitted callee
  // preconditions; the wrapper does not erase semantic obligations.
  const kernel=linuxRegionPlan(projected,dispatchName,{kind:'s32',entryDomains:{n:[0,settings.inputBytes]},cryptoAcceleration:'scalar'});
  const templateSource=readFileSync(new URL('./selfhost/elf-stream.gs',import.meta.url),'utf8'),templates=compileNative(templateSource);
  const gs=Object.fromEntries(templates.functions.map(fn=>[fn.name,()=>runNativeProgram(templates,fn.name,{})]));
  return {program,projected,settings,kernel,gs,beginName,feedName,dispatchName,templateHash:hash(templateSource)};
}
function materialize(plan){
  const {settings,kernel,gs}=plan,{stateWords,inputBytes,maximumBytes,isolate,layout}=settings;
  const link=createLinuxTemplateLinker(),{emit,mark}=link;
  const slot=(offset,value)=>{emit(record.record_immediate(),value);emit(record.record_store(),offset);};
  const call=()=>emit(record.record_call(),0,'kernel','kernelFailure');
  emit(record.record_frame(),layout.frameBytes);
  emit(record.record_resident_allocate(),layout.totalBytes);emit(record.record_map(),'allocationFailure');
  [stateWords,0,0,layout.inputOffset,0,0,1,0].forEach((v,i)=>slot(i*8,v));
  call();slot(48,0);
  mark('read');emit(gs.stream_receive(),layout.inputOffset,inputBytes,'read','eof','ioFailure');
  emit(gs.stream_chunk(),maximumBytes,'inputLimit',layout.inputOffset);
  call();emit(record.record_jump(),'read');
  mark('eof');slot(16,0);slot(32,0);slot(40,1);call();
  emit(record.record_view_fixed(),8,layout.outputBytes);
  emit(record.record_empty(),'success');emit(record.record_fd(),1);mark('write');
  emit(record.record_io(),1,'write','ioFailure','write');
  mark('success');emit(elf.elf_exit(0n));
  mark('ioFailure');emit(elf.elf_exit(2n));
  mark('kernelFailure');emit(elf.elf_exit(3n));
  mark('allocationFailure');emit(elf.elf_exit(4n));
  mark('inputLimit');emit(elf.elf_exit(6n));
  const kernelAt=link.offset();mark('kernel',kernel.kernel.entrypoints[plan.dispatchName]);link.append(kernel.kernel.bytes);
  const code=link.finish(),image=buildNativeLinuxElf(code,{isolate,read:true,memory:true});
  return {image,kernelOffset:image.length-code.length+kernelAt,kernelBytes:kernel.kernel.bytes.length};
}
function receipt(plan,materialized){
  const {image,kernelOffset,kernelBytes}=materialized;
  checkNativeLinuxElfHeader(image);
  return {schema:'gs-code/native-stream-linux-v1',target:'x86_64-linux',
    begin:plan.beginName,feed:plan.feedName,semanticHash:plan.program.semanticHash,
    dispatcherSemanticHash:plan.projected.semanticHash,templateHash:plan.templateHash,
    imageHash:hash(image),bytes:image.length,settings:plan.settings,
    kernel:{offset:kernelOffset,bytes:kernelBytes,closures:1},
    runtime:{interpreter:false,dynamicLinker:false,libc:false,node:false,hostCallbacks:false,
      input:'raw-stdin',output:'owned-s32-little-endian-prefix',state:'persistent-private-fixed-arena',
      initializationCalls:1,eofCalls:1,systemCalls:['read','mmap','write','exit'],
      isolation:plan.settings.isolate?'gs-seccomp-read-fd0-write-fd1-private-rw-map-exit':'none',
      isolationSetup:plan.settings.isolate?['prctl','seccomp']:[],
      exitCodes:{0:'transport-completed; inspect semantic result',2:'io-failure',3:'kernel-failure',4:'allocation-failure',5:'isolation-failure',6:'input-limit'}},
    verification:{header:'independently-decoded',body:'canonical-reproduction',semanticMachineEquivalence:false}};
}
export function compileNativeLinuxStream(input,beginName,feedName,options={}){
  const plan=prepare(input,beginName,feedName,options),materialized=materialize(plan);
  return {image:materialized.image,manifest:receipt(plan,materialized)};
}
export function verifyNativeLinuxStream(input,beginName,feedName,bytes,options={}){
  if(!(bytes instanceof Uint8Array))fail('expected executable bytes');
  checkNativeLinuxElfHeader(bytes);
  const plan=prepare(input,beginName,feedName,options),materialized=materialize(plan);
  if(!materialized.image.equals(Buffer.from(bytes)))fail('executable differs from canonical GS compilation');
  return receipt(plan,materialized);
}
