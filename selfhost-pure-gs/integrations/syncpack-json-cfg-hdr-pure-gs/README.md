# syncpack-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Syncpack `.syncpackrc.json` monorepo dependency version policy configuration files.

## Validated Subset
- Strict JSON object root with allowlisted top-level keys only:
  - Non-empty string fields: `$schema`, `filter`, `indent`
  - String array fields (elements must be non-empty strings): `source`, `dependencyTypes`, `sortAz`, `sortFirst`
  - Boolean fields: `sortPackages`, `prod`, `dev`, `peer`, `resolutions`, `overrides`, `workspace`
- Rejects duplicate top-level keys (14-bit seen mask), unknown keys, wrong value types, nested containers inside string arrays (depth violation), trailing commas, missing colons/commas, invalid escapes, raw control bytes (`< 0x20` outside whitespace, `0x7F`), and truncated/unclosed JSON.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/syncpack-json-cfg-hdr-pure-gs/syncpack_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/syncpack-json-cfg-hdr-pure-gs/syncpack_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Tests
44 deterministic self-test vectors (16 valid, 28 invalid) encoded directly inside `syncpack_json_cfg_hdr_pure_gs_gate.gs`.
Summary slots `4000..4007`: `(all_ok=1, total=44, passed=44, failed=0, det=1, zero_libc=1, version=1, magic=0x53594E43 "SYNC")`.
