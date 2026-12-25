// Bootstrap adapter only. Protocol semantics live in src/stdlib/postgres.gs.
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {compileNative} from "../../src/native-language.mjs";
import {compileNativeLinuxExecutable} from "../../src/native-machine-linux.mjs";
import {verifyNativeLinuxExecutable} from "../../src/native-machine-linux-verify.mjs";

export const postgresSource=readFileSync(new URL("../../src/stdlib/postgres.gs",import.meta.url),"utf8");
export const postgresProgram=compileNative(postgresSource);
export const postgresExampleSource=readFileSync(new URL("../../examples/native-postgres.gs",import.meta.url),"utf8");
export const postgresExampleProgram=compileNative(postgresSource+"\n"+postgresExampleSource.replace(/^import\s+std\/[^\n]*\n?/gm,""));
export const postgresTargets=Object.freeze({
  encode:{name:"pg_encode",options:{kind:"u32",zeroOwned:true,
    entryDomains:{n:[0,2147483647],operation:[0,18],arg:[0,4294967295]},
    outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}}},
  decode:{name:"pg_decode",options:{kind:"u32",zeroOwned:true,
    entryDomains:{n:[0,2147483647],start:[0,2147483647]}}},
  receive:{name:"pg_receive",options:{kind:"u32",entryDomains:{n:[0,2147483647]}}},
  example:{name:"native_postgres_sum",options:{kind:"u32",zeroOwned:true,
    entryDomains:{phase:[0,3],a:[-2147483648,2147483647],b:[-2147483648,2147483647]},
    outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}}}
});
export function compilePostgresTarget(target){
  const selected=postgresTargets[target];
  if(!selected)throw new Error(`Unknown PostgreSQL target: ${target}`);
  const {name,options:regionOptions}=selected,program=target==="example"?postgresExampleProgram:postgresProgram;
  const artifact=compileNativeLinuxExecutable(program,name,{regionOptions,isolate:true});
  const verified=verifyNativeLinuxExecutable(program,name,artifact.image,{regionOptions,isolate:true});
  return {...artifact,manifest:verified};
}
export function buildNativePostgres(directory){
  const destination=resolve(directory);mkdirSync(destination,{recursive:true});
  const manifest={schema:"gs-code/native-postgres-v1",source:"src/stdlib/postgres.gs",
    sourceSha256:createHash("sha256").update(postgresSource).digest("hex"),
    exampleSource:"examples/native-postgres.gs",exampleSourceSha256:createHash("sha256").update(postgresExampleSource).digest("hex"),artifacts:{}};
  for(const target of Object.keys(postgresTargets)){
    const artifact=compilePostgresTarget(target),filename=`postgres-${target}.elf`;
    writeFileSync(join(destination,filename),artifact.image,{mode:0o700});
    manifest.artifacts[target]={file:filename,bytes:artifact.image.length,
      sha256:createHash("sha256").update(artifact.image).digest("hex"),...artifact.manifest};
  }
  writeFileSync(join(destination,"postgres.json"),JSON.stringify(manifest,null,2)+"\n");
  return manifest;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    if(process.argv.length!==3)throw new Error("Usage: node scripts/build-native-postgres.mjs <output-directory>");
    const manifest=buildNativePostgres(process.argv[2]);
    console.log(JSON.stringify({sourceSha256:manifest.sourceSha256,
      artifacts:Object.fromEntries(Object.entries(manifest.artifacts).map(([k,v])=>[k,{file:v.file,bytes:v.bytes,sha256:v.sha256}]))},null,2));
  }catch(error){console.error(error.stack??String(error));process.exitCode=1;}
}
