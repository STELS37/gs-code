# vitest-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Vitest JSON config validator (`vitest.config.json`).

## Validation Scope

- Strict JSON object root (rejects arrays, primitives, empty input, trailing tokens).
- Allowlisted top-level keys (9-bit duplicate mask, unknown keys rejected):
  - `$schema` (non-empty string)
  - `test` (object)
  - `resolve` (object)
  - `plugins` (array)
  - `define` (object)
  - `esbuild` (object or boolean)
  - `server` (object)
  - `optimizeDeps` (object)
  - `build` (object)
- Rejects duplicate top-level keys, wrong value types, trailing commas, invalid string escapes, raw control bytes (`< 0x20` / `0x7F`), and nesting beyond depth limit 6.

## Build & Verification

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vitest-json-cfg-hdr-pure-gs/vitest_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vitest-json-cfg-hdr-pure-gs/vitest_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `64778` bytes
- ELF SHA-256: `12741bf44d7b2d925d6efcc01321047ed89e91fc451e464e08cbbbf1d52121cc`
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Deterministic build parity: `BUILD_PARITY=True`
- Self-tests: `44/44 PASS` (16 valid, 28 invalid), magic `"VTST"` (`0x56545354`)
- Runtime parity under `env -i PATH=""`: `RUN_PARITY=True`
