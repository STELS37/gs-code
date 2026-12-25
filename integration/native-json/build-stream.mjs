// Build a standalone raw-stdin JSON validator; this Node adapter is not part
// of the deployed runtime. Publication is create-only, so an existing image
// or another agent's file cannot be silently replaced.
import {mkdtempSync,writeFileSync,readFileSync,linkSync,rmSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {jsonProgram} from './runtime.mjs';
import {compileNativeLinuxStream,verifyNativeLinuxStream} from '../../src/native-machine-linux-stream.mjs';

export function buildJsonStream(output,{depth=64,inputBytes=4096,maximumBytes=2147483647}={}){
  if(!Number.isSafeInteger(depth)||depth<0||depth>1000000)throw new Error('Invalid maximum JSON container depth');
  const program=jsonProgram(),options={stateWords:16+10*(depth+1),inputBytes,maximumBytes,outputWords:16,isolate:true};
  const artifact=compileNativeLinuxStream(program,'json_validate_begin','json_validate_feed',options);
  verifyNativeLinuxStream(program,'json_validate_begin','json_validate_feed',artifact.image,options);
  const destination=resolve(output),staging=mkdtempSync(join(dirname(destination),'.gs-json-stream-'));
  try{
    const file=join(staging,'image');writeFileSync(file,artifact.image,{flag:'wx',mode:0o700});
    verifyNativeLinuxStream(program,'json_validate_begin','json_validate_feed',readFileSync(file),options);
    linkSync(file,destination); // atomic create-only publication on this filesystem
  }finally{rmSync(staging,{recursive:true,force:true});}
  return artifact.manifest;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [output,depth='64',inputBytes='4096',maximumBytes='2147483647',extra]=process.argv.slice(2);
  if(!output||extra!==undefined)throw new Error('Usage: node integration/native-json/build-stream.mjs <new-output-file> [depth=64] [inputBytes=4096] [maximumBytes=2147483647]');
  console.log(JSON.stringify(buildJsonStream(output,{depth:Number(depth),inputBytes:Number(inputBytes),maximumBytes:Number(maximumBytes)}),null,2));
}
