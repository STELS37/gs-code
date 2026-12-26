# size-limit-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Size Limit `.size-limit.json` validator.

## Validation Scope

- Strict JSON array of entry objects (rejects object root, primitives, non-object entries, empty input, trailing tokens).
- Per-entry allowlisted keys (10-bit duplicate mask reset on every `{`, unknown keys rejected):
  - `name`, `limit`, `modifyWebpackConfig` (non-empty strings)
  - `path` (non-empty string or array)
  - `import` (non-empty string or object)
  - `ignore` (array)
  - `running`, `gzip`, `brotli`, `webpack` (booleans)
- Rejects duplicate keys per entry, wrong value types, trailing commas, invalid string escapes, raw control bytes (`< 0x20` / `0x7F`), and nesting beyond depth limit 6.

## Build & Verification

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/size-limit-json-cfg-hdr-pure-gs/size_limit_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/size-limit-json-cfg-hdr-pure-gs/size_limit_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `65130` bytes
- ELF SHA-256: `8870b1577089eee87fe45b0e262832956be43abc35a60595657acab921b7bb6f`
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Deterministic build parity: `BUILD_PARITY=True`
- Self-tests: `44/44 PASS` (16 valid, 28 invalid), magic `"SZLM"` (`0x535A4C4D`)
- Runtime parity under `env -i PATH=""`: `RUN_PARITY=True`
