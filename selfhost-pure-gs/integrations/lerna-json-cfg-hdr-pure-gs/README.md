# lerna-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Lerna `lerna.json` monorepo configuration files.

## Validated Subset
- Strict JSON object root with allowlisted top-level keys only:
  - `$schema`: non-empty string
  - `version`: `"independent"` or SemVer `MAJOR.MINOR.PATCH` (optional `-prerelease`/`+build`)
  - `packages`, `ignoreChanges`: array of non-empty strings
  - `npmClient`: enum `npm` | `yarn` | `pnpm` | `bun`
  - `useWorkspaces`, `useNx`, `stream`, `hoist`: boolean
  - `command`: JSON object (arbitrary nested JSON values, max depth `6`)
- Rejects duplicate top-level keys (10-bit seen mask), unknown keys, invalid `npmClient`/SemVer values, wrong value types, depth > 6, trailing commas, missing colons/commas, invalid escapes, raw control bytes (`< 0x20` outside whitespace, `0x7F`), and truncated/unclosed JSON.

## Build & Verify
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/lerna-json-cfg-hdr-pure-gs/lerna_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/lerna-json-cfg-hdr-pure-gs/lerna_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Tests
44 deterministic self-test vectors (15 valid, 29 invalid) encoded directly inside `lerna_json_cfg_hdr_pure_gs_gate.gs`.
Summary slots `4000..4007`: `(all_ok=1, total=44, passed=44, failed=0, det=1, zero_libc=1, version=1, magic=0x4C524E41 "LRNA")`.
