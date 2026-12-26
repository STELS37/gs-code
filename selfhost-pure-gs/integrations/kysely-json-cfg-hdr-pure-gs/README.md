# kysely-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Kysely Codegen `.kysely-codegenrc.json` validator.

## Schema & Validation Rules
- Strict RFC 8259 JSON root object (`>= 1` top-level key)
- Balanced `{}` / `[]` nesting (depth `<= 16`)
- Trailing-comma and control-byte (`< 0x20`, `>= 127`) rejection
- Strict string escape and number validation
- 12-bit duplicate top-level key mask for allowlisted keys:
  `$schema`, `dialect`, `url`, `outFile`, `envFile`, `schema`, `includePattern`, `excludePattern`, `camelCase`, `singularize`, `typeOnlyImports`, `verify`
- 48 embedded deterministic self-test vectors (20 valid, 28 invalid)

## Build
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/kysely-json-cfg-hdr-pure-gs/kysely_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/kysely-json-cfg-hdr-pure-gs/kysely_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
