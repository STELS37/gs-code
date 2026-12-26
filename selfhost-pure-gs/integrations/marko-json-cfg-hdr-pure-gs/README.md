# marko-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 MarkoJS framework JSON config validator (`marko.config.json`).

## Schema & Validation Rules
- Strict RFC 8259 JSON root object (`>= 1` top-level key)
- Balanced `{}` / `[]` nesting (depth `<= 16`)
- Trailing-comma and control-byte (`< 0x20`, `>= 127`) rejection
- Strict string escape and number validation
- 12-bit duplicate top-level key mask for allowlisted keys:
  `$schema`, `routesDir`, `tagsDir`, `outDir`, `base`, `ssr`, `prerender`, `meta`, `vite`, `plugins`, `assetsDir`, `resolveVirtualDependency`
- 48 embedded deterministic self-test vectors (20 valid, 28 invalid)

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/marko-json-cfg-hdr-pure-gs/marko_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/marko-json-cfg-hdr-pure-gs/marko_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
