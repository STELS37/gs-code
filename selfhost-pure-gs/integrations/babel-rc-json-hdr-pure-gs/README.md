# babel-rc-json-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for `.babelrc.json` Babel transpiler configuration files.

## Validated Rules
- Root JSON object with `>= 1` key, balanced `{}`/`[]` (nesting depth `<= 16`), trailing-comma rejection, and unescaped control-byte rejection.
- Allowlisted top-level keys:
  - `presets`: array of non-empty strings or `[name, optionsObject]` tuples
  - `plugins`: array of non-empty strings or `[name, optionsObject]` tuples
  - `sourceMaps`: boolean or `"inline"` / `"both"`
  - `comments`: boolean
  - `minified`: boolean
  - `compact`: boolean or `"auto"`
  - `ignore`: array of non-empty strings
- Duplicate top-level key rejection via a 7-bit integer bitmask.
- Strict linear `s:ints`, flat `iterate`, zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/babel-rc-json-hdr-pure-gs/babel_rc_json_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/babel-rc-json-hdr-pure-gs/babel_rc_json_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Test Results
- Vectors: `44/44 PASS` (20 valid, 24 invalid)
- Deterministic build parity: `DET=1`
- Runtime output parity (2 runs under `env -i PATH=""`): `PARITY=1`
