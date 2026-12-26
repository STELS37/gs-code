# analog-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for AnalogJS Angular meta-framework JSON configuration.

## Schema
- Strict RFC 8259 JSON root object (`>= 1` top-level key)
- Balanced `{}` / `[]` containers (max depth 16)
- Trailing-comma and control-byte (`< 0x20`, `>= 127`) rejection
- Strict string escape (`\"\\/bfnrt`, `\uXXXX`) and number syntax validation
- 12-bit duplicate top-level key mask for allowlisted keys:
  `$schema`, `root`, `src`, `apiPrefix`, `static`, `ssr`,
  `prerender`, `nitro`, `vite`, `content`, `liveReload`, `inlineStyles`
- 48 embedded deterministic self-test vectors (20 valid, 28 invalid)

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/analog-json-cfg-hdr-pure-gs/analog_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/analog-json-cfg-hdr-pure-gs/analog_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `analog_json_cfg_hdr_pure_gs_gate.elf`: `61994` B, sha256 `e31ff74f45ce69ff17f7fb9b8197bc794c0db7e4d2870ac205ff868123e7cb40`
- Deterministic build: `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
