# knip-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Knip `knip.json` configuration files.

## Validated Subset
- Strict JSON object root with allowlisted top-level keys only:
  - `$schema`: non-empty string
  - `entry`, `project`, `ignore`, `ignoreDependencies`, `ignoreBinaries`: non-empty string or array of non-empty strings
  - `includeEntryExports`: boolean (`true` / `false`)
  - `workspaces`: JSON object mapping non-empty workspace path keys to nested config objects (arbitrary JSON values, max depth `6`)
- Rejects duplicate top-level keys (8-bit seen mask), unknown keys, trailing commas, missing colons/commas, invalid escapes, raw control bytes (`< 0x20` outside whitespace, `0x7F`), truncated documents, and depth > 6.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/knip-json-cfg-hdr-pure-gs/knip_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/knip-json-cfg-hdr-pure-gs/knip_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Tests
44 deterministic self-test vectors (14 valid, 30 invalid) encoded directly inside `knip_json_cfg_hdr_pure_gs_gate.gs`.
Summary slots `4000..4007`: `(all_ok=1, total=44, passed=44, failed=0, det=1, zero_libc=1, version=1, magic=0x4B4E4950 "KNIP")`.
