// Transitional experiment/test transport only. All JSON decisions execute GS.
import {compileNative,runNativeProgram} from '../../src/native-language.mjs';
import {compileNativeRecordBuffer} from '../../src/native-record-buffer.mjs';
import {readRegisteredNativeSource} from '../../src/selfhost/modules.mjs';
import {fileURLToPath} from 'node:url';

export function jsonProgram(){
  return compileNative(readRegisteredNativeSource(fileURLToPath(new URL('../../src/selfhost/json.gs',import.meta.url))));
}
export const jsonEntries=Object.freeze(['json_parse','json_stream_begin','json_feed','json_feed_at',
  'json_validate_begin','json_validate_feed','json_validate_feed_at','json_validate']);
export function packedBytes(value){
  const raw=Buffer.isBuffer(value)?value:Buffer.from(value),padded=Buffer.alloc(Math.ceil(raw.length/4)*4);
  raw.copy(padded);return Array.from({length:padded.length/4},(_,i)=>padded.readInt32LE(4*i));
}
export function modelCall(program,name,state,input=[],scalars=[]){
  const fn=program.functions.find(f=>f.name===name);
  if(!fn)throw new Error('Unknown GS entry '+name);
  const args={s:state};let index=0;
  for(const param of fn.parameters.slice(1))args[param.name]=param.name==='input'?input:scalars[index++];
  return runNativeProgram(program,name,args).map(Number);
}
export function compileJsonWasm(program=jsonProgram(),entries=jsonEntries){
  const options={fields:[{base:0,stride:4,offset:0,kind:'s32'}],entries:[...entries],relocatable:true,multiRegion:true};
  const artifact=compileNativeRecordBuffer(program,options);
  return {program,options,artifact,module:new WebAssembly.Module(artifact.bytes)};
}
export function createJsonWasm(compiled=compileJsonWasm(),initialPages=1){
  const memory=new WebAssembly.Memory({initial:initialPages});
  const exports=new WebAssembly.Instance(compiled.module,{env:{memory}}).exports;
  function ensure(bytes){
    const missing=bytes-memory.buffer.byteLength;
    if(missing>0)memory.grow(Math.ceil(missing/65536));
  }
  function call(name,state,input=[],scalars=[],{base=64,inputBase=Math.ceil((base+state.length*4+64)/4)*4}={}){
    const fn=compiled.program.functions.find(f=>f.name===name);
    if(!fn||typeof exports[name]!=='function')throw new Error('Unavailable GS entry '+name);
    ensure(Math.max(base+state.length*4,inputBase+input.length*4)+64);
    new Uint8Array(memory.buffer).fill(0xa5);
    new Int32Array(memory.buffer,base,state.length).set(state);
    const args=[state.length,base];let index=0;
    for(const param of fn.parameters.slice(1)){
      if(param.name==='input'){
        new Int32Array(memory.buffer,inputBase,input.length).set(input);args.push(input.length,inputBase);
      }else args.push(param.type==='bool'?Number(Boolean(scalars[index++])):BigInt(scalars[index++]));
    }
    exports[name](...args);
    return Array.from(new Int32Array(memory.buffer,base,state.length));
  }
  return {memory,exports,ensure,call,compiled};
}
