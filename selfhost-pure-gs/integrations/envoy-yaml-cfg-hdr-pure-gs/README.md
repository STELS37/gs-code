# envoy-yaml-cfg-hdr-pure-gs

Pure-GS static zero-libc ELF64 validator for Envoy Proxy `envoy.yaml` bootstrap configurations.

## Allowlisted Top-Level Keys (11)
- `node`
- `static_resources`
- `dynamic_resources`
- `admin`
- `stats_config`
- `stats_sinks`
- `tracing`
- `layered_runtime`
- `overload_manager`
- `watchdog`
- `flags_path`

## Validated Constructs & Rejections
- `#` comments (line-start and trailing), blank lines, `LF` and `CRLF` line endings (bare `\r` rejected).
- Duplicate top-level key rejection via fixed linear slots `7850..7860`.
- Tab (`\t`), control-byte, and non-ASCII rejection; input length bounds `1..4096`.
- Requires at least one allowlisted top-level key; indented lines require a prior top-level key.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/envoy-yaml-cfg-hdr-pure-gs/envoy_yaml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/envoy-yaml-cfg-hdr-pure-gs/envoy_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes (`8192` LE32 words).
Output tuple (`vals[7936..7943]`): magic `0x454E5659` (`"ENVY"` = `1162761817`), `passed=48`, `total=48`, `failed=0`, `ok_all=1`.
2-run stdout parity SHA-256 (`env -i PATH=""`): `7f8c2daa383f79fc15088838a1845a95ccb5d1cf69a0df4742a3d4de10500819`.
