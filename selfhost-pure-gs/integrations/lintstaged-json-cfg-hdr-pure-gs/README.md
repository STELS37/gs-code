# lintstaged-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for lint-staged `.lintstagedrc.json` configuration files.

## Pivot Note
Both `commitlint-json-cfg-hdr-pure-gs/` and `turbo-json-cfg-hdr-pure-gs/` already existed on `origin/main`; pivoted to `lintstaged-json-cfg-hdr-pure-gs/` after preflight uniqueness verification.

## Validated Subset
- Strict JSON object root mapping non-empty glob pattern keys to either:
  - a non-empty command string, or
  - a non-empty array of non-empty command strings (`depth <= 2`).
- Rejects duplicate top-level glob keys (dual independent polynomial hash table, up to 16 keys), empty keys, empty command strings/arrays, wrong value types, nested containers inside arrays (depth violation), trailing commas, missing colons/commas, invalid escapes, raw control bytes (`< 0x20` outside whitespace, `0x7F`), and truncated/unclosed JSON.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/lintstaged-json-cfg-hdr-pure-gs/lintstaged_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/lintstaged-json-cfg-hdr-pure-gs/lintstaged_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Tests
44 deterministic self-test vectors (14 valid, 30 invalid) encoded directly inside `lintstaged_json_cfg_hdr_pure_gs_gate.gs`.
Summary slots `4000..4007`: `(all_ok=1, total=44, passed=44, failed=0, det=1, zero_libc=1, version=1, magic=0x4C535447 "LSTG")`.
