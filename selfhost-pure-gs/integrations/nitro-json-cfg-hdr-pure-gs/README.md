# nitro-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for UnJS Nitro server toolkit JSON configuration.

## Schema
- Strict RFC 8259 JSON root object (`>= 1` top-level key)
- Balanced `{}` / `[]` containers (max depth 16)
- Trailing-comma and control-byte (`< 0x20`, `>= 127`) rejection
- Strict string escape (`\"\\/bfnrt`, `\uXXXX`) and number syntax validation
- 12-bit duplicate top-level key mask for allowlisted keys:
  `$schema`, `preset`, `routeRules`, `storage`, `runtimeConfig`, `handlers`,
  `plugins`, `modules`, `imports`, `compatibilityDate`, `experimental`, `timing`
- 48 embedded deterministic self-test vectors (20 valid, 28 invalid)

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/nitro-json-cfg-hdr-pure-gs/nitro_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/nitro-json-cfg-hdr-pure-gs/nitro_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `nitro_json_cfg_hdr_pure_gs_gate.elf`: `70314` B, sha256 `344c7ed4b88bdf71130532bc3cd36a626249e489759c6824322cb86ef7b8d1b2`
- Deterministic build: `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
