# jsconfig-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for JavaScript `jsconfig.json` project configuration files.

## Pivot Note
`tsconfig-json-ts-hdr-pure-gs/`, `prettier-rc-json-hdr-pure-gs/`, `postcss-config-json-hdr-pure-gs/`, and `eslint-rc-json-hdr-pure-gs/` already existed on `origin/main`; pivoted to `jsconfig-json-cfg-hdr-pure-gs/` (same schema, free slot) after preflight uniqueness verification.

## Validated Subset
- Strict JSON object root with allowlisted top-level keys only:
  - `$schema`: non-empty string
  - `extends`: non-empty string or array of non-empty strings
  - `include`, `exclude`, `files`: array of non-empty strings
  - `references`: JSON array (`depth <= 6`)
  - `compilerOptions`, `watchOptions`, `typeAcquisition`: JSON objects (`depth <= 6`)
- Rejects duplicate top-level keys (9-bit seen mask), unknown keys, wrong value types, depth > 6, trailing commas, missing colons/commas, invalid escapes, raw control bytes (`< 0x20` outside whitespace, `0x7F`), and truncated/unclosed JSON.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/jsconfig-json-cfg-hdr-pure-gs/jsconfig_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/jsconfig-json-cfg-hdr-pure-gs/jsconfig_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Tests
44 deterministic self-test vectors (15 valid, 29 invalid) encoded directly inside `jsconfig_json_cfg_hdr_pure_gs_gate.gs`.
Summary slots `4000..4007`: `(all_ok=1, total=44, passed=44, failed=0, det=1, zero_libc=1, version=1, magic=0x4A534347 "JSCG")`.
