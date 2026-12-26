# caddy-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Caddy v2 `caddy.json` configuration files.

## What it validates
- Strict RFC 8259 JSON root object (`{ ... }`) with balanced nested objects/arrays (depth <= 16)
- Allowlisted top-level keys only: `admin`, `logging`, `storage`, `apps`, `tls`, `http`, `pki`, `layer4`
- Duplicate top-level key rejection via an 8-bit bitmask
- Trailing-comma rejection at all object/array depths (`,}` and `,]`)
- Control-byte rejection (`< 0x20` forbidden inside strings and non-whitespace outside strings)
- Strict string escapes (`\"`, `\\`, `\/`, `\b`, `\f`, `\n`, `\r`, `\t`, `\uXXXX`) and RFC 8259 numbers/literals (`true`, `false`, `null`)

## Deterministic build & verification
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/caddy-json-cfg-hdr-pure-gs/caddy_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/caddy-json-cfg-hdr-pure-gs/caddy_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `` bytes
- ELF SHA-256: ``
- Hardening: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- Built-in self-tests: `48/48 PASS` (`T0..T47`)
- Runtime ABI: stdin = LE64 word count `8192` + `32768` zero bytes; stdout = `32768` bytes (`8192` LE32 words), summary at `vals[7936..7943]` (magic `0x43414459` = `"CADY"`), per-test flags at `vals[8000..8047]`
