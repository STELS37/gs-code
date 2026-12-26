# modernjs-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Modern.js framework JSON configuration.

## Schema
- Strict RFC 8259 JSON root object (`>= 1` top-level key)
- Balanced `{}` / `[]` containers (max depth 16)
- Trailing-comma and control-byte (`< 0x20`, `>= 127`) rejection
- Strict string escape (`\"\\/bfnrt`, `\uXXXX`) and number syntax validation
- 12-bit duplicate top-level key mask for allowlisted keys:
  `$schema`, `runtime`, `runtimeByEntries`, `source`, `output`, `server`,
  `dev`, `html`, `tools`, `performance`, `security`, `plugins`
- 48 embedded deterministic self-test vectors (20 valid, 28 invalid)

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/modernjs-json-cfg-hdr-pure-gs/modernjs_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/modernjs-json-cfg-hdr-pure-gs/modernjs_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `modernjs_json_cfg_hdr_pure_gs_gate.elf`: `72330` B, sha256 `810790e604082a7a65a69934a2ade7888a1610f98d25609d31559aec59967071`
- Deterministic build: `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
