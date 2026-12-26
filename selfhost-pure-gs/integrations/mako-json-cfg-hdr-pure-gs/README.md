# mako-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Mako web bundler `mako.config.json`.

## Schema
- Strict RFC 8259 JSON root object (`>= 1` top-level key)
- Balanced `{}` / `[]` containers (max depth 16)
- Trailing-comma and control-byte (`< 0x20`, `>= 127`) rejection
- Strict string escape (`\"\\/bfnrt`, `\uXXXX`) and number syntax validation
- 12-bit duplicate top-level key mask for allowlisted keys:
  `$schema`, `devtool`, `mode`, `entry`, `output`, `resolve`,
  `define`, `externals`, `plugins`, `px2rem`, `less`, `minify`
- 48 embedded deterministic self-test vectors (20 valid, 28 invalid)

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mako-json-cfg-hdr-pure-gs/mako_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mako-json-cfg-hdr-pure-gs/mako_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Artifacts
- `mako_json_cfg_hdr_pure_gs_gate.elf`: `70122` B, sha256 `e6497c6789c447505e22cb113e845f13fc7fcbb9471e1c913f711a62189b4b14`
- Deterministic build: `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
