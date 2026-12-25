// Build-time packaging only. The produced executables have no JS runtime.
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,renameSync,rmSync,existsSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileNative} from '../../src/native-language.mjs';
import {compileNativeLinuxExecutable} from '../../src/native-machine-linux.mjs';
import {verifyNativeLinuxExecutable} from '../../src/native-machine-linux-verify.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..','..');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const names=['net_address','dns_query','dns_decode','dns_response','dns_response_envelope','dns_tcp_init','dns_tcp_encode','dns_tcp_decode','dns_tcp_feed'];
const files=['wire.gs','net-address.gs','dns.gs'];
export function buildNativeNetwork(directory){
  if(typeof directory!=='string'||!directory.trim())throw new TypeError('Expected an output directory');
  const sources=files.map(name=>({name,path:join(root,'src/stdlib',name),bytes:readFileSync(join(root,'src/stdlib',name))}));
  const source=sources.map(s=>s.bytes.toString('utf8')).join('\n'),program=compileNative(source),artifacts=[];
  for(const name of names){
    const fn=program.functions.find(f=>f.name===name);
    assert.ok(fn,'Missing GS network entry '+name);
    const entryDomains=Object.fromEntries(fn.parameters.filter(p=>p.type==='int').map(p=>[p.name,name==='net_address'?(p.name==='n'?[0,45]:p.name==='operation'?[0,2]:[0,6]):[0,65535]]));
    if(name==='dns_tcp_feed'||name==='dns_tcp_decode')entryDomains.n=[0,4294967295];
    const fullState=name==='dns_tcp_feed'||name==='dns_tcp_init';
    const regionOptions={kind:'u32',zeroOwned:name!=='dns_tcp_feed',entryDomains,
      ...(fullState?{}:{outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}})};
    const artifact=compileNativeLinuxExecutable(program,name,{regionOptions,isolate:true});
    assert.deepEqual(verifyNativeLinuxExecutable(program,name,artifact.image,{regionOptions,isolate:true}),artifact.manifest);
    // Check the returned ABI as well as image reproduction. Older compiler
    // versions must not silently ignore a byte-span or zero-owned option.
    assert.deepEqual(artifact.manifest.options.outputSpan,regionOptions.outputSpan,'Compiler did not retain the requested byte-span ABI');
    assert.equal(artifact.manifest.options.zeroOwned??false,regionOptions.zeroOwned,'Compiler did not retain owned-input initialization');
    assert.equal(artifact.manifest.input.zeroInitializedRegion??null,regionOptions.zeroOwned?'s':null);
    if(!fullState)assert.equal(artifact.manifest.output.length,'checked-first-region-byte-span');
    for(const feature of ['interpreter','dynamicLinker','libc'])assert.equal(artifact.manifest.runtime[feature],false);
    artifacts.push({name,file:name.replaceAll('_','-')+'.elf',image:artifact.image,
      sha256:sha(artifact.image),bytes:artifact.image.length,regionOptions,manifest:artifact.manifest});
  }
  const receipt={schema:'gs-code/native-network-bundle-v1',target:'linux-x86_64',
    sourceSha256:sha(source),sources:sources.map(({name,bytes})=>({file:'source/'+name,sha256:sha(bytes),bytes:bytes.length})),
    artifacts:artifacts.map(({image,...rest})=>rest)};
  const metadata=JSON.stringify(receipt,null,2)+'\n',identity=sha(metadata),output=resolve(directory),destination=join(output,identity);
  // Refuse to attribute a captured build to source that changed in parallel.
  for(const s of sources)assert.equal(sha(readFileSync(s.path)),sha(s.bytes),'Network source changed during compilation: '+s.name);
  mkdirSync(output,{recursive:true});
  function validateExisting(){
    assert.equal(readFileSync(join(destination,'manifest.json'),'utf8'),metadata,'Existing bundle manifest differs');
    for(const a of artifacts)assert.equal(sha(readFileSync(join(destination,a.file))),a.sha256,'Existing ELF differs: '+a.name);
    for(const s of sources)assert.equal(sha(readFileSync(join(destination,'source',s.name))),sha(s.bytes),'Existing GS source differs');
    return {directory:destination,identity,...receipt};
  }
  if(existsSync(destination))return validateExisting();
  const temporary=mkdtempSync(join(output,'.gs-network-'));
  try{
    mkdirSync(join(temporary,'source'));
    for(const s of sources)writeFileSync(join(temporary,'source',s.name),s.bytes,{flag:'wx'});
    for(const a of artifacts)writeFileSync(join(temporary,a.file),a.image,{flag:'wx',mode:0o755});
    writeFileSync(join(temporary,'manifest.json'),metadata,{flag:'wx'});
    try{renameSync(temporary,destination);}catch(error){
      if(error.code!=='EEXIST'&&error.code!=='ENOTEMPTY')throw error;
      return validateExisting();
    }
    return validateExisting();
  }finally{if(existsSync(temporary))rmSync(temporary,{recursive:true,force:true});}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    if(process.argv.length!==3)throw new Error('Usage: node scripts/build-native-network.mjs <output-directory>');
    const result=buildNativeNetwork(process.argv[2]);
    console.log(JSON.stringify({directory:result.directory,identity:result.identity,target:result.target,
      artifacts:result.artifacts.map(({name,file,sha256,bytes})=>({name,file,sha256,bytes}))},null,2));
  }catch(error){console.error(error.stack??String(error));process.exitCode=1;}
}
