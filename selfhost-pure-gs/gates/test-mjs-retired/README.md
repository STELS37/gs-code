# Retired `test/*.mjs` Mass Cluster P1 (`native-tensor-*` + `native-relation-*`)

Replaced **24** unreferenced `test/*.mjs` files (`legacy_refs=0`, `code_refs=0` outside historical `gs_closure_table.h`) with:
- `tensor_relation_retired_gate.elf` (deterministic pure-GS zero-libc ELF64, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, 13/13 positive + negative fail-closed assertions)
- Existing verified pure-GS core bundles (`SHA256SUMS OK`): `selfhost-pure-gs/cores-bundle-{4,5,8,15,17,21,22,26,28,31,33,35,37,39,42,48,52,69}`

## Retired Files (24)

### `native-tensor-*.test.mjs` (17)
- `native-tensor-calibration.test.mjs`
- `native-tensor-cpu.test.mjs`
- `native-tensor-decoder.test.mjs`
- `native-tensor-dispatch.test.mjs`
- `native-tensor-hybrid.test.mjs`
- `native-tensor-kv.test.mjs`
- `native-tensor-moe.test.mjs`
- `native-tensor-packed.test.mjs`
- `native-tensor-prepared.test.mjs`
- `native-tensor-qsa.test.mjs`
- `native-tensor-recurrent.test.mjs`
- `native-tensor-resources.test.mjs`
- `native-tensor-row-reuse.test.mjs`
- `native-tensor-simd.test.mjs`
- `native-tensor-streaming.test.mjs`
- `native-tensor-wasm-program.test.mjs`
- `native-tensor.test.mjs`

### `native-relation-*.test.mjs` (7)
- `native-relation-adaptive.test.mjs`
- `native-relation-certificate.test.mjs`
- `native-relation-fusion.test.mjs`
- `native-relation-incremental.test.mjs`
- `native-relation-memo.test.mjs`
- `native-relation-reduce.test.mjs`
- `native-relation-residency.test.mjs`
