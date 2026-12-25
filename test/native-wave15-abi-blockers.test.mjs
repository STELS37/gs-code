import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/srv/projects/gs-code';
const SOURCE_CONTEXT = path.join(ROOT, 'src/selfhost/source-context.gs');
const RESOLVER = path.join(ROOT, 'src/selfhost/source-inventory-resolver.gs');
const PROJECTOR = path.join(ROOT, 'src/selfhost/record-projector.gs');
const EMITTER = path.join(ROOT, 'src/selfhost/record-emitter.gs');

function parseFunctions(filePath) {
  const src = fs.readFileSync(filePath, 'utf8');
  const re = /^\s*(?:pub\s+)?fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*(?:->\s*([^\s={]+))?/gm;
  const fns = [];
  let m;
  while ((m = re.exec(src)) !== null) {
    const [, name, paramsStr, ret = ''] = m;
    const params = paramsStr.trim()
      ? paramsStr.split(',').map((p) => {
          const [pn, pt] = p.split(':').map((s) => s.trim());
          return { name: pn, type: pt };
        })
      : [];
    const nInts = params.filter((p) => p.type === 'ints').length;
    const physSlots = params.reduce((acc, p) => acc + (p.type === 'ints' ? 2 : 1), 0);
    const line = src.slice(0, m.index).split('\n').length;
    fns.push({ name, line, params, arity: params.length, nInts, physSlots, ret });
  }
  return fns;
}

// Mirror of proposed Option A region counter (exact count instead of saturating at 3).
function exactRegionCount(fn) {
  let acc = 0;
  for (const p of fn.params) {
    if (p.type === 'ints') acc += 1;
    else if (p.type !== 'int' && p.type !== 'bool') return 99;
  }
  return acc;
}

// Mirror of current source-inventory-resolver.gs:67 saturating counter.
function currentSaturatingRegionCount(fn) {
  let acc = 0;
  for (const p of fn.params) {
    if (p.type === 'ints') acc = acc === 0 ? 1 : acc === 1 ? 2 : 3;
    else if (p.type !== 'int' && p.type !== 'bool') return 3;
  }
  return acc;
}

test('source-context.gs has exact 8 multi-region (>3 ints) abi_unsupp_ret_or_regions blockers', () => {
  const fns = parseFunctions(SOURCE_CONTEXT);
  const multiRegion = fns.filter((f) => f.ret === 'ints' && f.nInts > 3);

  assert.equal(multiRegion.length, 8);

  const byName = Object.fromEntries(multiRegion.map((f) => [f.name, f]));
  assert.deepEqual(
    Object.keys(byName).sort(),
    [
      'context_accept',
      'context_call',
      'context_dependency',
      'context_emit',
      'context_emit_step',
      'context_finish',
      'context_index',
      'context_init',
    ]
  );

  // All 8 use param 0 as the single mutable/returned owner region.
  for (const fn of multiRegion) {
    assert.equal(fn.params[0].type, 'ints', `${fn.name} param 0 must be ints owner`);
    assert.equal(fn.ret, 'ints', `${fn.name} must return ints`);
    assert.equal(currentSaturatingRegionCount(fn), 3, `${fn.name} saturates at 3 today`);
    assert.ok(exactRegionCount(fn) > 3 && exactRegionCount(fn) <= 8);
  }

  // Exact physical slot profile (proves context_call hits np=17 > 16).
  assert.equal(byName.context_emit.physSlots, 9);
  assert.equal(byName.context_emit_step.physSlots, 9);
  assert.equal(byName.context_finish.physSlots, 8);
  assert.equal(byName.context_index.physSlots, 12);
  assert.equal(byName.context_init.physSlots, 12);
  assert.equal(byName.context_dependency.physSlots, 11);
  assert.equal(byName.context_accept.physSlots, 16);
  assert.equal(byName.context_call.physSlots, 17);

  // All 8 fit cleanly under the proposed np <= 32 cap and <= 8 regions.
  for (const fn of multiRegion) {
    assert.ok(fn.physSlots <= 32, `${fn.name} exceeds proposed np <= 32`);
  }
});

test('Stage 2/3/4 files contain the exact 3 hard caps identified in the spec', () => {
  const resolver = fs.readFileSync(RESOLVER, 'utf8');
  const projector = fs.readFileSync(PROJECTOR, 'utf8');
  const emitter = fs.readFileSync(EMITTER, 'utf8');

  assert.match(resolver, /fn dc_region_count\(.*acc==0\?1:acc==1\?2:3/);
  assert.match(resolver, /regions!=1\+\(loanA>0\?1:0\)\+\(loanB>0\?1:0\)/);
  assert.match(projector, /np<1\s*\|\|\s*np>24/);
  assert.match(emitter, /\(op==302\s*\|\|\s*op==307\s*\|\|\s*op==303\)\s*&&\s*\(x<1\s*\|\|\s*x>16\)/);
});

test('source-context.gs context_vocab_step confirms transitive u32_add/u32_shr dependency', () => {
  const src = fs.readFileSync(SOURCE_CONTEXT, 'utf8');
  assert.match(src, /u32_add\(p,u32_shr\(2147483648,i\)\)/);
});
