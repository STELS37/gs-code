# rollup-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Rollup JSON configuration validator.

## Validation Scope

- Strict JSON object root (rejects arrays, primitives, empty input, trailing tokens).
- Allowlisted top-level keys (10-bit duplicate mask, unknown keys rejected):
  - `$schema` (non-empty string)
  - `input` (non-empty string, array, or object)
  - `output` (object or array)
  - `external` (non-empty string or array)
  - `plugins` (array)
  - `treeshake`, `cache`, `watch` (boolean or object)
  - `preserveEntrySignatures` (boolean or enum `"strict"|"allow-extension"|"exports-only"`)
  - `logLevel` (enum `"silent"|"error"|"warn"|"info"|"debug"`)
- Rejects duplicate top-level keys, wrong value types, invalid enum values, trailing commas, invalid string escapes, raw control bytes (`< 0x20` / `0x7F`), and nesting beyond depth limit 6.

## Build & Verification

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rollup-json-cfg-hdr-pure-gs/rollup_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rollup-json-cfg-hdr-pure-gs/rollup_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `69386` bytes
- ELF SHA-256: `1e039fc7ded1b3d22e0aedc1850138b608028e91c47231a0577f1e7de692c012`
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Deterministic build parity: `BUILD_PARITY=True`
- Self-tests: `44/44 PASS` (16 valid, 28 invalid), magic `"ROLP"` (`0x524F4C50`)
- Runtime parity under `env -i PATH=""`: `RUN_PARITY=True`
