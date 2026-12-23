// This adapter interns external coordinates and invokes GS. Decisions about
// helper ownership, missing imports and immutable owner prefixes are made by
// the same verified-identity GS program during bootstrap and resident runs.
import {readFileSync} from 'node:fs';
import {compileNative,runNativeProgram} from './native-language.mjs';
import {selectNativeModuleProgram} from './native-source.mjs';
import {nativeGraphSchema} from './native-program-codec.mjs';
export const cohortPolicyPath='selfhost/module-cohort-policy.gs';
export const cohortPolicyHash='70550af04fd3c942de691a1bcb2ef3505e3d33640e78090c71f018a0f76dfa0a';
let seed;
const certified=program=>{
  if(program.semanticHash!==cohortPolicyHash)throw new Error('GS module cohort: pinned GS policy identity differs');
  return program;
};
export function bootstrapNativeModuleCohortPolicy(){
  return seed??=certified(compileNative(readFileSync(new URL('./selfhost/module-cohort-policy.gs',import.meta.url),'utf8'),{schema:nativeGraphSchema}));
}
export function cohortPolicyAt(layout,anchor,current){
  if(!layout?.modules.some(m=>m.path===cohortPolicyPath))return {program:bootstrapNativeModuleCohortPolicy(),source:'bootstrap-projection'};
  return {program:certified(selectNativeModuleProgram(layout,anchor,current,[cohortPolicyPath],{schema:nativeGraphSchema})),source:'pinned-native-store'};
}
export function executeCohortPolicy(policy,fn,args){
  return Number(runNativeProgram(policy.program,fn,args));
}
