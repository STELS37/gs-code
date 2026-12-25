// Explicit, reproducible optional native CPU build. No download or dependency
// installation is performed. The artifact belongs to the ignored build cache.
import {spawnSync} from "node:child_process";
import {existsSync,mkdirSync,renameSync,rmSync} from "node:fs";
import {dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {tensorCpuSource,tensorCpuArtifact,tensorCpuFlags,tensorCpuBuildId} from "../../src/native-tensor-backend.mjs";
if(process.platform!=="linux"||process.arch!=="x64")throw new Error("Current native build target is Linux x64; JS remains portable");
const include=process.env.NODE_INCLUDE??"/usr/include/node";
if(!existsSync(include+"/node_api.h"))throw new Error("Node N-API headers not found; set NODE_INCLUDE");
const output=fileURLToPath(tensorCpuArtifact),temporary=output+"."+process.pid+".tmp";
mkdirSync(dirname(output),{recursive:true});
try{
  const args=[...tensorCpuFlags,"-Wall","-Wextra","-I",include,'-DGS_TENSOR_BUILD_ID="'+tensorCpuBuildId()+'"',fileURLToPath(tensorCpuSource),"-o",temporary,"-lm"];
  const result=spawnSync(process.env.CC??"cc",args,{stdio:"inherit"});
  if(result.error)throw result.error;
  if(result.status!==0)throw new Error("Native CPU compiler exited "+result.status);
  renameSync(temporary,output);
  console.log(JSON.stringify({artifact:output,buildId:tensorCpuBuildId()}));
}finally{rmSync(temporary,{force:true});}
