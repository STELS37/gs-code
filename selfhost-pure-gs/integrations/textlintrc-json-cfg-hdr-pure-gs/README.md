# textlintrc-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 textlint `.textlintrc.json` configuration validator.

## Validation Scope

- Strict JSON object root (rejects arrays, primitives, empty input, trailing tokens).
- Allowlisted top-level keys (10-bit duplicate mask, unknown keys rejected):
  - `$schema`, `preset`, `formatterName` (non-empty strings)
  - `plugins` (object or array)
  - `filters`, `rules` (objects)
  - `rulesDirectory` (non-empty string or array)
  - `color`, `quiet`, `cache` (booleans)
- Rejects duplicate top-level keys, wrong value types, trailing commas, invalid string escapes, raw control bytes (`< 0x20` / `0x7F`), and nesting beyond depth limit 6.

## Build & Verification

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/textlintrc-json-cfg-hdr-pure-gs/textlintrc_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/textlintrc-json-cfg-hdr-pure-gs/textlintrc_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `60522` bytes
- ELF SHA-256: `5ca99d2300f8ffe1f6bb5306ae45c8999f19e1e8343430b6d1a631bd95ada0f0`
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Deterministic build parity: `BUILD_PARITY=True`
- Self-tests: `44/44 PASS` (16 valid, 28 invalid), magic `"TXLT"` (`0x54584C54`)
- Runtime parity under `env -i PATH=""`: `RUN_PARITY=True`
