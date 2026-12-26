# solidstart-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for SolidStart full-stack framework JSON configuration.

## Schema
- Strict RFC 8259 JSON root object (`>= 1` top-level key)
- Balanced `{}` / `[]` containers (max depth 16)
- Trailing-comma and control-byte (`< 0x20`, `>= 127`) rejection
- Strict string escape (`\"\\/bfnrt`, `\uXXXX`) and number syntax validation
- 12-bit duplicate top-level key mask for allowlisted keys:
  `$schema`, `ssr`, `server`, `vite`, `middleware`, `extensions`,
  `root`, `solid`, `optimizeDeps`, `build`, `preview`, `resolve`
- 48 embedded deterministic self-test vectors (20 valid, 28 invalid)

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/solidstart-json-cfg-hdr-pure-gs/solidstart_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/solidstart-json-cfg-hdr-pure-gs/solidstart_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `solidstart_json_cfg_hdr_pure_gs_gate.elf`: `65242` B, sha256 `10f8985c57e7f1f2bb8086f31c16ea678df4c352736c9218a9d2767b4a8e4c89`
- Deterministic build: `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
