# madge-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 Madge `.madgerc` dependency graph config validator.

## Validation Scope

- Strict JSON object root (rejects arrays, primitives, empty input, trailing tokens).
- Allowlisted top-level keys (14-bit duplicate mask, unknown keys rejected):
  - `fontName`, `fontSize`, `backgroundColor`, `nodeColor`, `noDependencyColor`, `cyclicNodeColor`, `edgeColor`, `graphVizPath`, `tsConfig` (non-empty strings)
  - `graphVizOptions`, `detectiveOptions` (objects)
  - `fileExtensions`, `excludeRegExp` (arrays)
  - `includeNpm` (boolean)
- Rejects duplicate top-level keys, wrong value types, trailing commas, invalid string escapes, raw control bytes (`< 0x20` / `0x7F`), and nesting beyond depth limit 6.

## Build & Verification

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/madge-json-cfg-hdr-pure-gs/madge_json_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/madge-json-cfg-hdr-pure-gs/madge_json_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: `75274` bytes
- ELF SHA-256: `8f666730cda00dda8ac5c0fa70b0b9e714ad0e3ab60b1b5506e02acd3dd3b223`
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`)
- Deterministic build parity: `BUILD_PARITY=True`
- Self-tests: `44/44 PASS` (16 valid, 28 invalid), magic `"MADG"` (`0x4D414447`)
- Runtime parity under `env -i PATH=""`: `RUN_PARITY=True`
