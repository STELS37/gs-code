import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

test('an empty independent corpus can never produce a passing evidence artifact',()=>{
 const root=mkdtempSync(join(tmpdir(),'gs-timezone-empty-corpus-'));
 try{
  const output=join(root,'evidence.json');
  const result=spawnSync(process.execPath,[fileURLToPath(new URL('../scripts/verify-native-timezone.mjs',import.meta.url)),output],
   {env:{...process.env,TZDIR:root},encoding:'utf8',timeout:30000,maxBuffer:1024*1024});
  assert.equal(result.error,undefined);assert.equal(result.status,1);
  assert.match(result.stderr,/Independent timezone corpus is empty|Independent oracle failed/);
  assert.equal(existsSync(output),false,'No success receipt may be published from missing independent data');
 }finally{rmSync(root,{recursive:true,force:true});}
});
