# postcss-config-json-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for PostCSS `.postcssrc.json` configuration files.

## Validated Rules
- Root JSON object with `>= 1` key, balanced `{}`/`[]` (nesting depth `<= 16`), trailing-comma rejection, and unescaped control-byte rejection.
- Allowlisted top-level keys with 5-bit duplicate-key bitmask:
  - `plugins`: array of non-empty strings OR object map of non-empty plugin names to `{object}`, `true`, `false`, or `null`
  - `map`: boolean or JSON object
  - `parser`, `syntax`, `stringifier`: non-empty strings
- Strict linear `s:ints`, flat `iterate`, zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/postcss-config-json-hdr-pure-gs/postcss_config_json_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/postcss-config-json-hdr-pure-gs/postcss_config_json_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Test Results
- Vectors: `48/48 PASS` (20 valid, 28 invalid)
- Deterministic build parity: `DET=1`
- Runtime output parity (2 runs under `env -i PATH=""`): `PARITY=1`
