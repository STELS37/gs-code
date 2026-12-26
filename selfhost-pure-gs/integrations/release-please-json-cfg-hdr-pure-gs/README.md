# release-please-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Google `release-please-config.json`.

## Schema
- Strict RFC 8259 JSON root object (`>= 1` top-level key)
- Balanced `{}` / `[]` containers (max depth 16)
- Trailing-comma and control-byte (`< 0x20`, `>= 127`) rejection
- Strict string escape (`\"\\/bfnrt`, `\uXXXX`) and number syntax validation
- 12-bit duplicate top-level key mask for allowlisted keys:
  `$schema`, `packages`, `release-type`, `bump-minor-pre-major`, `bump-patch-for-minor-pre-major`,
  `draft`, `prerelease`, `include-component-in-tag`, `include-v-in-tag`,
  `tag-separator`, `changelog-path`, `bootstrap-sha`
- `release-type` enum: `node`, `python`, `rust`, `go`, `java`, `simple`, `ruby`, `php`, `dart`, `elixir`, `helm`, `terraform-module`
- 48 embedded deterministic self-test vectors (20 valid, 28 invalid)

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/release-please-json-cfg-hdr-pure-gs/release_please_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/release-please-json-cfg-hdr-pure-gs/release_please_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `release_please_json_cfg_hdr_pure_gs_gate.elf`: `` B, sha256 ``
- Deterministic build: `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
