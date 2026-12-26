# releaserc-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 semantic-release `.releaserc.json` validator.

## Validation Scope

- Strict JSON object root (rejects arrays, primitives, empty input, trailing tokens).
- Allowlisted top-level keys (10-bit duplicate mask, unknown keys rejected):
  - `$schema` (non-empty string)
  - `branches` (array)
  - `tagFormat` (non-empty string)
  - `repositoryUrl` (non-empty string)
  - `plugins` (array)
  - `extends` (non-empty string or array)
  - `dryRun` (boolean)
  - `ci` (boolean)
  - `debug` (boolean)
  - `preset` (non-empty string)
- Rejects duplicate top-level keys, wrong value types, trailing commas, invalid string escapes, raw control bytes (`< 0x20` / `0x7F`), and nesting beyond depth limit 6.

## Build & Verification

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/releaserc-json-cfg-hdr-pure-gs/releaserc_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/releaserc-json-cfg-hdr-pure-gs/releaserc_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `61114` bytes
- ELF SHA-256: `923f8c5416b0e14b90b32615979393cd7468316edfeece0b664e2199af7a135c`
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Deterministic build parity: `BUILD_PARITY=True`
- Self-tests: `44/44 PASS` (16 valid, 28 invalid), magic `"RLSR"` (`0x524C5352`)
- Runtime parity under `env -i PATH=""`: `RUN_PARITY=True`
