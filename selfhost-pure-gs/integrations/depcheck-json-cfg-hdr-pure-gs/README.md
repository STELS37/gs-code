# depcheck-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Depcheck `.depcheckrc.json` validator.

## Validation Scope

- Strict JSON object root (rejects arrays, primitives, empty input, trailing tokens).
- Allowlisted top-level keys (9-bit duplicate mask, unknown keys rejected):
  - `$schema` (non-empty string)
  - `ignores`, `ignoreDirs`, `ignorePatterns`, `ignoreMatches`, `detectors`, `specials` (arrays)
  - `parsers` (object)
  - `skipMissing` (boolean)
- Rejects duplicate top-level keys, wrong value types, trailing commas, invalid string escapes, raw control bytes (`< 0x20` / `0x7F`), and nesting beyond depth limit 6.

## Build & Verification

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/depcheck-json-cfg-hdr-pure-gs/depcheck_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/depcheck-json-cfg-hdr-pure-gs/depcheck_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `66298` bytes
- ELF SHA-256: `7b587b22c67c6c6fe13b673e2d947fdcf24cf6638d623a2e116a9d0d5b3508fe`
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Deterministic build parity: `BUILD_PARITY=True`
- Self-tests: `44/44 PASS` (16 valid, 28 invalid), magic `"DPCK"` (`0x4450434B`)
- Runtime parity under `env -i PATH=""`: `RUN_PARITY=True`
