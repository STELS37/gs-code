# changeset-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Changesets `.changeset/config.json` release configuration files.

## Validated Subset
- Strict JSON object root with allowlisted top-level keys only:
  - Non-empty string fields: `$schema`, `baseBranch`
  - Boolean or non-empty string: `changelog`
  - Boolean fields: `commit`, `bumpVersionsWithWorkspaceProtocolOnly`
  - String array fields: `ignore`
  - Array of string arrays (`depth <= 3`): `fixed`, `linked`
  - Enum fields: `access` (`restricted` | `public`), `updateInternalDependencies` (`patch` | `minor`)
- Rejects duplicate top-level keys (10-bit seen mask), unknown keys, invalid enum values, wrong value types, depth > 3, trailing commas, missing colons/commas, invalid escapes, raw control bytes (`< 0x20` outside whitespace, `0x7F`), and truncated/unclosed JSON.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/changeset-json-cfg-hdr-pure-gs/changeset_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/changeset-json-cfg-hdr-pure-gs/changeset_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Tests
44 deterministic self-test vectors (15 valid, 29 invalid) encoded directly inside `changeset_json_cfg_hdr_pure_gs_gate.gs`.
Summary slots `4000..4007`: `(all_ok=1, total=44, passed=44, failed=0, det=1, zero_libc=1, version=1, magic=0x43534554 "CSET")`.
