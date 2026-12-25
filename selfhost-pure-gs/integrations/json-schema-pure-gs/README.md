# Pure-GS Zero-Libc JSON Schema Draft 2020-12 Verifier

Standalone deterministic Pure-GS zero-libc JSON Schema Draft 2020-12 verifier and gate under `selfhost-pure-gs/integrations/json-schema-pure-gs/`.

## Properties
- **Strict linear `s:ints`**: zero recursion, bounded iterative AST parser (depth `<= 16`) and bounded stack evaluator.
- **Zero-libc ELF64**: compiled with `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Keywords**: `type`, `enum`, `const`, `minLength`/`maxLength`, `minimum`/`maximum`/`exclusiveMinimum`/`exclusiveMaximum`, `multipleOf` (integer exact), `required`, `properties`, `additionalProperties: false`, `minProperties`/`maxProperties`, `items`, `prefixItems`, `minItems`/`maxItems`, `uniqueItems`, `allOf`/`anyOf`/`oneOf`/`not`.
- **Security guards (fail-closed)**: rejects duplicate object keys, depth > 16, `$ref` (SSRF guard), invalid JSON syntax, and trailing garbage.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/json-schema-pure-gs/json_schema_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/json-schema-pure-gs/json_schema_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- `stdin`: `uint64(8192)` + `32768` zero bytes.
- `stdout`: `32768` bytes ().
- Summary at `s[7936..7943]` (byte offset `31744`): `(err, passed, total, last_fail, adv_ok_cnt, abi_ver=1, magic=0x4A534348 "JSCH", det_ok)`.
- Per-check flags at `s[7001..7040]`.
- Verified: **40/40 PASS** (35 keyword positive/negative + 5 adversarial fail-closed guards).
