# biome-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Biome `biome.json` configuration files.

## Validated Rules
- Root JSON object with `>= 1` key, balanced `{}`/`[]` (nesting depth `<= 16`), trailing-comma rejection, and unescaped control-byte rejection.
- Allowlisted top-level keys with 6-bit duplicate-key bitmask:
  - `$schema`: non-empty string
  - `vcs`, `files`, `organizeImports`: JSON objects
  - `formatter`: object with `enabled` (bool), `indentStyle` (`"tab"`|`"space"`), `indentWidth` (`1..16`), `lineWidth` (`1..320`)
  - `linter`: object with `enabled` (bool) and `rules` (object)
- Strict linear `s:ints`, flat `iterate`, zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/biome-json-cfg-hdr-pure-gs/biome_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/biome-json-cfg-hdr-pure-gs/biome_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Test Results
- Vectors: `48/48 PASS` (20 valid, 28 invalid)
- Deterministic build parity: `DET=1`
- Runtime output parity (2 runs under `env -i PATH=""`): `PARITY=1`
